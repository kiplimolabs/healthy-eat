import "dotenv/config";
import { handleAnalyzeMeal } from "../services/analyzeMealService.js";
import type { MealAnalysisResponse } from "../schemas/mealSchema.js";

const EDGE_CASES = [
  "Ugali, sukuma wiki na robo beef choma",
  "Chapati mbili na madondo",
  "Chai ya rangi bila sukari na mandazi mbili",
  "Smokie pasua na chipo mwitu",
];

async function main() {
  for (const mealText of EDGE_CASES) {
    console.log(`\n=== Evaluating: "${mealText}" ===`);
    const res = await handleAnalyzeMeal({ mealText });
    if (res.status !== 200) {
      console.error(`Failed (${res.status}):`, res.body);
      continue;
    }

    const body = res.body as MealAnalysisResponse;
    const matched = body.matched_foods.filter((i) => i.matched_food_id !== null).length;
    console.log(`Summary: ${body.meal_summary} (${body.heaviness} | ${body.verdict})`);
    console.log(`Feedback: ${body.feedback}`);
    console.log(`Tip: ${body.suggestion_tip} | DB Hit: ${matched}/${body.matched_foods.length}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
