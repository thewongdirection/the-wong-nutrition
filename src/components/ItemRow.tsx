"use client";

import { itemGrams, itemNutrients, PORTION_CHOICES, withExactGrams, withPortion } from "@/lib/nutrition/math";
import type { FoodItem } from "@/lib/nutrition/types";
import { GramsInput } from "./GramsInput";

const PORTION_LABELS: Record<number, string> = {
  0.5: "½",
  0.75: "¾",
  1: "1",
  1.25: "1¼",
  1.5: "1½",
  2: "2",
};

const SOURCE_LABELS = { photo: "Estimate", barcode: "Barcode", manual: "Entered" } as const;

export function ItemRow({
  item,
  onChange,
  onRemove,
}: {
  item: FoodItem;
  onChange: (item: FoodItem) => void;
  onRemove: () => void;
}) {
  const nutrients = itemNutrients(item);

  return (
    <li className="card item">
      <div className="item-head">
        <div>
          <strong>{item.name}</strong>
          <span className="muted small">
            {SOURCE_LABELS[item.source]} · P {Math.round(nutrients.protein)} g · C{" "}
            {Math.round(nutrients.carbs)} g · F {Math.round(nutrients.fat)} g
          </span>
        </div>
        <div className="item-kcal">
          <strong>{Math.round(nutrients.kcal)}</strong>
          <span className="muted small">kcal</span>
        </div>
      </div>

      <div className="chips" role="group" aria-label={`Portion of ${item.name}`}>
        {PORTION_CHOICES.map((choice) => (
          <button
            key={choice}
            type="button"
            className="chip"
            aria-pressed={item.portion === choice}
            onClick={() => onChange(withPortion(item, choice))}
          >
            {PORTION_LABELS[choice]}
          </button>
        ))}
      </div>

      <div className="item-foot">
        <GramsInput
          grams={itemGrams(item)}
          label={`Grams of ${item.name}`}
          onCommit={(grams) => onChange(withExactGrams(item, grams))}
        />
        <button type="button" className="link danger" onClick={onRemove}>
          Remove
        </button>
      </div>
    </li>
  );
}
