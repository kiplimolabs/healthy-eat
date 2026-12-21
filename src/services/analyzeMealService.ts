import { z } from "zod";
import type { Content } from "@google/genai";
import { runModelTurn } from "../adapters/modelAdapter.js";
import { SYSTEM_INSTRUCTION } from "../prompts/systemInstruction.js";
import { MEAL_ANALYSIS_SCHEMA, type MealAnalysisResponse } from "../schemas/mealSchema.js";
import { FOOD_TOOLS, executeToolCall } from "../tools/foodTools.js";
import { MealLruCache } from "./cache.js";
import { validateMealAnalysis } from "./guardrails.js";

export const AnalyzeRequestSchema = z.object({
  mealText: z.string().trim().min(2).max(1000),
  mealType: z.enum(["breakfast", "lunch", "supper", "dinner", "snack"]).optional(),
  userTimezone: z.string().default("Africa/Nairobi"),
  modelOverride: z.string().optional(),
});

const mealCache = new MealLruCache<MealAnalysisResponse>();

function buildCacheKey(mealText: string, mealType?: string): string {
  return `${mealText.toLowerCase().replace(/\s+/g, " ").trim()}::${mealType ?? "unspecified"}`;
}

export async function handleAnalyzeMeal(rawBody: unknown) {
  const parsed = AnalyzeRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      status: 400,
      body: { error: "Invalid request", details: parsed.error.flatten() },
    };
  }

  const { mealText, mealType, userTimezone, modelOverride } = parsed.data;
  const cacheKey = buildCacheKey(mealText, mealType);
  const cached = !modelOverride ? mealCache.get(cacheKey) : undefined;
  if (cached) {
    return { status: 200, body: cached, cached: true };
  }

  const contents: Content[] = [
    {
      role: "user",
      parts: [
        {
          text: JSON.stringify({
            mealText,
            mealType: mealType ?? "unspecified",
            userTimezone,
          }),
        },
      ],
    },
  ];

  // Step 1: Tool-calling loop (RAG lookups against Kenyan Food DB)
  let response = await runModelTurn({
    model: modelOverride,
    contents,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      tools: [{ functionDeclarations: FOOD_TOOLS }],
      temperature: 0.2,
    },
  });

  const maxToolRounds = 4;
  for (let round = 0; round < maxToolRounds; round++) {
    const functionCalls = response.functionCalls;
    if (!functionCalls || functionCalls.length === 0) break;

    const modelContent = response.candidates?.[0]?.content;
    if (modelContent) {
      contents.push(modelContent);
    }

    const functionResponses = await Promise.all(
      functionCalls.map(async (fc) => {
        const result = await executeToolCall(
          fc.name ?? "",
          (fc.args as Record<string, unknown>) ?? {}
        );
        return {
          functionResponse: {
            name: fc.name ?? "",
            response: result,
          },
        };
      })
    );

    contents.push({ role: "user", parts: functionResponses });

    response = await runModelTurn({
      model: modelOverride,
      contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        tools: [{ functionDeclarations: FOOD_TOOLS }],
        temperature: 0.2,
      },
    });
  }

  // Step 2: Final structured qualitative JSON extraction
  const finalResponse = await runModelTurn({
    model: modelOverride,
    contents: [
      ...contents,
      {
        role: "user",
        parts: [
          {
            text: "Return the final qualitative meal feedback strictly matching the required JSON schema.",
          },
        ],
      },
    ],
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: MEAL_ANALYSIS_SCHEMA,
      temperature: 0.2,
    },
  });

  const analysis = JSON.parse(finalResponse.text || "{}") as MealAnalysisResponse;
  const guardrail = validateMealAnalysis(analysis);
  if (!guardrail.valid) {
    return {
      status: 422,
      body: { error: guardrail.reason || "Meal analysis failed validation" },
    };
  }

  console.info(
    `[meal-analyze] items=${analysis.matched_foods.length} db_hit_rate=${(guardrail.hitRate * 100).toFixed(0)}%`
  );

  if (!modelOverride) {
    mealCache.set(cacheKey, analysis);
  }

  return { status: 200, body: analysis, cached: false };
}
