import { mealTotals } from "./math";
import { MEAL_SLOTS, type Meal, type MealSlot } from "./types";

export const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
};

/** Query parameter that carries the chosen meal from the day view to the logging screens. */
const SLOT_PARAM = "meal";

export function withSlot(path: string, slot: MealSlot): string {
  return `${path}?${SLOT_PARAM}=${slot}`;
}

/** Reads the chosen meal from a URL. Anything unknown counts as no choice. */
export function slotFrom(params: { get(name: string): string | null }): MealSlot | undefined {
  const value = params.get(SLOT_PARAM);
  return MEAL_SLOTS.find((slot) => slot === value);
}

/** Calories logged under one slot, or null when nothing is logged there. */
export function slotKcal(meals: readonly Meal[], slot: MealSlot): number | null {
  const logged = meals.filter((meal) => meal.slot === slot);
  return logged.length > 0 ? logged.reduce((sum, meal) => sum + mealTotals(meal.items).kcal, 0) : null;
}
