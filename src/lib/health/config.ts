import type { Env } from "@/lib/shared/env";

export interface HealthConfig {
  clientId: string;
  clientSecret: string;
  /** Where people open the app, without a trailing slash. */
  appUrl: string;
}

const DEFAULT_APP_URL = "http://localhost:3000";

export function appUrlOf(env: Env = process.env): string {
  return (env.APP_URL?.trim() || DEFAULT_APP_URL).replace(/\/+$/, "");
}

/** Null until both Google credentials are set, which leaves the feature off. */
export function healthConfig(env: Env = process.env): HealthConfig | null {
  const clientId = env.GOOGLE_HEALTH_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_HEALTH_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret, appUrl: appUrlOf(env) } : null;
}

/** Must match a redirect URI registered in Google Cloud exactly. */
export const redirectUri = (config: HealthConfig): string => `${config.appUrl}/api/google-health/callback`;
