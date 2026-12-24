/** Energy in kcal; protein, carbs and fat in grams. */
export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export const NUTRIENT_KEYS = ["kcal", "protein", "carbs", "fat"] as const;
export type NutrientKey = (typeof NUTRIENT_KEYS)[number];

/** Where an item's numbers came from. Drives how much they can be trusted. */
export type FoodSource = "photo" | "barcode" | "manual";

export interface FoodItem {
  id: string;
  name: string;
  /** Best estimate of the amount, before the portion multiplier. */
  baseGrams: number;
  /** Plausible range for baseGrams. Equal to baseGrams for exact entries. */
  baseGramsLow: number;
  baseGramsHigh: number;
  /** User adjustment applied on top of baseGrams (1 = as estimated). */
  portion: number;
  per100g: Nutrients;
  source: FoodSource;
  /** True once the user has changed or confirmed the amount. */
  corrected: boolean;
  /** Photo items only: how sure the model said it was, 0 to 100. Its own judgement, not a measured accuracy. */
  confidence?: number;
}

/** The named meals offered on the day view. */
export const MEAL_SLOTS = ["breakfast", "lunch", "dinner"] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export interface Meal {
  id: string;
  /** ISO timestamp of when the meal was logged. */
  loggedAt: string;
  /** Local calendar day, YYYY-MM-DD, used to group meals. */
  dayKey: string;
  title: string;
  items: FoodItem[];
  /** Absent when the user did not say which meal it was. */
  slot?: MealSlot;
  note?: string;
}

/** What an estimator returns for one photo, before it becomes FoodItems. */
export interface EstimatedItem {
  name: string;
  grams: number;
  gramsLow: number;
  gramsHigh: number;
  per100g: Nutrients;
  /** 0 to 100. Absent for entries that did not come from a model. */
  confidence?: number;
}

export interface MealEstimate {
  title: string;
  items: EstimatedItem[];
  /** Short caveats from the estimator, shown to the user. */
  notes: string;
  /** True when the numbers are sample data, not a real analysis. */
  demo: boolean;
}

export interface Targets {
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
}

export interface KcalRange {
  low: number;
  high: number;
}
