import type { MealAnalysisResponse, NutritionMacros } from "../schemas/mealSchema.js";

const MAX_ITEM_GRAMS = 5000;
const MAX_MEAL_KCAL = 10000;

function hasNegativeMacro(macros: NutritionMacros): boolean {
  return (
    macros.energy_kcal < 0 ||
    macros.protein_g < 0 ||
    macros.carbs_g < 0 ||
    macros.fat_g < 0 ||
    macros.fiber_g < 0
  );
}

export interface GuardrailResult {
  valid: boolean;
  reason?: string;
  hitRate: number;
}

/**
 * Validate model-generated meal analysis to reject negative numbers
 * or implausible single-meal totals/grams, and compute DB hit rate.
 */
export function validateMealAnalysis(analysis: MealAnalysisResponse): GuardrailResult {
  if (!Array.isArray(analysis.items)) {
    return { valid: false, reason: "Missing items array", hitRate: 0 };
  }

  if (hasNegativeMacro(analysis.totals) || analysis.totals.energy_kcal > MAX_MEAL_KCAL) {
    return {
      valid: false,
      reason: "Implausible meal totals detected",
      hitRate: 0,
    };
  }

  let matchedCount = 0;
  for (const item of analysis.items) {
    if (item.estimated_grams < 0 || item.estimated_grams > MAX_ITEM_GRAMS) {
      return {
        valid: false,
        reason: `Implausible gram estimate for ${item.canonical_name}`,
        hitRate: 0,
      };
    }
    if (hasNegativeMacro(item.nutrition)) {
      return {
        valid: false,
        reason: `Negative macro value for ${item.canonical_name}`,
        hitRate: 0,
      };
    }
    if (item.matched_food_id !== null && item.matched_food_id !== "") {
      matchedCount++;
    }
  }

  const hitRate = analysis.items.length > 0 ? matchedCount / analysis.items.length : 0;
  return { valid: true, hitRate };
}
