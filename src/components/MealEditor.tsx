"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { newId } from "@/lib/client/newId";
import { mealStore, STORAGE_ERROR } from "@/lib/client/stores";
import { dayKeyOf } from "@/lib/dates";
import { mealKcalRange, mealTotals, openConfidence } from "@/lib/nutrition/math";
import { SLOT_LABELS } from "@/lib/nutrition/slots";
import { MEAL_SLOTS, type FoodItem, type MealSlot } from "@/lib/nutrition/types";
import { AddItemForm } from "./AddItemForm";
import { ItemRow } from "./ItemRow";

export interface MealDraft {
  title: string;
  items: FoodItem[];
  note?: string;
}

/** Review screen shared by photo and barcode logging: adjust, add, remove, save. */
export function MealEditor({
  draft,
  initialSlot,
  onDiscard,
}: {
  draft: MealDraft;
  initialSlot?: MealSlot;
  onDiscard: () => void;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(draft.title);
  const [slot, setSlot] = useState(initialSlot);
  const [items, setItems] = useState(draft.items);
  const [error, setError] = useState<string | null>(null);

  const totals = mealTotals(items);
  const range = mealKcalRange(items);
  const hasRange = Math.round(range.high) > Math.round(range.low);

  const replaceItem = (next: FoodItem) =>
    setItems((current) => current.map((item) => (item.id === next.id ? next : item)));

  const save = () => {
    const now = new Date();
    try {
      mealStore().save({
        id: newId(),
        loggedAt: now.toISOString(),
        dayKey: dayKeyOf(now),
        title: title.trim() || "Meal",
        items,
        slot,
        note: draft.note?.trim() || undefined,
      });
    } catch {
      setError(STORAGE_ERROR);
      return;
    }
    router.push("/");
  };

  return (
    <section className="stack">
      <input
        className="title-input"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        aria-label="Meal name"
        maxLength={80}
      />

      <div className="chips" role="group" aria-label="Which meal">
        {MEAL_SLOTS.map((choice) => (
          <button
            key={choice}
            type="button"
            className="chip"
            aria-pressed={slot === choice}
            onClick={() => setSlot(slot === choice ? undefined : choice)}
          >
            {SLOT_LABELS[choice]}
          </button>
        ))}
      </div>

      <div className="card summary">
        <div>
          <strong className="big">{Math.round(totals.kcal)}</strong>
          <span className="muted"> kcal</span>
          {hasRange ? (
            <div className="muted small">
              Likely {Math.round(range.low)} to {Math.round(range.high)}
            </div>
          ) : null}
        </div>
        <div className="muted small right">
          Protein {Math.round(totals.protein)} g
          <br />
          Carbs {Math.round(totals.carbs)} g
          <br />
          Fat {Math.round(totals.fat)} g
        </div>
      </div>

      {items.some(openConfidence) ? (
        <p className="muted small">
          Confidence is the model's own guess at being right about the food and its weight range, not a
          measured accuracy. Adjusting an item replaces it.
        </p>
      ) : null}

      {items.length === 0 ? <p className="muted">No items yet. Add one below.</p> : null}
      <ul className="stack plain">
        {items.map((item) => (
          <ItemRow
            key={item.id}
            item={item}
            onChange={replaceItem}
            onRemove={() => setItems((current) => current.filter((other) => other.id !== item.id))}
          />
        ))}
      </ul>

      <AddItemForm onAdd={(item) => setItems((current) => [...current, item])} />

      {error ? (
        <p className="banner error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="row sticky-actions">
        <button type="button" className="button" onClick={save} disabled={items.length === 0}>
          Save meal
        </button>
        <button type="button" className="button ghost" onClick={onDiscard}>
          Discard
        </button>
      </div>
    </section>
  );
}
