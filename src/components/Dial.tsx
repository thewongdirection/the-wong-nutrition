import type { ReactNode } from "react";

const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** A calorie dial. Shows a dash when there is no number, and an empty ring when there is nothing to compare with. */
export function Dial({
  label,
  kcal,
  scale,
  tone,
  children,
}: {
  label: string;
  kcal: number | null;
  /** Calories that fill the whole ring. */
  scale: number | null;
  tone: "taken" | "burned";
  /** Line under the dial: what is left, or how to get the number. */
  children?: ReactNode;
}) {
  const progress = kcal !== null && scale ? Math.min(1, kcal / scale) : 0;
  const shown = kcal === null ? "–" : String(Math.round(kcal));

  return (
    <div className="dial">
      <div className="ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle className="ring-track" cx="60" cy="60" r={RADIUS} />
          {progress > 0 ? (
            <circle
              className={`ring-value ${tone}`}
              cx="60"
              cy="60"
              r={RADIUS}
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
            />
          ) : null}
        </svg>
        <div className="ring-label">
          <strong>{shown}</strong>
          <span>kcal</span>
        </div>
      </div>
      <h2>{label}</h2>
      <div className="dial-note muted small">{children}</div>
    </div>
  );
}
