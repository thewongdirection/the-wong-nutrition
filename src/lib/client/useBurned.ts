import { useCallback, useEffect, useState } from "react";
import type { Burned } from "@/lib/health/types";
import { getBurned } from "./api";

/** Watches sync to Google every so often, so there is little to gain from asking more. */
const REFRESH_MS = 15 * 60 * 1000;

/** Calories burned on a day, kept fresh while the app is open. Null while the first answer is on its way. */
export function useBurned(dayKey: string | null): { burned: Burned | null; refresh: () => void } {
  const [answer, setAnswer] = useState<{ dayKey: string; burned: Burned } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const refresh = useCallback(() => setAttempt((count) => count + 1), []);

  useEffect(() => {
    const whenVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", whenVisible);
    const timer = setInterval(whenVisible, REFRESH_MS);
    return () => {
      document.removeEventListener("visibilitychange", whenVisible);
      clearInterval(timer);
    };
  }, [refresh]);

  useEffect(() => {
    if (!dayKey) return;
    let current = true;
    void getBurned(dayKey).then((burned) => {
      if (!current) return;
      // A failed refresh keeps the number already on screen for the same day.
      setAnswer((previous) =>
        burned.status === "unavailable" && previous?.dayKey === dayKey && previous.burned.status === "ok"
          ? previous
          : { dayKey, burned },
      );
    });
    return () => {
      current = false;
    };
  }, [dayKey, attempt]);

  return { burned: answer?.dayKey === dayKey ? answer.burned : null, refresh };
}
