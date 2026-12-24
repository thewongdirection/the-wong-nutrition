import { NextResponse, type NextRequest } from "next/server";
import { healthConfig } from "@/lib/health/config";
import { TOKEN_COOKIE } from "@/lib/health/cookies";
import { fetchBurned, isDayKey } from "@/lib/health/google";
import { unseal } from "@/lib/health/seal";
import type { Burned } from "@/lib/health/types";
import { checkAccess } from "@/lib/server/access";
import { ACCESS_HEADER } from "@/lib/shared/access";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };
const answer = (burned: Burned) => NextResponse.json(burned, { headers: NO_STORE });

/** Calories burned on ?day=YYYY-MM-DD, the person's own calendar day. */
export async function GET(request: NextRequest) {
  const access = checkAccess(request.headers.get(ACCESS_HEADER), { paid: false });
  if (!access.allowed) {
    return NextResponse.json({ error: access.message }, { status: access.status, headers: NO_STORE });
  }
  const day = request.nextUrl.searchParams.get("day");
  if (!isDayKey(day)) {
    return NextResponse.json({ error: "That is not a day." }, { status: 400, headers: NO_STORE });
  }

  const config = healthConfig();
  if (!config) return answer({ status: "not_configured" });
  const sealed = request.cookies.get(TOKEN_COOKIE)?.value;
  if (!sealed) return answer({ status: "not_connected" });
  const refreshToken = unseal(sealed, config.clientSecret);
  if (!refreshToken) return answer({ status: "reconnect" });
  return answer(await fetchBurned(config, refreshToken, day));
}
