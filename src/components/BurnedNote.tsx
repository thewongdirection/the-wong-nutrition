import Link from "next/link";
import type { Burned } from "@/lib/health/types";

/** The line under the calories burned dial: what the number means, or how to get one. */
export function BurnedNote({ burned, isToday, onRetry }: { burned: Burned | null; isToday: boolean; onRetry: () => void }) {
  switch (burned?.status) {
    case undefined:
      return "Updating…";
    case "ok":
      return isToday ? "So far, resting included" : "Resting included";
    case "no_data":
      return "No data for this day";
    case "unavailable":
      return (
        <button type="button" className="link" onClick={onRetry}>
          Could not update. Retry
        </button>
      );
    case "reconnect":
    case "no_health_account":
      return <Link href="/settings">Reconnect Google Health</Link>;
    default:
      return <Link href="/settings">Connect Google Health</Link>;
  }
}
