export function MacroTile({
  label,
  grams,
  target,
}: {
  label: string;
  grams: number;
  target: number | null;
}) {
  const percent = target ? Math.min(100, (grams / target) * 100) : 0;
  return (
    <div className="macro">
      <span className="macro-label">{label}</span>
      <strong>{Math.round(grams)} g</strong>
      {target ? (
        <>
          <div className="bar" aria-hidden="true">
            <div className="bar-fill" style={{ width: `${percent}%` }} />
          </div>
          <span className="muted small">of {target} g</span>
        </>
      ) : null}
    </div>
  );
}
