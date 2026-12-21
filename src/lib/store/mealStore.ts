import { mealSchema } from "@/lib/nutrition/schema";
import type { Meal } from "@/lib/nutrition/types";
import { readJson, type KeyValueStore } from "./keyValue";

const KEY = "twn.meals.v1";

const idOf = (entry: unknown): unknown =>
  typeof entry === "object" && entry !== null && "id" in entry ? entry.id : undefined;

/** Meals kept on this device. A hosted database can replace this class later without touching the screens. */
export class MealStore {
  constructor(private readonly store: KeyValueStore) {}

  /** All valid meals, oldest first. Entries that fail validation are skipped, not deleted. */
  list(): Meal[] {
    return this.readRaw()
      .map((entry) => mealSchema.safeParse(entry))
      .flatMap((result) => (result.success ? [result.data] : []))
      .sort((a, b) => a.loggedAt.localeCompare(b.loggedAt));
  }

  forDay(dayKey: string): Meal[] {
    return this.list().filter((meal) => meal.dayKey === dayKey);
  }

  /** Adds the meal, or replaces the one with the same id. */
  save(meal: Meal): void {
    this.write([...this.readRaw().filter((entry) => idOf(entry) !== meal.id), meal]);
  }

  remove(id: string): void {
    this.write(this.readRaw().filter((entry) => idOf(entry) !== id));
  }

  clear(): void {
    this.store.removeItem(KEY);
  }

  /** Stored entries as they are, so a write never drops one this version cannot read. */
  private readRaw(): unknown[] {
    const raw = readJson(this.store, KEY);
    return Array.isArray(raw) ? raw : [];
  }

  private write(entries: unknown[]): void {
    this.store.setItem(KEY, JSON.stringify(entries));
  }
}
