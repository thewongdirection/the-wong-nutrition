import { NextResponse } from "next/server";
import { DEFAULT_BASE_URL, lookupBarcode, normalizeBarcode } from "@/lib/barcode/openFoodFacts";
import { checkAccess } from "@/lib/server/access";
import { ACCESS_HEADER } from "@/lib/shared/access";

export const runtime = "nodejs";

const HTTP_STATUS = { found: 200, not_found: 404, no_nutrition: 404, unavailable: 502 } as const;
const NO_STORE = { "Cache-Control": "no-store" };
/** Product data changes rarely, so the browser may reuse an answer for an hour. */
const CACHE_HOUR = { "Cache-Control": "private, max-age=3600" };

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  const access = checkAccess(request.headers.get(ACCESS_HEADER), { paid: false });
  if (!access.allowed) {
    return NextResponse.json({ error: access.message }, { status: access.status, headers: NO_STORE });
  }

  const code = normalizeBarcode((await context.params).code);
  if (!code) {
    return NextResponse.json({ error: "That is not a barcode number." }, { status: 400, headers: NO_STORE });
  }

  const baseUrl = process.env.OPEN_FOOD_FACTS_BASE_URL?.trim() || DEFAULT_BASE_URL;
  const result = await lookupBarcode(code, baseUrl);
  return NextResponse.json(result, {
    status: HTTP_STATUS[result.status],
    headers: result.status === "found" ? CACHE_HOUR : NO_STORE,
  });
}
