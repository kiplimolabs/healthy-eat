import type { MealAnalysisResponse } from "../schemas/mealSchema.js";

export interface GuardrailResult {
  valid: boolean;
  reason?: string;
  hitRate: number;
}

/**
 * Validate qualitative meal analysis response and compute DB hit rate.
 */
export function validateMealAnalysis(analysis: MealAnalysisResponse): GuardrailResult {
  if (!analysis || typeof analysis.feedback !== "string" || !analysis.feedback.trim()) {
    return { valid: false, reason: "Missing feedback text", hitRate: 0 };
  }

  if (!Array.isArray(analysis.matched_foods)) {
    return { valid: false, reason: "Missing matched_foods array", hitRate: 0 };
  }

  const matchedCount = analysis.matched_foods.filter(
    (f) => f.matched_food_id !== null && f.matched_food_id !== ""
  ).length;

  const hitRate =
    analysis.matched_foods.length > 0
      ? matchedCount / analysis.matched_foods.length
      : 0;

  return { valid: true, hitRate };
}
