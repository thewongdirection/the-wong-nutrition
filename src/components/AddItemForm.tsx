"use client";

import { useState, type FormEvent } from "react";
import { newId } from "@/lib/client/newId";
import { toFoodItem } from "@/lib/nutrition/math";
import type { FoodItem } from "@/lib/nutrition/types";

const NUMBER_FIELDS = [
  { key: "grams", label: "Grams" },
  { key: "kcal", label: "kcal / 100 g" },
  { key: "protein", label: "Protein / 100 g" },
  { key: "carbs", label: "Carbs / 100 g" },
  { key: "fat", label: "Fat / 100 g" },
] as const;

type FieldKey = (typeof NUMBER_FIELDS)[number]["key"];
const EMPTY: Record<FieldKey, string> = { grams: "", kcal: "", protein: "", carbs: "", fat: "" };

/** Adds something the photo missed, such as a drink or a sauce. */
export function AddItemForm({ onAdd }: { onAdd: (item: FoodItem) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [values, setValues] = useState(EMPTY);

  if (!open) {
    return (
      <button type="button" className="button ghost" onClick={() => setOpen(true)}>
        Add an item
      </button>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const valueOf = (key: FieldKey) => Number(values[key]) || 0;
    onAdd(
      toFoodItem(
        {
          name,
          grams: valueOf("grams"),
          gramsLow: valueOf("grams"),
          gramsHigh: valueOf("grams"),
          per100g: {
            kcal: valueOf("kcal"),
            protein: valueOf("protein"),
            carbs: valueOf("carbs"),
            fat: valueOf("fat"),
          },
        },
        "manual",
        newId(),
      ),
    );
    setName("");
    setValues(EMPTY);
    setOpen(false);
  };

  return (
    <form className="card form" onSubmit={submit}>
      <label className="field">
        <span>Name</span>
        <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} />
      </label>
      <div className="grid-2">
        {NUMBER_FIELDS.map((field) => (
          <label className="field" key={field.key}>
            <span>{field.label}</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              required={field.key === "grams" || field.key === "kcal"}
              value={values[field.key]}
              onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
            />
          </label>
        ))}
      </div>
      <div className="row">
        <button type="submit" className="button">
          Add
        </button>
        <button type="button" className="button ghost" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
