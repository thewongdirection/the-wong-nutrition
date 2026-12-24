import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { appUrlOf, healthConfig } from "@/lib/health/config";
import { cookieOptions, STATE_COOKIE, STATE_MAX_AGE } from "@/lib/health/cookies";
import { authUrl } from "@/lib/health/google";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Sends the person to Google to approve reading their calories. */
export async function GET() {
  const config = healthConfig();
  if (!config) return NextResponse.redirect(`${appUrlOf()}/settings?health=not_configured`);
  const state = randomBytes(32).toString("base64url");
  const response = NextResponse.redirect(authUrl(config, state));
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(STATE_COOKIE, state, cookieOptions(config, STATE_MAX_AGE));
  return response;
}
