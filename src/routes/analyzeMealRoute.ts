import { Router } from "express";
import { handleAnalyzeMeal } from "../services/analyzeMealService.js";
import { handleSuggestMeals } from "../services/suggestMealsService.js";

export const mealsRouter = Router();

mealsRouter.post("/analyze", async (req, res) => {
  try {
    const result = await handleAnalyzeMeal(req.body);
    res.status(result.status).json(result.body);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected server error";
    console.error("[/api/meals/analyze]", message);
    res.status(500).json({ error: message });
  }
});

mealsRouter.post("/suggest", async (req, res) => {
  try {
    const result = await handleSuggestMeals(req.body);
    res.status(result.status).json(result.body);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected server error";
    console.error("[/api/meals/suggest]", message);
    res.status(500).json({ error: message });
  }
});
