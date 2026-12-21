import "dotenv/config";
import path from "node:path";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { mealsRouter } from "./routes/analyzeMealRoute.js";

const app = express();
const port = Number(process.env.PORT || 8080);
const allowedOrigin = process.env.ALLOWED_ORIGIN || `http://localhost:${port}`;

const createHelmet =
  (helmet as unknown as { default?: (opts?: Record<string, unknown>) => express.RequestHandler })
    .default ?? (helmet as unknown as (opts?: Record<string, unknown>) => express.RequestHandler);
const createRateLimit =
  (rateLimit as unknown as { default?: (opts?: Record<string, unknown>) => express.RequestHandler })
    .default ?? (rateLimit as unknown as (opts?: Record<string, unknown>) => express.RequestHandler);

app.use(
  createHelmet({
    contentSecurityPolicy: false,
  })
);
app.use(cors({ origin: allowedOrigin }));
app.use(express.json({ limit: "64kb" }));

const analyzeLimiter = createRateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again shortly." },
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite" });
});

app.use("/api/meals", analyzeLimiter, mealsRouter);
app.use(express.static(path.join(process.cwd(), "public")));

app.listen(port, () => {
  console.log(`Kenyan Meal Tracker server listening on http://localhost:${port}`);
});
