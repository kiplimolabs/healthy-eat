import { Type, type FunctionDeclaration } from "@google/genai";
import fs from "node:fs";
import path from "node:path";

export interface FoodPortion {
  unit: string;
  grams: number;
}

export interface FoodEntry {
  food_id: string;
  canonical_name: string;
  aliases: string[];
  category: string;
  per_100g: {
    energy_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g: number;
  };
  portions: FoodPortion[];
  source: string;
}

const FOODS_PATH = path.join(process.cwd(), "data", "kenyan_foods.json");
const FOODS: FoodEntry[] = JSON.parse(fs.readFileSync(FOODS_PATH, "utf8"));

export const FOOD_TOOLS: FunctionDeclaration[] = [
  {
    name: "search_kenyan_food_db",
    description:
      "Search the Kenyan food composition database by dish name or Swahili/Sheng alias. Returns per-100g macros and common local portion sizes.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Food name or alias, e.g. 'ugali', 'skuma', 'nyama choma'.",
        },
        limit: {
          type: Type.INTEGER,
          description: "Max number of matches to return (1-5).",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_portion_conversion",
    description:
      "Convert a local Kenyan household unit (e.g. robo, nusu, mug, plate) to grams for a given food_id.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        food_id: { type: Type.STRING },
        unit_hint: { type: Type.STRING },
      },
      required: ["food_id", "unit_hint"],
    },
  },
];

/**
 * Search the Kenyan food database by canonical name or alias.
 */
export function searchKenyanFoodDb(query: string, limit = 3): { query: string; matches: FoodEntry[] } {
  const q = query.toLowerCase().trim();
  const clampedLimit = Math.min(Math.max(Number(limit || 3), 1), 5);

  if (!q) {
    return { query: q, matches: [] };
  }

  const matches = FOODS.filter(
    (f) =>
      f.canonical_name.toLowerCase().includes(q) ||
      f.aliases.some((a) => a.toLowerCase().includes(q) || q.includes(a.toLowerCase()))
  ).slice(0, clampedLimit);

  return { query: q, matches };
}

/**
 * Retrieve portion conversions for a given food_id and optional unit hint.
 */
export function getPortionConversion(foodId: string, unitHint?: string) {
  const food = FOODS.find((f) => f.food_id === foodId);
  if (!food) {
    return { error: "food_id not found" };
  }

  const hint = unitHint?.toLowerCase().trim();
  const suggested = hint
    ? food.portions.find((p) => p.unit.toLowerCase().includes(hint)) ?? null
    : null;

  return {
    food_id: food.food_id,
    portions: food.portions,
    suggested_portion: suggested,
  };
}

/**
 * Execute a Gemini function call against the Kenyan food database.
 */
export async function executeToolCall(
  name: string,
  args: Record<string, unknown>
): Promise<Record<string, unknown>> {
  if (name === "search_kenyan_food_db") {
    return searchKenyanFoodDb(String(args.query ?? ""), Number(args.limit ?? 3));
  }

  if (name === "get_portion_conversion") {
    return getPortionConversion(
      String(args.food_id ?? ""),
      args.unit_hint ? String(args.unit_hint) : undefined
    );
  }

  return { error: `Unknown tool: ${name}` };
}
