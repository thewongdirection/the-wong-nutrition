"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CalorieRing } from "@/components/CalorieRing";
import { MacroTile } from "@/components/MacroTile";
import { loadSettings, mealStore } from "@/lib/client/stores";
import { dayKeyOf, formatDayKey, formatTime, shiftDayKey } from "@/lib/dates";
import { confirmedShare, dayTotals, mealTotals } from "@/lib/nutrition/math";
import type { Meal, Targets } from "@/lib/nutrition/types";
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

  if (!today || !dayKey) return null;

  const totals = dayTotals(meals);
  // Rounded down, so 100 means every calorie is confirmed.
  const confirmed = Math.floor(confirmedShare(meals) * 100);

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
        <CalorieRing kcal={totals.kcal} target={targets.kcal} />
        <div className="macros">
          <MacroTile label="Protein" grams={totals.protein} target={targets.protein} />
          <MacroTile label="Carbs" grams={totals.carbs} target={targets.carbs} />
          <MacroTile label="Fat" grams={totals.fat} target={targets.fat} />
        </div>
      </section>

      {meals.length > 0 ? (
        <p className="muted small">
          {confirmed === 100
            ? "All of these calories come from entries you confirmed or scanned."
            : `${confirmed}% of these calories come from entries you confirmed or scanned. The rest are photo estimates.`}
        </p>
      ) : null}

      <section className="stack">
        <h2>Meals</h2>
        {meals.length === 0 ? (
          <div className="card empty">
            <p className="muted">Nothing logged for this day.</p>
            <div className="row">
              <Link className="button" href="/log">
                Take a photo
              </Link>
              <Link className="button ghost" href="/scan">
                Scan a barcode
              </Link>
            </div>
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
