import { describe, expect, it, vi } from "vitest";
import { lookupBarcode, normalizeBarcode, parseProduct } from "@/lib/barcode/openFoodFacts";

const found = {
  code: "3017620422003",
  status: 1,
  product: {
    product_name: "Hazelnut spread",
    brands: "Example Brand",
    serving_quantity: "15",
    nutriments: {
      "energy-kcal_100g": 539,
      proteins_100g: 6.3,
      carbohydrates_100g: 57.5,
      fat_100g: 30.9,
    },
  },
};

describe("normalizeBarcode", () => {
  it("accepts 8 to 14 digits and strips spaces and dashes", () => {
    expect(normalizeBarcode("3017 6204-22003")).toBe("3017620422003");
    expect(normalizeBarcode("12345678")).toBe("12345678");
  });

  it("rejects anything that is not a barcode number", () => {
    for (const bad of ["", "1234567", "123456789012345", "12345abc", "../../etc", "123?x=1"]) {
      expect(normalizeBarcode(bad)).toBeNull();
    }
  });
});

describe("parseProduct", () => {
  it("reads name, brand, nutrients and serving size", () => {
    expect(parseProduct("3017620422003", found)).toEqual({
      status: "found",
      product: {
        code: "3017620422003",
        name: "Hazelnut spread",
        brand: "Example Brand",
        per100g: { kcal: 539, protein: 6.3, carbs: 57.5, fat: 30.9 },
        servingGrams: 15,
      },
    });
  });

  it("converts kilojoules when kcal is missing", () => {
    const body = { status: 1, product: { nutriments: { "energy-kj_100g": 418.4 } } };
    const result = parseProduct("12345678", body);
    expect(result.status).toBe("found");
    if (result.status === "found") {
      expect(result.product.per100g.kcal).toBeCloseTo(100);
      expect(result.product.name).toBe("Product 12345678");
      expect(result.product.servingGrams).toBeNull();
    }
  });

  it("reports products that have no energy value", () => {
    const body = { status: 1, product: { product_name: "Mystery", nutriments: {} } };
    expect(parseProduct("12345678", body)).toEqual({ status: "no_nutrition", name: "Mystery" });
  });

  it("reports unknown barcodes and malformed answers", () => {
    expect(parseProduct("12345678", { status: 0 })).toEqual({ status: "not_found" });
    expect(parseProduct("12345678", "oops")).toEqual({ status: "unavailable" });
    expect(parseProduct("12345678", null)).toEqual({ status: "unavailable" });
  });

  it("clamps implausible database values", () => {
    const body = { status: 1, product: { nutriments: { "energy-kcal_100g": 99999, fat_100g: -3 } } };
    const result = parseProduct("12345678", body);
    expect(result.status === "found" && result.product.per100g).toMatchObject({ kcal: 900, fat: 0 });
  });
});

describe("lookupBarcode", () => {
  const respond = (status: number, body: unknown) =>
    vi.fn(async () => new Response(JSON.stringify(body), { status }));

  it("requests only the product endpoint for the given code", async () => {
    const fetcher = respond(200, found);
    const result = await lookupBarcode("3017620422003", "https://example.test/", fetcher);
    expect(result.status).toBe("found");
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/^https:\/\/example\.test\/api\/v2\/product\/3017620422003\.json\?fields=/);
    expect((init.headers as Record<string, string>)["User-Agent"]).not.toContain("@");
  });

  it("maps 404 to not_found and other failures to unavailable", async () => {
    expect(await lookupBarcode("12345678", "https://example.test", respond(404, {}))).toEqual({
      status: "not_found",
    });
    expect(await lookupBarcode("12345678", "https://example.test", respond(500, {}))).toEqual({
      status: "unavailable",
    });
    const failing = vi.fn(async () => {
      throw new Error("network down");
    });
    expect(await lookupBarcode("12345678", "https://example.test", failing)).toEqual({
      status: "unavailable",
    });
  });
});
