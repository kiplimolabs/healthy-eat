interface VercelReq {
  method?: string;
}

interface VercelRes {
  status(code: number): VercelRes;
  json(payload: unknown): void;
}

export default function handler(_req: VercelReq, res: VercelRes) {
  res.status(200).json({
    status: "ok",
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  });
}
