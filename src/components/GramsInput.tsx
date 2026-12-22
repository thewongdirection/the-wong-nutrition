"use client";

import { useEffect, useState } from "react";

/** Number field that lets the user type freely and commits a valid weight on blur or Enter. */
export function GramsInput({
  grams,
  label,
  onCommit,
}: {
  grams: number;
  label: string;
  onCommit: (grams: number) => void;
}) {
  const shown = String(Math.round(grams));
  const [text, setText] = useState(shown);

  // Follow changes made elsewhere, such as a portion chip.
  useEffect(() => setText(shown), [shown]);

  const commit = () => {
    const value = Number(text);
    if (text.trim() === "" || !Number.isFinite(value) || value < 0) {
      setText(shown);
      return;
    }
    if (value !== Math.round(grams)) onCommit(value);
  };

  return (
    <label className="inline-field">
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step="any"
        value={text}
        aria-label={label}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
      <span className="muted">g</span>
    </label>
  );
}
