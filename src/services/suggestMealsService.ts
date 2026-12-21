import { z } from "zod";
import { runModelTurn } from "../adapters/modelAdapter.js";
import { SUGGESTIONS_SYSTEM_INSTRUCTION } from "../prompts/systemInstruction.js";
import {
  MEAL_SUGGESTIONS_SCHEMA,
  type MealSuggestionsResponse,
} from "../schemas/mealSchema.js";
import { MealLruCache } from "./cache.js";

export const SuggestRequestSchema = z.object({
  mealTime: z.enum(["breakfast", "lunch", "supper", "snack"]),
  setting: z.enum(["any", "home", "kibanda", "travel"]).default("any"),
  preferences: z.string().trim().max(300).optional(),
  recentMeals: z.array(z.string().trim().max(200)).max(6).optional(),
});

const suggestionsCache = new MealLruCache<MealSuggestionsResponse>(100, 60 * 60 * 1000);

export async function handleSuggestMeals(rawBody: unknown) {
  const parsed = SuggestRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      status: 400,
      body: { error: "Invalid request", details: parsed.error.flatten() },
    };
  }

  const { mealTime, setting, preferences, recentMeals } = parsed.data;
  const prefKey = preferences ? preferences.toLowerCase().replace(/\s+/g, " ") : "any";
  const recentKey = recentMeals?.length ? recentMeals.join("|").toLowerCase() : "none";
  const cacheKey = `${mealTime}::${setting}::${prefKey}::${recentKey}`;

  const cached = suggestionsCache.get(cacheKey);
  if (cached) {
    return { status: 200, body: cached, cached: true };
  }

  const settingLabel: Record<string, string> = {
    any: "either cooking at home or buying from a kibanda/shop",
    home: "cooking at home",
    kibanda: "buying from a kibanda, hotel, or town shop (zero cooking)",
    travel: "traveling / on the road (no fridge)",
  };

  const parts = [
    `Suggest 4 to 5 Kenyan ${mealTime} ideas for someone ${settingLabel[setting]}.`,
  ];
  if (preferences) {
    parts.push(`User preference / feeling: "${preferences}".`);
  }
  if (recentMeals && recentMeals.length > 0) {
    parts.push(`Recently eaten meals: ${recentMeals.join("; ")}.`);
  }

  const response = await runModelTurn({
    contents: [{ role: "user", parts: [{ text: parts.join(" ") }] }],
    config: {
      systemInstruction: SUGGESTIONS_SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: MEAL_SUGGESTIONS_SCHEMA,
      temperature: 0.6,
    },
  });

  const result = JSON.parse(response.text || "{}") as MealSuggestionsResponse;
  if (!Array.isArray(result.suggestions) || result.suggestions.length === 0) {
    return {
      status: 422,
      body: { error: "Could not generate meal suggestions" },
    };
  }

  suggestionsCache.set(cacheKey, result);
  return { status: 200, body: result, cached: false };
}
