"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BurnedNote } from "@/components/BurnedNote";
import { Dial } from "@/components/Dial";
import { MacroTile } from "@/components/MacroTile";
import { loadSettings, mealStore } from "@/lib/client/stores";
import { useBurned } from "@/lib/client/useBurned";
import { dayKeyOf, formatDayKey, formatTime, shiftDayKey } from "@/lib/dates";
import { dayTotals, mealTotals } from "@/lib/nutrition/math";
import { SLOT_LABELS, slotKcal, withSlot } from "@/lib/nutrition/slots";
import { MEAL_SLOTS, type Meal, type Targets } from "@/lib/nutrition/types";
import { DEFAULT_SETTINGS } from "@/lib/store/settingsStore";

export default function DayPage() {
  const [today, setToday] = useState<string | null>(null);
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [targets, setTargets] = useState<Targets>(DEFAULT_SETTINGS.targets);

  useEffect(() => {
    const now = dayKeyOf(new Date());
    setToday(now);
    setDayKey(now);
    setTargets(loadSettings().targets);

    // An installed app can stay open past midnight; refresh "today" when it comes back.
    const refreshToday = () => {
      if (document.visibilityState === "visible") setToday(dayKeyOf(new Date()));
    };
    document.addEventListener("visibilitychange", refreshToday);
    return () => document.removeEventListener("visibilitychange", refreshToday);
  }, []);

  const reload = useCallback(() => {
    if (!dayKey) return;
    try {
      setMeals(mealStore().forDay(dayKey));
    } catch {
      setMeals([]);
    }
  }, [dayKey]);

  useEffect(reload, [reload]);

  const { burned, refresh } = useBurned(dayKey);

  if (!today || !dayKey) return null;

  const totals = dayTotals(meals);
  const burnedKcal = burned?.status === "ok" ? burned.kcal : null;
  // Both dials share one scale so their fills can be compared at a glance.
  const scale = targets.kcal ?? (burnedKcal === null ? null : Math.max(totals.kcal, burnedKcal));

  const remove = (meal: Meal) => {
    if (!window.confirm(`Delete "${meal.title}"?`)) return;
    try {
      mealStore().remove(meal.id);
    } catch {
      window.alert("This browser would not save the change.");
    }
    reload();
  };

  return (
    <div className="stack">
      <header className="daybar">
        <button type="button" className="icon-button" aria-label="Previous day" onClick={() => setDayKey(shiftDayKey(dayKey, -1))}>
          ‹
        </button>
        <h1>{formatDayKey(dayKey, today)}</h1>
        <button
          type="button"
          className="icon-button"
          aria-label="Next day"
          disabled={dayKey >= today}
          onClick={() => setDayKey(shiftDayKey(dayKey, 1))}
        >
          ›
        </button>
      </header>

      <section className="card hero">
        <div className="dials">
          <Dial label="Calories taken" kcal={totals.kcal} scale={scale} tone="taken">
            {targets.kcal === null ? null : targetNote(totals.kcal, targets.kcal)}
          </Dial>
          <Dial label="Calories burned" kcal={burnedKcal} scale={scale} tone="burned">
            <BurnedNote burned={burned} isToday={dayKey === today} onRetry={refresh} />
          </Dial>
        </div>
        <div className="macros">
          <MacroTile label="Protein" grams={totals.protein} target={targets.protein} />
          <MacroTile label="Carbs" grams={totals.carbs} target={targets.carbs} />
          <MacroTile label="Fat" grams={totals.fat} target={targets.fat} />
        </div>
      </section>

      {dayKey === today ? (
        <section className="stack">
          <h2>Add a meal</h2>
          <div className="slots">
            {MEAL_SLOTS.map((slot) => {
              const kcal = slotKcal(meals, slot);
              return (
                <Link className="slot" key={slot} href={withSlot("/log", slot)}>
                  <strong>{SLOT_LABELS[slot]}</strong>
                  <span className="muted small">{kcal === null ? "Not logged" : `${Math.round(kcal)} kcal`}</span>
                  <span className="slot-action">{kcal === null ? "+ Add" : "+ Add more"}</span>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="stack">
        <h2>Meals</h2>
        {meals.length === 0 ? (
          <div className="card empty">
            <p className="muted">Nothing logged for this day.</p>
          </div>
        ) : (
          <ul className="stack plain">
            {meals.map((meal) => {
              const mealTotal = mealTotals(meal.items);
              return (
                <li className="card meal" key={meal.id}>
                  <div>
                    <strong>{meal.title}</strong>
                    <span className="muted small">
                      {meal.slot ? `${SLOT_LABELS[meal.slot]} · ` : ""}
                      {formatTime(meal.loggedAt)} · {meal.items.map((item) => item.name).join(", ")}
                    </span>
                  </div>
                  <div className="meal-side">
                    <strong>{Math.round(mealTotal.kcal)} kcal</strong>
                    <button type="button" className="link danger" onClick={() => remove(meal)}>
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function targetNote(kcal: number, target: number): string {
  const left = Math.round(target - kcal);
  return left >= 0 ? `${left} left` : `${-left} over`;
}
