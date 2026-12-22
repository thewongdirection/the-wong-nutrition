import { MealStore } from "@/lib/store/mealStore";
import { DEFAULT_SETTINGS, SettingsStore, type Settings } from "@/lib/store/settingsStore";

/**
 * Browser-only accessors. Call them from effects and event handlers, never during
 * server rendering. They throw when the browser blocks storage; callers that write
 * should catch and tell the user.
 */
export const mealStore = (): MealStore => new MealStore(window.localStorage);
export const settingsStore = (): SettingsStore => new SettingsStore(window.localStorage);

/** Settings for reading. Falls back to the defaults when storage is unavailable. */
export function loadSettings(): Settings {
  try {
    return settingsStore().load();
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export const STORAGE_ERROR = "This browser would not save the data. Check that storage is allowed and not full.";
