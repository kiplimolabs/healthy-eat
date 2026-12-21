import { GoogleGenAI, type Content, type GenerateContentConfig } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (cachedClient) return cachedClient;
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    throw new Error("GEMINI_API_KEY is not configured in environment variables.");
  }
  cachedClient = new GoogleGenAI({ apiKey });
  return cachedClient;
}

export function resolveModel(modelOverride?: string): string {
  return modelOverride?.trim() || process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
}

const RETRYABLE_STATUS_CODES = new Set([429, 503]);
const FALLBACK_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash",
  "gemini-flash-lite-latest",
];

function isRetryableOrUnavailableError(err: unknown): boolean {
  if (typeof err === "object" && err !== null && "status" in err) {
    const status = Number((err as { status: unknown }).status);
    return RETRYABLE_STATUS_CODES.has(status) || status === 404;
  }
  if (err instanceof TypeError && err.message.includes("fetch failed")) {
    return true;
  }
  return false;
}

/**
 * Thin model adapter wrapping @google/genai so Antigravity AI model routing
 * or fallback tiers can be swapped without changing route/service logic.
 */
export async function runModelTurn(params: {
  model?: string;
  contents: Content[];
  config: GenerateContentConfig;
}) {
  const ai = getClient();
  const primaryModel = resolveModel(params.model);
  const candidates = Array.from(new Set([primaryModel, ...FALLBACK_MODELS]));
  let lastError: unknown;

  for (const model of candidates) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        return await ai.models.generateContent({
          model,
          contents: params.contents,
          config: params.config,
        });
      } catch (err) {
        lastError = err;
        if (!isRetryableOrUnavailableError(err)) {
          throw err;
        }
        if (attempt === 1) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      }
    }
    console.warn(`[modelAdapter] ${model} unavailable, trying next fallback model...`);
  }

  throw lastError ?? new Error("Model call failed across all fallback models");
}
