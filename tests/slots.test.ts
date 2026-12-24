import { describe, expect, it } from "vitest";
import { toFoodItem } from "@/lib/nutrition/math";
import { slotFrom, slotKcal, withSlot } from "@/lib/nutrition/slots";
import type { Meal, MealSlot } from "@/lib/nutrition/types";

const meal = (slot: MealSlot | undefined, grams: number): Meal => ({
  id: `${slot}-${grams}`,
  loggedAt: "2026-12-21T12:00:00.000Z",
  dayKey: "2026-12-21",
  title: "Meal",
  slot,
  items: [
    toFoodItem(
      { name: "Rice", grams, gramsLow: grams, gramsHigh: grams, per100g: { kcal: 100, protein: 0, carbs: 0, fat: 0 } },
      "manual",
      "i",
    ),
  ],
});

describe("meal slots", () => {
  it("round-trips a slot through the URL", () => {
    expect(slotFrom(new URL(withSlot("/log", "dinner"), "https://example.test").searchParams)).toBe("dinner");
  });

  it("ignores a missing or unknown slot", () => {
    expect(slotFrom(new URLSearchParams())).toBeUndefined();
    expect(slotFrom(new URLSearchParams("meal=toString"))).toBeUndefined();
  });

  it("adds up everything logged under one slot", () => {
    const meals = [meal("lunch", 100), meal("lunch", 50), meal("dinner", 300), meal(undefined, 500)];
    expect(slotKcal(meals, "lunch")).toBe(150);
    expect(slotKcal(meals, "breakfast")).toBeNull();
    expect(slotKcal([meal("lunch", 0)], "lunch")).toBe(0);
  });
});
