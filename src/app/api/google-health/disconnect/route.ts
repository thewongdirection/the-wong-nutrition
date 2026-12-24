import { NextResponse, type NextRequest } from "next/server";
import { healthConfig } from "@/lib/health/config";
import { cookieOptions, TOKEN_COOKIE } from "@/lib/health/cookies";
import { revoke } from "@/lib/health/google";
import { unseal } from "@/lib/health/seal";

export const runtime = "nodejs";

/** Forgets the Google sign-in here and withdraws the app's access at Google. */
export async function POST(request: NextRequest) {
  const response = new NextResponse(null, { status: 204 });
  const config = healthConfig();
  if (!config) return response;
  const sealed = request.cookies.get(TOKEN_COOKIE)?.value;
  const refreshToken = sealed ? unseal(sealed, config.clientSecret) : null;
  if (refreshToken) await revoke(refreshToken);
  response.cookies.set(TOKEN_COOKIE, "", cookieOptions(config, 0));
  return response;
}
