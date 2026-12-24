import { describe, expect, it } from "vitest";
import {
  confirmedShare,
  dayTotals,
  hasExactWeight,
  itemKcalRange,
  itemNutrients,
  mealKcalRange,
  mealTotals,
  openConfidence,
  sanitizePer100g,
  toFoodItem,
  withExactGrams,
  withPortion,
} from "@/lib/nutrition/math";
import type { EstimatedItem, Meal } from "@/lib/nutrition/types";

const rice: EstimatedItem = {
  name: " Rice ",
  grams: 200,
  gramsLow: 150,
  gramsHigh: 260,
  per100g: { kcal: 130, protein: 2.5, carbs: 28, fat: 0.3 },
};

const mealOf = (...items: Meal["items"]): Meal => ({
  id: "m",
  loggedAt: "2026-12-21T12:00:00.000Z",
  dayKey: "2026-12-21",
  title: "Lunch",
  items,
});

describe("toFoodItem", () => {
  it("trims the name and starts a photo item uncorrected at portion 1", () => {
    const item = toFoodItem(rice, "photo", "a");
    expect(item).toMatchObject({ name: "Rice", portion: 1, corrected: false, baseGrams: 200 });
  });

  it("treats barcode and manual entries as already confirmed", () => {
    expect(toFoodItem(rice, "barcode", "a").corrected).toBe(true);
    expect(toFoodItem(rice, "manual", "a").corrected).toBe(true);
  });

  it("forces the range to contain the best estimate", () => {
    const item = toFoodItem({ ...rice, gramsLow: 300, gramsHigh: 100 }, "photo", "a");
    expect(item.baseGramsLow).toBe(200);
    expect(item.baseGramsHigh).toBe(200);
  });

  it("clamps impossible values instead of trusting the source", () => {
    const item = toFoodItem(
      { ...rice, grams: -5, per100g: { kcal: 5000, protein: Number.NaN, carbs: -1, fat: 250 } },
      "photo",
      "a",
    );
    expect(item.baseGrams).toBe(0);
    expect(item.per100g).toEqual({ kcal: 900, protein: 0, carbs: 0, fat: 100 });
  });

  it("falls back to the best estimate when a range bound is not a number", () => {
    const item = toFoodItem({ ...rice, gramsLow: Number.NaN, gramsHigh: Number.NaN }, "photo", "a");
    expect([item.baseGramsLow, item.baseGramsHigh]).toEqual([200, 200]);
  });

  it("names an item that arrives without a name", () => {
    expect(toFoodItem({ ...rice, name: "   " }, "photo", "a").name).toBe("Unnamed item");
  });
});

describe("openConfidence", () => {
  const photo = (confidence?: number) => toFoodItem({ ...rice, confidence }, "photo", "a");

  it("reports the model's confidence and flags low values", () => {
    expect(openConfidence(photo(84.6))).toEqual({ percent: 85, low: false });
    expect(openConfidence(photo(59))).toEqual({ percent: 59, low: true });
  });

  it("clamps out-of-range values and drops missing ones", () => {
    expect(openConfidence(photo(140))?.percent).toBe(100);
    expect(openConfidence(photo(-5))?.percent).toBe(0);
    expect(openConfidence(photo(Number.NaN))).toBeNull();
    expect(openConfidence(photo())).toBeNull();
  });

  it("no longer applies once the user corrects the item, or to other sources", () => {
    expect(openConfidence(withPortion(photo(80), 1))).toBeNull();
    expect(openConfidence(withExactGrams(photo(80), 150))).toBeNull();
    expect(openConfidence(toFoodItem({ ...rice, confidence: 80 }, "barcode", "a"))).toBeNull();
  });
});

describe("nutrient maths", () => {
  it("scales per-100 g values by grams and portion", () => {
    const item = withPortion(toFoodItem(rice, "photo", "a"), 1.5);
    expect(itemNutrients(item).kcal).toBeCloseTo(390);
    expect(itemNutrients(item).carbs).toBeCloseTo(84);
  });

  it("scales the range with the portion", () => {
    const item = withPortion(toFoodItem(rice, "photo", "a"), 0.5);
    expect(itemKcalRange(item)).toEqual({ low: 97.5, high: 169 });
  });

  it("collapses the range once an exact weight is entered", () => {
    const item = withExactGrams(toFoodItem(rice, "photo", "a"), 180);
    expect(itemKcalRange(item)).toEqual({ low: 234, high: 234 });
    expect(item.corrected).toBe(true);
    expect(item.portion).toBe(1);
  });

  it("counts a weight as exact only after one is entered", () => {
    const item = toFoodItem(rice, "photo", "a");
    expect(hasExactWeight(item)).toBe(false);
    expect(hasExactWeight(withPortion(item, 1.5))).toBe(false);
    expect(hasExactWeight(withExactGrams(item, 180))).toBe(true);
  });

  it("treats unusable corrections as zero rather than NaN", () => {
    const item = toFoodItem(rice, "photo", "a");
    expect(withExactGrams(item, Number.NaN).baseGrams).toBe(0);
    expect(withExactGrams(item, -20).baseGrams).toBe(0);
    expect(withPortion(item, Number.NaN).portion).toBe(0);
  });

  it("sums meals and days", () => {
    const a = toFoodItem(rice, "photo", "a");
    const b = toFoodItem({ ...rice, name: "More rice", grams: 100, gramsLow: 100, gramsHigh: 100 }, "manual", "b");
    expect(mealTotals([a, b]).kcal).toBeCloseTo(390);
    expect(mealKcalRange([a, b])).toEqual({ low: 325, high: 468 });
    expect(dayTotals([mealOf(a), mealOf(b)]).kcal).toBeCloseTo(390);
    expect(mealTotals([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });

  it("reports the share of calories from confirmed entries", () => {
    const estimated = toFoodItem(rice, "photo", "a"); // 260 kcal
    const scanned = toFoodItem({ ...rice, grams: 100 }, "barcode", "b"); // 130 kcal
    expect(confirmedShare([mealOf(estimated, scanned)])).toBeCloseTo(130 / 390);
    expect(confirmedShare([mealOf(withPortion(estimated, 1), scanned)])).toBe(1);
    expect(confirmedShare([])).toBe(0);
  });

  it("sanitises non-finite per-100 g values", () => {
    expect(sanitizePer100g({ kcal: Infinity, protein: 10, carbs: 10, fat: 10 }).kcal).toBe(0);
  });
});
