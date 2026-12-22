const pad = (value: number): string => String(value).padStart(2, "0");

/** Local calendar day as YYYY-MM-DD. */
export function dayKeyOf(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Moves a day key by whole days, staying on local calendar days. */
export function shiftDayKey(dayKey: string, days: number): string {
  const [year = 1970, month = 1, day = 1] = dayKey.split("-").map(Number);
  return dayKeyOf(new Date(year, month - 1, day + days));
}

export function formatDayKey(dayKey: string, today: string): string {
  if (dayKey === today) return "Today";
  if (dayKey === shiftDayKey(today, -1)) return "Yesterday";
  const [year = 1970, month = 1, day = 1] = dayKey.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}
