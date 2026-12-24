"use client";

import { useEffect, useState } from "react";
import { disconnectHealth } from "@/lib/client/api";
import { useBurned } from "@/lib/client/useBurned";
import { dayKeyOf } from "@/lib/dates";
import type { Burned } from "@/lib/health/types";

const RETURN_MESSAGES: Record<string, string> = {
  denied: "Google Health was not connected, because the permission to read activity was not given.",
  failed: "Google Health could not be connected. Try again.",
};

const STATUS_TEXT: Record<Burned["status"], string> = {
  ok: "Connected. Calories burned are updated automatically.",
  no_data: "Connected, but there is no data for today yet. Check that your watch or phone has synced.",
  not_configured: "Not set up on the server yet. The README lists the steps.",
  not_connected: "Not connected.",
  reconnect: "The connection has expired or was withdrawn. Connect again.",
  no_health_account:
    "That Google account has no Google Health profile. Sign in to the Google Health app with it, or connect another account.",
  unavailable: "Google Health did not answer. Try again in a moment.",
};

const CAN_CONNECT: readonly Burned["status"][] = ["not_connected", "reconnect", "no_health_account"];
const CAN_DISCONNECT: readonly Burned["status"][] = ["ok", "no_data", "reconnect", "no_health_account", "unavailable"];

export function HealthSettings() {
  const [today, setToday] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const { burned, refresh } = useBurned(today);

  useEffect(() => {
    setToday(dayKeyOf(new Date()));
    const result = new URLSearchParams(window.location.search).get("health");
    if (!result) return;
    setMessage(RETURN_MESSAGES[result] ?? null);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const disconnect = async () => {
    setMessage((await disconnectHealth()) ? null : "Google Health could not be disconnected. Try again.");
    refresh();
  };

  return (
    <section className="card form">
      <h2>Google Health</h2>
      <p className="muted small">Reads your calories burned, and nothing is written back.</p>
      {message ? (
        <p className="banner error" role="alert">
          {message}
        </p>
      ) : null}
      <p role="status">{burned ? STATUS_TEXT[burned.status] : "Checking…"}</p>
      <div className="row">
        {burned && CAN_CONNECT.includes(burned.status) ? (
          // A plain link: this leaves the app for Google's sign-in page.
          <a className="button" href="/api/google-health/connect">
            Connect
          </a>
        ) : null}
        {burned && CAN_DISCONNECT.includes(burned.status) ? (
          <button type="button" className="button ghost" onClick={disconnect}>
            Disconnect
          </button>
        ) : null}
      </div>
    </section>
  );
}
