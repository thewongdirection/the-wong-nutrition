import { z } from "zod";
import { redirectUri, type HealthConfig } from "./config";
import type { Burned } from "./types";

export const SCOPE = "https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly";
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
/** Total calories: activity plus what the body burns at rest, so it compares with calories eaten. */
const ROLLUP_URL = "https://health.googleapis.com/v4/users/me/dataTypes/total-calories/dataPoints:dailyRollUp";
const TIMEOUT_MS = 10_000;

export function authUrl(config: HealthConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri(config),
    response_type: "code",
    scope: SCOPE,
    state,
    // Both are needed to be given a refresh token again when reconnecting.
    access_type: "offline",
    prompt: "consent",
  });
  return `${AUTH_URL}?${params}`;
}

async function post(url: string, init: RequestInit): Promise<{ ok: boolean; status: number; body: unknown }> {
  const response = await fetch(url, { ...init, method: "POST", signal: AbortSignal.timeout(TIMEOUT_MS) });
  return { ok: response.ok, status: response.status, body: await response.json().catch(() => null) };
}

const form = (fields: Record<string, string>): RequestInit => ({ body: new URLSearchParams(fields) });

export type ExchangeResult = { ok: true; refreshToken: string } | { ok: false; reason: "denied" | "failed" };

/** Swaps the one-time code for a refresh token, checking that the calories permission was really given. */
export async function exchangeCode(config: HealthConfig, code: string): Promise<ExchangeResult> {
  try {
    const { ok, status, body } = await post(
      TOKEN_URL,
      form({
        grant_type: "authorization_code",
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: redirectUri(config),
      }),
    );
    const tokens = z.object({ refresh_token: z.string().min(1), scope: z.string() }).safeParse(body);
    if (!ok || !tokens.success) {
      console.error("google health sign-in failed:", status, oauthErrorOf(body));
      return { ok: false, reason: "failed" };
    }
    // Google lets people untick a permission and still finish signing in.
    if (!tokens.data.scope.split(" ").includes(SCOPE)) return { ok: false, reason: "denied" };
    return { ok: true, refreshToken: tokens.data.refresh_token };
  } catch (error) {
    console.error("google health sign-in failed:", nameOf(error));
    return { ok: false, reason: "failed" };
  }
}

/** Calories burned on one local calendar day. For today that is up to now. */
export async function fetchBurned(config: HealthConfig, refreshToken: string, dayKey: string): Promise<Burned> {
  try {
    const token = await post(
      TOKEN_URL,
      form({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: config.clientId,
        client_secret: config.clientSecret,
      }),
    );
    const access = z.object({ access_token: z.string().min(1) }).safeParse(token.body);
    if (!token.ok || !access.success) {
      const code = oauthErrorOf(token.body);
      console.error("google health refresh failed:", token.status, code);
      return { status: code === "invalid_grant" ? "reconnect" : "unavailable" };
    }

    const { ok, status, body } = await post(ROLLUP_URL, {
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${access.data.access_token}` },
      body: JSON.stringify({
        range: { start: { date: civilDate(dayKey, 0) }, end: { date: civilDate(dayKey, 1) } },
        windowSizeDays: 1,
      }),
    });
    if (!ok) {
      const reason = apiReasonOf(body);
      console.error("google health read failed:", status, reason);
      if (reason === "ACCOUNT_NOT_LINKED") return { status: "no_health_account" };
      return { status: status === 401 || reason === "MISSING_OAUTH_SCOPE" ? "reconnect" : "unavailable" };
    }
    return readRollup(body);
  } catch (error) {
    console.error("google health read failed:", nameOf(error));
    return { status: "unavailable" };
  }
}

/** Withdraws the app's access at Google. Best effort: the caller forgets the token either way. */
export async function revoke(refreshToken: string): Promise<void> {
  try {
    await post(REVOKE_URL, form({ token: refreshToken }));
  } catch (error) {
    console.error("google health revoke failed:", nameOf(error));
  }
}

const rollupSchema = z.object({
  rollupDataPoints: z
    .array(z.object({ totalCalories: z.object({ kcalSum: z.number().optional() }).optional() }))
    .default([]),
});

function readRollup(body: unknown): Burned {
  const parsed = rollupSchema.safeParse(body);
  if (!parsed.success) return { status: "unavailable" };
  const kcal = parsed.data.rollupDataPoints[0]?.totalCalories?.kcalSum;
  return kcal === undefined || !Number.isFinite(kcal) || kcal < 0 ? { status: "no_data" } : { status: "ok", kcal };
}

/** The API takes plain calendar dates, so the person's own day is used and no time zone is involved. */
function civilDate(dayKey: string, addDays: number) {
  const date = new Date(`${dayKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + addDays);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/** True for a real calendar day written as YYYY-MM-DD. */
export function isDayKey(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const nameOf = (error: unknown): string => (error instanceof Error ? error.name : "unknown error");

function oauthErrorOf(body: unknown): string {
  const parsed = z.object({ error: z.string() }).safeParse(body);
  return parsed.success ? parsed.data.error : "no code";
}

function apiReasonOf(body: unknown): string {
  const parsed = z
    .object({
      error: z.object({
        status: z.string().optional(),
        details: z.array(z.object({ reason: z.string().optional() })).optional(),
      }),
    })
    .safeParse(body);
  if (!parsed.success) return "no code";
  const { status, details } = parsed.data.error;
  return details?.find((detail) => detail.reason)?.reason ?? status ?? "no code";
}
