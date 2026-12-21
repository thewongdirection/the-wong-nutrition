import { createHash, timingSafeEqual } from "node:crypto";
import { normalizeAccessCode } from "@/lib/shared/access";
import type { Env } from "@/lib/shared/env";

export type AccessDecision =
  | { allowed: true }
  | { allowed: false; status: 401 | 503; message: string };

const digest = (value: string): Buffer => createHash("sha256").update(value).digest();

/**
 * Decides whether a request may use the server's paid or rate-limited services.
 * When an access code is configured it must match. When paid model calls are on
 * in production, a code must be configured, so the site is never open by accident.
 */
export function checkAccess(
  providedCode: string | null,
  options: { paid: boolean },
  env: Env = process.env,
): AccessDecision {
  const expected = normalizeAccessCode(env.APP_ACCESS_CODE);
  if (!expected) {
    if (options.paid && env.NODE_ENV === "production") {
      return {
        allowed: false,
        status: 503,
        message: "The server needs an access code before it can analyse photos.",
      };
    }
    return { allowed: true };
  }
  const matches = timingSafeEqual(digest(normalizeAccessCode(providedCode)), digest(expected));
  return matches
    ? { allowed: true }
    : { allowed: false, status: 401, message: "Enter the access code in Settings." };
}
