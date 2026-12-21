import { Type, type Schema } from "@google/genai";

export interface MatchedFoodRef {
  raw_mention: string;
  canonical_name: string;
  matched_food_id: string | null;
}

export interface MealAnalysisResponse {
  meal_summary: string;
  meal_type: "breakfast" | "lunch" | "supper" | "dinner" | "snack" | "unspecified";
  heaviness: "light" | "moderate" | "heavy";
  verdict: "great" | "good" | "okay" | "needs_balance";
  feedback: string;
  highlights: string[];
  suggestion_tip: string;
  matched_foods: MatchedFoodRef[];
}

export const MEAL_ANALYSIS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    meal_summary: {
      type: Type.STRING,
      description: "Concise human-readable summary of what the user ate.",
    },
    meal_type: {
      type: Type.STRING,
      enum: ["breakfast", "lunch", "supper", "dinner", "snack", "unspecified"],
    },
    heaviness: {
      type: Type.STRING,
      enum: ["light", "moderate", "heavy"],
      description: "How light or heavy the meal is overall.",
    },
    verdict: {
      type: Type.STRING,
      enum: ["great", "good", "okay", "needs_balance"],
      description: "Overall nutritional quality verdict.",
    },
    feedback: {
      type: Type.STRING,
      description:
        "Short, friendly 1-2 sentence description of the meal (e.g., whether it's light or filling, gentle on digestion, and what nutrients like protein or veggies it provides).",
    },
    highlights: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "2 to 4 short tags like 'Has protein', 'Light meal', 'Gentle on stomach', 'Low fiber'.",
    },
    suggestion_tip: {
      type: Type.STRING,
      description:
        "One short, practical Kenyan-friendly tip on what to pair it with or watch out for next meal (e.g., 'Add wet mboga or pawpaw later so low-fiber starches keep moving').",
    },
    matched_foods: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          raw_mention: { type: Type.STRING },
          canonical_name: { type: Type.STRING },
          matched_food_id: { type: Type.STRING, nullable: true },
        },
        required: ["raw_mention", "canonical_name", "matched_food_id"],
      },
    },
  },
  required: [
    "meal_summary",
    "meal_type",
    "heaviness",
    "verdict",
    "feedback",
    "highlights",
    "suggestion_tip",
    "matched_foods",
  ],
};

export interface MealSuggestionItem {
  title: string;
  source_type: "kibanda_or_shop" | "home_cooked" | "travel_kit";
  description: string;
  why_it_works: string;
  how_to_prepare_or_order: string;
  tags: string[];
}

export interface MealSuggestionsResponse {
  meal_time: "breakfast" | "lunch" | "supper" | "snack";
  intro: string;
  suggestions: MealSuggestionItem[];
  what_to_skip: string[];
}

export const MEAL_SUGGESTIONS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    meal_time: {
      type: Type.STRING,
      enum: ["breakfast", "lunch", "supper", "snack"],
    },
    intro: {
      type: Type.STRING,
      description:
        "A short, warm 1-2 sentence intro acknowledging the user's context, recent meals, or stomach comfort.",
    },
    suggestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: "Name of the Kenyan meal or combo.",
          },
          source_type: {
            type: Type.STRING,
            enum: ["kibanda_or_shop", "home_cooked", "travel_kit"],
          },
          description: {
            type: Type.STRING,
            description: "Short 1-sentence description of the meal.",
          },
          why_it_works: {
            type: Type.STRING,
            description:
              "Short note on why it fits right now (e.g., balances yesterday's low-fiber starch, gentle on stomach, easy protein).",
          },
          how_to_prepare_or_order: {
            type: Type.STRING,
            description:
              "Practical 1-2 sentence tip on how to order at a kibanda/hotel (e.g. 'Ask for extra supu, skip pilipili') or cook quickly at home.",
          },
          tags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          "title",
          "source_type",
          "description",
          "why_it_works",
          "how_to_prepare_or_order",
          "tags",
        ],
      },
    },
    what_to_skip: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "1 to 3 short items to skip right now if relevant (e.g. 'Heavy pilipili & raw kachumbari', 'Sodas/carbonated drinks').",
    },
  },
  required: ["meal_time", "intro", "suggestions", "what_to_skip"],
};
