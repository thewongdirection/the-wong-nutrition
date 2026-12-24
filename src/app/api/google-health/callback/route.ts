import { NextResponse, type NextRequest } from "next/server";
import { appUrlOf, healthConfig } from "@/lib/health/config";
import { cookieOptions, STATE_COOKIE, TOKEN_COOKIE, TOKEN_MAX_AGE } from "@/lib/health/cookies";
import { exchangeCode } from "@/lib/health/google";
import { seal } from "@/lib/health/seal";

export const runtime = "nodejs";

/** Google sends the person back here after they approve or refuse. */
export async function GET(request: NextRequest) {
  const config = healthConfig();
  const finish = (result: string) => {
    const response = NextResponse.redirect(`${appUrlOf()}/settings?health=${result}`);
    response.headers.set("Cache-Control", "no-store");
    if (config) response.cookies.set(STATE_COOKIE, "", cookieOptions(config, 0));
    return response;
  };
  if (!config) return finish("not_configured");

  const params = request.nextUrl.searchParams;
  const expected = request.cookies.get(STATE_COOKIE)?.value;
  if (!expected || params.get("state") !== expected) return finish("failed");
  const code = params.get("code");
  if (!code) return finish(params.get("error") === "access_denied" ? "denied" : "failed");

  const result = await exchangeCode(config, code);
  if (!result.ok) return finish(result.reason);
  const response = finish("connected");
  response.cookies.set(
    TOKEN_COOKIE,
    seal(result.refreshToken, config.clientSecret),
    cookieOptions(config, TOKEN_MAX_AGE),
  );
  return response;
}
