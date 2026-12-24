import { describe, expect, it } from "vitest";
import { mealsToCsv } from "@/lib/export/csv";
import type { Meal } from "@/lib/nutrition/types";

const meal: Meal = {
  id: "m",
  loggedAt: "2026-12-21T04:00:00.000Z",
  dayKey: "2026-12-21",
  title: 'Lunch, "big"',
  items: [
    {
      id: "i",
      name: "=HYPERLINK(1)",
      baseGrams: 200,
      baseGramsLow: 200,
      baseGramsHigh: 200,
      portion: 1.5,
      per100g: { kcal: 130, protein: 2.5, carbs: 28, fat: 0.3 },
      source: "manual",
      corrected: true,
    },
  ],
};

describe("mealsToCsv", () => {
  it("writes a header only when there is nothing to export", () => {
    expect(mealsToCsv([])).toBe(
      "date,logged_at,meal,item,grams,kcal,protein_g,carbs_g,fat_g,source,corrected,model_confidence_pct,meal_type\r\n",
    );
  });

  it("writes one row per item with scaled values, quoting and formula guarding", () => {
    const [, row] = mealsToCsv([meal]).trimEnd().split("\r\n");
    expect(row).toBe(
      `2026-12-21,2026-12-21T04:00:00.000Z,"Lunch, ""big""",'=HYPERLINK(1),300,390,7.5,84,0.9,manual,true,,`,
    );
  });

  it("includes the model's confidence and the meal type", () => {
    const photo = { ...meal, slot: "lunch" as const, items: [{ ...meal.items[0]!, source: "photo" as const, confidence: 72 }] };
    expect(mealsToCsv([photo])).toContain(",photo,true,72,lunch\r\n");
  });

  it("guards every formula-starting character and quotes line breaks", () => {
    for (const start of ["+", "-", "@", "\t"]) {
      const risky = { ...meal, title: "t", items: [{ ...meal.items[0]!, name: `${start}cmd` }] };
      expect(mealsToCsv([risky])).toContain(`'${start}cmd`);
    }
    const multiline = { ...meal, title: "two\nlines" };
    expect(mealsToCsv([multiline])).toContain('"two\nlines"');
  });

  it("writes plain numbers without quoting", () => {
    const negative = { ...meal, items: [{ ...meal.items[0]!, name: "x", per100g: { kcal: 0, protein: 0, carbs: 0, fat: 0 } }] };
    expect(mealsToCsv([negative])).toContain(",x,300,0,0,0,0,");
  });
});
