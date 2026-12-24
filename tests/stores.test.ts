import { describe, expect, it } from "vitest";
import type { Meal } from "@/lib/nutrition/types";
import type { KeyValueStore } from "@/lib/store/keyValue";
import { MealStore } from "@/lib/store/mealStore";
import { DEFAULT_SETTINGS, SettingsStore } from "@/lib/store/settingsStore";

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const meal = (id: string, dayKey: string, loggedAt: string): Meal => ({
  id,
  loggedAt,
  dayKey,
  title: `Meal ${id}`,
  items: [
    {
      id: `${id}-1`,
      name: "Rice",
      baseGrams: 200,
      baseGramsLow: 150,
      baseGramsHigh: 250,
      portion: 1,
      per100g: { kcal: 130, protein: 2.5, carbs: 28, fat: 0.3 },
      source: "photo",
      corrected: false,
    },
  ],
});

describe("MealStore", () => {
  it("saves, lists oldest first and filters by day", () => {
    const store = new MealStore(memoryStore());
    store.save(meal("b", "2026-12-21", "2026-12-21T12:00:00.000Z"));
    store.save(meal("a", "2026-12-21", "2026-12-21T08:00:00.000Z"));
    store.save(meal("c", "2026-12-22", "2026-12-22T08:00:00.000Z"));
    expect(store.list().map((m) => m.id)).toEqual(["a", "b", "c"]);
    expect(store.forDay("2026-12-21").map((m) => m.id)).toEqual(["a", "b"]);
  });

  it("replaces a meal saved again with the same id", () => {
    const store = new MealStore(memoryStore());
    store.save(meal("a", "2026-12-21", "2026-12-21T08:00:00.000Z"));
    store.save({ ...meal("a", "2026-12-21", "2026-12-21T08:00:00.000Z"), title: "Edited" });
    expect(store.list()).toHaveLength(1);
    expect(store.list()[0]?.title).toBe("Edited");
  });

  it("keeps the meal type, and drops an unknown one without losing the meal", () => {
    const data = memoryStore();
    const store = new MealStore(data);
    store.save({ ...meal("a", "2026-12-21", "2026-12-21T08:00:00.000Z"), slot: "breakfast" });
    expect(store.list()[0]?.slot).toBe("breakfast");
    const [key, raw] = [...data.data][0]!;
    data.setItem(key, raw.replace("breakfast", "brunch"));
    expect(store.list()).toHaveLength(1);
    expect(store.list()[0]?.slot).toBeUndefined();
  });

  it("removes one meal and clears all", () => {
    const store = new MealStore(memoryStore());
    store.save(meal("a", "2026-12-21", "2026-12-21T08:00:00.000Z"));
    store.save(meal("b", "2026-12-21", "2026-12-21T09:00:00.000Z"));
    store.remove("a");
    expect(store.list().map((m) => m.id)).toEqual(["b"]);
    store.clear();
    expect(store.list()).toEqual([]);
  });

  it("survives corrupt storage and skips invalid entries", () => {
    expect(new MealStore(memoryStore({ "twn.meals.v1": "{not json" })).list()).toEqual([]);
    expect(new MealStore(memoryStore({ "twn.meals.v1": '{"a":1}' })).list()).toEqual([]);
    const mixed = JSON.stringify([meal("ok", "2026-12-21", "2026-12-21T08:00:00.000Z"), { id: "bad" }]);
    expect(new MealStore(memoryStore({ "twn.meals.v1": mixed })).list().map((m) => m.id)).toEqual(["ok"]);
  });

  it("keeps entries it cannot read when it writes", () => {
    const unreadable = { id: "future", shape: "from a newer version" };
    const backing = memoryStore({ "twn.meals.v1": JSON.stringify([unreadable]) });
    const store = new MealStore(backing);
    store.save(meal("a", "2026-12-21", "2026-12-21T08:00:00.000Z"));
    store.remove("a");
    expect(JSON.parse(backing.data.get("twn.meals.v1") ?? "[]")).toEqual([unreadable]);
  });

  it("rejects a meal whose timestamp is not a date", () => {
    const bad = JSON.stringify([{ ...meal("a", "2026-12-21", "yesterday") }]);
    expect(new MealStore(memoryStore({ "twn.meals.v1": bad })).list()).toEqual([]);
  });
});

describe("SettingsStore", () => {
  it("defaults to dark mode with no targets", () => {
    const settings = new SettingsStore(memoryStore()).load();
    expect(settings).toEqual(DEFAULT_SETTINGS);
    expect(settings.theme).toBe("dark");
  });

  it("round-trips saved settings and falls back when storage is invalid", () => {
    const backing = memoryStore();
    const store = new SettingsStore(backing);
    const saved = { ...DEFAULT_SETTINGS, theme: "light" as const, targets: { kcal: 2000, protein: null, carbs: null, fat: null } };
    store.save(saved);
    expect(store.load()).toEqual(saved);
    backing.setItem("twn.settings.v1", JSON.stringify({ theme: "neon" }));
    expect(store.load()).toEqual(DEFAULT_SETTINGS);
  });

  it("does not hand out the shared default object", () => {
    const first = new SettingsStore(memoryStore()).load();
    first.targets.kcal = 1;
    expect(DEFAULT_SETTINGS.targets.kcal).toBeNull();
  });
});
