import { handleAnalyzeMeal } from "../../src/services/analyzeMealService.js";

interface VercelReq {
  method?: string;
  body?: unknown;
}

interface VercelRes {
  status(code: number): VercelRes;
  json(payload: unknown): void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    const result = await handleAnalyzeMeal(req.body);
    res.status(result.status).json(result.body);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected server error";
    console.error("[/api/meals/analyze]", message);
    res.status(500).json({ error: message });
  }
}
