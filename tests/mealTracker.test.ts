import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { searchKenyanFoodDb, getPortionConversion } from "../src/tools/foodTools.js";
import { validateMealAnalysis } from "../src/services/guardrails.js";
import { AnalyzeRequestSchema } from "../src/services/analyzeMealService.js";
import { SuggestRequestSchema } from "../src/services/suggestMealsService.js";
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

  it("validates meal suggestion requests for breakfast, lunch, supper, and snack", () => {
    const valid = SuggestRequestSchema.safeParse({
      mealTime: "supper",
      setting: "home",
      preferences: "something light",
      recentMeals: ["lunch: Rice and minji", "supper: Plain spaghetti"],
    });
    assert.equal(valid.success, true);

    const invalid = SuggestRequestSchema.safeParse({ mealTime: "brunch" });
    assert.equal(invalid.success, false);
  });

  it("accepts valid qualitative meal analysis and computes DB hit rate", () => {
    const result = validateMealAnalysis({
      meal_summary: "Ugali and sukuma wiki with beef",
      meal_type: "lunch",
      heaviness: "moderate",
      verdict: "great",
      feedback: "That's a balanced, filling meal with good protein and greens.",
      highlights: ["Has protein", "Good fiber"],
      suggestion_tip: "Great balance—just keep hydrated!",
      matched_foods: [
        {
          raw_mention: "ugali",
          canonical_name: "Ugali (White Maize Meal)",
          matched_food_id: "ke_ugali_white_maize",
        },
        {
          raw_mention: "sukuma wiki",
          canonical_name: "Sukuma Wiki (Sautéed Collard Greens)",
          matched_food_id: "ke_sukuma_wiki_cooked",
        },
      ],
    });

    assert.equal(result.valid, true);
    assert.equal(result.hitRate, 1);
  });

  it("rejects empty feedback text", () => {
    const result = validateMealAnalysis({
      meal_summary: "Empty",
      meal_type: "snack",
      heaviness: "light",
      verdict: "okay",
      feedback: "   ",
      highlights: [],
      suggestion_tip: "",
      matched_foods: [],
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
