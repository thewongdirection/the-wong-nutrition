import { itemGrams, itemNutrients } from "@/lib/nutrition/math";
import type { Meal } from "@/lib/nutrition/types";

const HEADER = [
  "date",
  "logged_at",
  "meal",
  "item",
  "grams",
  "kcal",
  "protein_g",
  "carbs_g",
  "fat_g",
  "source",
  "corrected",
  "model_confidence_pct",
  "meal_type",
];

/** Quotes a cell and defuses text that a spreadsheet would run as a formula. */
function cell(value: string | number | boolean): string {
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const round1 = (value: number): number => Math.round(value * 10) / 10;

/** One row per logged item, oldest meal first. */
export function mealsToCsv(meals: readonly Meal[]): string {
  const rows = meals.flatMap((meal) =>
    meal.items.map((item) => {
      const nutrients = itemNutrients(item);
      return [
        meal.dayKey,
        meal.loggedAt,
        meal.title,
        item.name,
        round1(itemGrams(item)),
        round1(nutrients.kcal),
        round1(nutrients.protein),
        round1(nutrients.carbs),
        round1(nutrients.fat),
        item.source,
        item.corrected,
        item.confidence ?? "",
        meal.slot ?? "",
      ];
    }),
  );
  return [HEADER, ...rows].map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}
