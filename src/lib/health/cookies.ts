import type { HealthConfig } from "./config";

/** Sealed Google refresh token. */
export const TOKEN_COOKIE = "twn.health";
/** One-time value that ties Google's answer to the browser that asked. */
export const STATE_COOKIE = "twn.health.state";

export const STATE_MAX_AGE = 10 * 60;
/** Browsers cap cookies at 400 days. */
export const TOKEN_MAX_AGE = 400 * 24 * 60 * 60;

export const cookieOptions = (config: HealthConfig, maxAge: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: config.appUrl.startsWith("https://"),
  path: "/api/google-health",
  maxAge,
});
