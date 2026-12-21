import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { searchKenyanFoodDb, getPortionConversion } from "../src/tools/foodTools.js";
import { validateMealAnalysis } from "../src/services/guardrails.js";
import { AnalyzeRequestSchema } from "../src/services/analyzeMealService.js";
import { MealLruCache } from "../src/services/cache.js";

describe("Kenyan Food DB Tools", () => {
  it("finds ugali and sukuma wiki by English, Swahili, and Sheng aliases", () => {
    const ugali = searchKenyanFoodDb("sima");
    assert.ok(ugali.matches.some((m) => m.food_id === "ke_ugali_white_maize"));

    const skuma = searchKenyanFoodDb("skuma");
    assert.ok(skuma.matches.some((m) => m.food_id === "ke_sukuma_wiki_cooked"));
  });

  it("returns portion conversions for nyama choma robo", () => {
    const portion = getPortionConversion("ke_nyama_choma_beef", "robo");
    assert.equal(portion.food_id, "ke_nyama_choma_beef");
    assert.equal(portion.suggested_portion?.grams, 250);
  });
});

describe("Request & Guardrail Validation", () => {
  it("rejects empty or too-short mealText", () => {
    const res = AnalyzeRequestSchema.safeParse({ mealText: "a" });
    assert.equal(res.success, false);
  });

  it("accepts valid Kenyan meal analysis and computes DB hit rate", () => {
    const result = validateMealAnalysis({
      meal_summary: "Ugali and sukuma wiki",
      meal_type: "dinner",
      items: [
        {
          raw_mention: "ugali",
          canonical_name: "Ugali (White Maize Meal)",
          matched_food_id: "ke_ugali_white_maize",
          quantity_label: "1 medium serving",
          estimated_grams: 280,
          portion_source: "estimated_default",
          nutrition: {
            energy_kcal: 367,
            protein_g: 7.6,
            carbs_g: 79.5,
            fat_g: 2.0,
            fiber_g: 6.2,
          },
          confidence: 0.95,
        },
      ],
      totals: {
        energy_kcal: 367,
        protein_g: 7.6,
        carbs_g: 79.5,
        fat_g: 2.0,
        fiber_g: 6.2,
      },
      needs_clarification: false,
      clarification_questions: [],
    });

    assert.equal(result.valid, true);
    assert.equal(result.hitRate, 1);
  });

  it("rejects negative macros or implausible gram estimates", () => {
    const result = validateMealAnalysis({
      meal_summary: "Invalid meal",
      meal_type: "snack",
      items: [
        {
          raw_mention: "chapati",
          canonical_name: "Chapati",
          matched_food_id: "ke_chapati_brown_white",
          quantity_label: "1 chapati",
          estimated_grams: -50,
          portion_source: "user_specified",
          nutrition: {
            energy_kcal: 100,
            protein_g: 3,
            carbs_g: 15,
            fat_g: 3,
            fiber_g: 1,
          },
          confidence: 0.9,
        },
      ],
      totals: {
        energy_kcal: 100,
        protein_g: 3,
        carbs_g: 15,
        fat_g: 3,
        fiber_g: 1,
      },
      needs_clarification: false,
      clarification_questions: [],
    });

    assert.equal(result.valid, false);
  });
});

describe("MealLruCache", () => {
  it("stores and retrieves entries before TTL", () => {
    const cache = new MealLruCache<string>(2, 60_000);
    cache.set("ugali", "cached-result");
    assert.equal(cache.get("ugali"), "cached-result");
  });
});
