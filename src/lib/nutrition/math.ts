import type { EstimatedItem, FoodItem, FoodSource, KcalRange, Meal, Nutrients } from "./types";

export const PORTION_CHOICES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

export function addNutrients(a: Nutrients, b: Nutrients): Nutrients {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    carbs: a.carbs + b.carbs,
    fat: a.fat + b.fat,
  };
}

function scale(per100g: Nutrients, grams: number): Nutrients {
  const factor = grams / 100;
  return {
    kcal: per100g.kcal * factor,
    protein: per100g.protein * factor,
    carbs: per100g.carbs * factor,
    fat: per100g.fat * factor,
  };
}

export function itemGrams(item: FoodItem): number {
  return item.baseGrams * item.portion;
}

export function itemNutrients(item: FoodItem): Nutrients {
  return scale(item.per100g, itemGrams(item));
}

export function itemKcalRange(item: FoodItem): KcalRange {
  return {
    low: scale(item.per100g, item.baseGramsLow * item.portion).kcal,
    high: scale(item.per100g, item.baseGramsHigh * item.portion).kcal,
  };
}

export function mealTotals(items: readonly FoodItem[]): Nutrients {
  return items.map(itemNutrients).reduce(addNutrients, ZERO);
}

export function mealKcalRange(items: readonly FoodItem[]): KcalRange {
  return items.map(itemKcalRange).reduce(
    (sum, range) => ({ low: sum.low + range.low, high: sum.high + range.high }),
    { low: 0, high: 0 },
  );
}

export function dayTotals(meals: readonly Meal[]): Nutrients {
  return meals.map((meal) => mealTotals(meal.items)).reduce(addNutrients, ZERO);
}

/** Share of a day's calories that came from exact or user-corrected entries (0 to 1). */
export function confirmedShare(meals: readonly Meal[]): number {
  let confirmed = 0;
  let total = 0;
  for (const item of meals.flatMap((meal) => meal.items)) {
    const kcal = itemNutrients(item).kcal;
    total += kcal;
    if (item.corrected || item.source !== "photo") confirmed += kcal;
  }
  return total > 0 ? confirmed / total : 0;
}

const finiteOr = (value: number, fallback: number): number =>
  Number.isFinite(value) ? value : fallback;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, finiteOr(value, min)));

/** Keeps per-100 g values physically possible, whatever the source claimed. */
export function sanitizePer100g(per100g: Nutrients): Nutrients {
  return {
    kcal: clamp(per100g.kcal, 0, 900),
    protein: clamp(per100g.protein, 0, 100),
    carbs: clamp(per100g.carbs, 0, 100),
    fat: clamp(per100g.fat, 0, 100),
  };
}

const MAX_GRAMS = 5000;

/** Turns an estimator's item into a stored item with a consistent range. */
export function toFoodItem(
  estimated: EstimatedItem,
  source: FoodSource,
  id: string,
): FoodItem {
  const grams = clamp(estimated.grams, 0, MAX_GRAMS);
  return {
    id,
    name: estimated.name.trim().slice(0, 80) || "Unnamed item",
    baseGrams: grams,
    baseGramsLow: clamp(Math.min(finiteOr(estimated.gramsLow, grams), grams), 0, MAX_GRAMS),
    baseGramsHigh: clamp(Math.max(finiteOr(estimated.gramsHigh, grams), grams), 0, MAX_GRAMS),
    portion: 1,
    per100g: sanitizePer100g(estimated.per100g),
    source,
    corrected: source !== "photo",
    ...(source === "photo" && Number.isFinite(estimated.confidence)
      ? { confidence: Math.round(clamp(estimated.confidence ?? 0, 0, 100)) }
      : {}),
  };
}

/** Below this, the review screen asks the user to check the item. */
const LOW_CONFIDENCE = 60;

/** The model's confidence, for as long as the item is still the model's own estimate. */
export function openConfidence(item: FoodItem): { percent: number; low: boolean } | null {
  if (item.corrected || item.confidence === undefined) return null;
  return { percent: item.confidence, low: item.confidence < LOW_CONFIDENCE };
}

/** Applies a user's portion choice and marks the item as corrected. */
export function withPortion(item: FoodItem, portion: number): FoodItem {
  return { ...item, portion: clamp(portion, 0, 10), corrected: true };
}

/** True once the user has replaced a photo estimate's weight range with one weight. */
export function hasExactWeight(item: FoodItem): boolean {
  return item.corrected && item.baseGramsLow === item.baseGramsHigh;
}

/** Replaces the amount with an exact weight, which removes the range. */
export function withExactGrams(item: FoodItem, grams: number): FoodItem {
  const exact = clamp(grams, 0, MAX_GRAMS);
  return {
    ...item,
    baseGrams: exact,
    baseGramsLow: exact,
    baseGramsHigh: exact,
    portion: 1,
    corrected: true,
  };
}
