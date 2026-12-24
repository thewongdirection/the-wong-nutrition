import type { MealEstimate } from "@/lib/nutrition/types";
import type { Estimator } from "./types";

/** Fixed sample numbers, used when no model key is configured. Not real nutrition data. */
const SAMPLE: MealEstimate = {
  title: "Sample meal",
  items: [
    {
      name: "Sample rice",
      grams: 200,
      gramsLow: 160,
      gramsHigh: 250,
      per100g: { kcal: 130, protein: 2.5, carbs: 28, fat: 0.3 },
      confidence: 90,
    },
    {
      name: "Sample chicken",
      grams: 120,
      gramsLow: 90,
      gramsHigh: 150,
      per100g: { kcal: 190, protein: 25, carbs: 0, fat: 9 },
      confidence: 75,
    },
    {
      name: "Sample vegetables",
      grams: 80,
      gramsLow: 60,
      gramsHigh: 110,
      per100g: { kcal: 45, protein: 2, carbs: 5, fat: 2 },
      confidence: 50,
    },
  ],
  notes: "Sample numbers only. Add a model key on the server to analyse real photos.",
  demo: true,
};

export class MockEstimator implements Estimator {
  async estimate(): Promise<MealEstimate> {
    return structuredClone(SAMPLE);
  }
}
