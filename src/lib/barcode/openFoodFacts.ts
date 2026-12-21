import { sanitizePer100g } from "@/lib/nutrition/math";
import type { Nutrients } from "@/lib/nutrition/types";

export const DEFAULT_BASE_URL = "https://world.openfoodfacts.org";
const FIELDS = "code,product_name,brands,quantity,serving_quantity,nutriments";
const USER_AGENT = "PhotoNutritionTracker/0.1";
const TIMEOUT_MS = 8000;

export interface BarcodeProduct {
  code: string;
  name: string;
  brand: string | null;
  per100g: Nutrients;
  /** Grams in one serving, when the product page states it. */
  servingGrams: number | null;
}

export type BarcodeLookup =
  | { status: "found"; product: BarcodeProduct }
  | { status: "not_found" }
  | { status: "no_nutrition"; name: string | null }
  | { status: "unavailable" };

/** EAN-8, UPC-A, EAN-13 and ITF-14 are all plain digits of these lengths. */
export function normalizeBarcode(raw: string): string | null {
  const digits = raw.replace(/[\s-]/g, "");
  return /^\d{8,14}$/.test(digits) ? digits : null;
}

const asNumber = (value: unknown): number | null => {
  const parsed = typeof value === "string" ? Number(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed) ? parsed : null;
};

const asText = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, 120) : null;

/** Reads the parts of an Open Food Facts product answer that the log needs. */
export function parseProduct(code: string, body: unknown): BarcodeLookup {
  if (typeof body !== "object" || body === null) return { status: "unavailable" };
  const { status, product } = body as { status?: unknown; product?: unknown };
  if (status !== 1 || typeof product !== "object" || product === null) {
    return { status: "not_found" };
  }

  const fields = product as Record<string, unknown>;
  const name = asText(fields.product_name);
  const nutriments = (fields.nutriments ?? {}) as Record<string, unknown>;
  const kcal =
    asNumber(nutriments["energy-kcal_100g"]) ??
    kjToKcal(asNumber(nutriments["energy-kj_100g"]) ?? asNumber(nutriments["energy_100g"]));
  if (kcal === null) return { status: "no_nutrition", name };

  const servingGrams = asNumber(fields.serving_quantity);
  return {
    status: "found",
    product: {
      code,
      name: name ?? `Product ${code}`,
      brand: asText(fields.brands),
      per100g: sanitizePer100g({
        kcal,
        protein: asNumber(nutriments.proteins_100g) ?? 0,
        carbs: asNumber(nutriments.carbohydrates_100g) ?? 0,
        fat: asNumber(nutriments.fat_100g) ?? 0,
      }),
      servingGrams: servingGrams !== null && servingGrams > 0 ? servingGrams : null,
    },
  };
}

function kjToKcal(kj: number | null): number | null {
  return kj === null ? null : kj / 4.184;
}

type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

/** Looks a barcode up in Open Food Facts. The code must already be normalised. */
export async function lookupBarcode(
  code: string,
  baseUrl: string = DEFAULT_BASE_URL,
  fetcher: Fetcher = fetch,
): Promise<BarcodeLookup> {
  const url = `${baseUrl.replace(/\/+$/, "")}/api/v2/product/${code}.json?fields=${FIELDS}`;
  try {
    const response = await fetcher(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404) return { status: "not_found" };
    if (!response.ok) return { status: "unavailable" };
    return parseProduct(code, await response.json());
  } catch {
    return { status: "unavailable" };
  }
}
