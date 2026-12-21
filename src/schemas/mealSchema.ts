import { Type, type Schema } from "@google/genai";

export interface NutritionMacros {
  energy_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
}

export type PortionSource =
  | "user_specified"
  | "household_conversion"
  | "estimated_default";

export interface MealItem {
  raw_mention: string;
  canonical_name: string;
  matched_food_id: string | null;
  quantity_label: string;
  estimated_grams: number;
  portion_source: PortionSource;
  nutrition: NutritionMacros;
  confidence: number;
}

export interface MealAnalysisResponse {
  meal_summary: string;
  meal_type: "breakfast" | "lunch" | "dinner" | "snack" | "unspecified";
  items: MealItem[];
  totals: NutritionMacros;
  needs_clarification: boolean;
  clarification_questions: string[];
}

export const MEAL_ANALYSIS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    meal_summary: {
      type: Type.STRING,
      description: "Concise human-readable summary of the parsed meal.",
    },
    meal_type: {
      type: Type.STRING,
      enum: ["breakfast", "lunch", "dinner", "snack", "unspecified"],
    },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          raw_mention: { type: Type.STRING },
          canonical_name: { type: Type.STRING },
          matched_food_id: { type: Type.STRING, nullable: true },
          quantity_label: { type: Type.STRING },
          estimated_grams: { type: Type.NUMBER },
          portion_source: {
            type: Type.STRING,
            enum: ["user_specified", "household_conversion", "estimated_default"],
          },
          nutrition: {
            type: Type.OBJECT,
            properties: {
              energy_kcal: { type: Type.NUMBER },
              protein_g: { type: Type.NUMBER },
              carbs_g: { type: Type.NUMBER },
              fat_g: { type: Type.NUMBER },
              fiber_g: { type: Type.NUMBER },
            },
            required: ["energy_kcal", "protein_g", "carbs_g", "fat_g", "fiber_g"],
          },
          confidence: { type: Type.NUMBER },
        },
        required: [
          "raw_mention",
          "canonical_name",
          "matched_food_id",
          "quantity_label",
          "estimated_grams",
          "portion_source",
          "nutrition",
          "confidence",
        ],
      },
    },
    totals: {
      type: Type.OBJECT,
      properties: {
        energy_kcal: { type: Type.NUMBER },
        protein_g: { type: Type.NUMBER },
        carbs_g: { type: Type.NUMBER },
        fat_g: { type: Type.NUMBER },
        fiber_g: { type: Type.NUMBER },
      },
      required: ["energy_kcal", "protein_g", "carbs_g", "fat_g", "fiber_g"],
    },
    needs_clarification: { type: Type.BOOLEAN },
    clarification_questions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    "meal_summary",
    "meal_type",
    "items",
    "totals",
    "needs_clarification",
    "clarification_questions",
  ],
};
