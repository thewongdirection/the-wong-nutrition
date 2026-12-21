import { NextResponse } from "next/server";
import { EstimatorError, getEstimator, usesRealModel } from "@/lib/estimator";
import { estimateRequestSchema, MAX_ESTIMATE_BODY_BYTES } from "@/lib/nutrition/schema";
import { checkAccess } from "@/lib/server/access";
import { readJsonBody } from "@/lib/server/body";
import { ACCESS_HEADER } from "@/lib/shared/access";

export const runtime = "nodejs";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };

const fail = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status, headers: NO_STORE });

export async function POST(request: Request) {
  const access = checkAccess(request.headers.get(ACCESS_HEADER), { paid: usesRealModel() });
  if (!access.allowed) return fail(access.message, access.status);

  const body = await readJsonBody(request, MAX_ESTIMATE_BODY_BYTES);
  if (!body.ok) {
    return fail(body.status === 413 ? "The photo is too large." : "The request was not valid JSON.", body.status);
  }
  const parsed = estimateRequestSchema.safeParse(body.value);
  if (!parsed.success) return fail("The photo could not be accepted.", 400);

  try {
    return NextResponse.json(await getEstimator().estimate(parsed.data), { headers: NO_STORE });
  } catch (caught) {
    if (caught instanceof EstimatorError) return fail(caught.message, caught.status);
    console.error("estimate route failed:", caught instanceof Error ? caught.name : "unknown error");
    return fail("Something went wrong while estimating.", 500);
  }
}
