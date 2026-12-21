const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Calories eaten, drawn against the target when one is set. */
export function CalorieRing({ kcal, target }: { kcal: number; target: number | null }) {
  const progress = target ? Math.min(1, kcal / target) : 0;
  const remaining = target ? Math.round(target - kcal) : null;

  return (
    <div className="ring">
      <svg viewBox="0 0 120 120" role="img" aria-label={`${Math.round(kcal)} kilocalories eaten`}>
        <circle className="ring-track" cx="60" cy="60" r={RADIUS} />
        <circle
          className="ring-value"
          cx="60"
          cy="60"
          r={RADIUS}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
        />
      </svg>
      <div className="ring-label">
        <strong>{Math.round(kcal)}</strong>
        <span>
          {remaining === null
            ? "kcal"
            : remaining >= 0
              ? `${remaining} kcal left`
              : `${-remaining} kcal over`}
        </span>
      </div>
    </div>
  );
}
