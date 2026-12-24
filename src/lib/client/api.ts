import { z } from "zod";
import type { BarcodeLookup } from "@/lib/barcode/openFoodFacts";
import { burnedSchema, type Burned } from "@/lib/health/types";
import type { PreparedImage } from "@/lib/image/resize";
import { mealEstimateSchema } from "@/lib/nutrition/schema";
import type { MealEstimate } from "@/lib/nutrition/types";
import { ACCESS_HEADER, normalizeAccessCode } from "@/lib/shared/access";
import { loadSettings } from "./stores";

const nutrients = z.object({ kcal: z.number(), protein: z.number(), carbs: z.number(), fat: z.number() });
const barcodeLookupSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("found"),
    product: z.object({
      code: z.string(),
      name: z.string(),
      brand: z.string().nullable(),
      per100g: nutrients,
      servingGrams: z.number().nullable(),
    }),
  }),
  z.object({ status: z.literal("not_found") }),
  z.object({ status: z.literal("no_nutrition"), name: z.string().nullable() }),
  z.object({ status: z.literal("unavailable") }),
]);

function headers(extra: Record<string, string> = {}): Record<string, string> {
  const code = normalizeAccessCode(loadSettings().accessCode);
  return code ? { ...extra, [ACCESS_HEADER]: code } : extra;
}

/** Parses a response body as JSON, or returns null when it is something else (an error page, say). */
async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function errorFrom(body: unknown, fallback: string): Error {
  const message =
    typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
      ? body.error
      : fallback;
  return new Error(message);
}

export async function estimatePhoto(image: PreparedImage, note: string): Promise<MealEstimate> {
  const fallback = "The photo could not be analysed. Try again.";
  const response = await fetch("/api/estimate", {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      image: image.base64,
      mediaType: image.mediaType,
      note: note.trim() || undefined,
      localTime: new Date().toLocaleString(),
    }),
  });
  const body = await readJson(response);
  const parsed = mealEstimateSchema.safeParse(body);
  if (!response.ok || !parsed.success) throw errorFrom(body, fallback);
  return parsed.data;
}

/** Never throws: a day view without this number is still useful. */
export async function getBurned(dayKey: string): Promise<Burned> {
  try {
    const response = await fetch(`/api/google-health/burned?day=${dayKey}`, { headers: headers() });
    return burnedSchema.safeParse(await readJson(response)).data ?? { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
}

export async function disconnectHealth(): Promise<boolean> {
  try {
    return (await fetch("/api/google-health/disconnect", { method: "POST" })).ok;
  } catch {
    return false;
  }
}

export async function findBarcode(code: string): Promise<BarcodeLookup> {
  const response = await fetch(`/api/barcode/${encodeURIComponent(code)}`, { headers: headers() });
  const body = await readJson(response);
  const parsed = barcodeLookupSchema.safeParse(body);
  if (!parsed.success) throw errorFrom(body, "The barcode could not be looked up. Try again.");
  return parsed.data;
}
