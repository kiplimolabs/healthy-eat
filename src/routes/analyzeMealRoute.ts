import { Router } from "express";
import { handleAnalyzeMeal } from "../services/analyzeMealService.js";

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
