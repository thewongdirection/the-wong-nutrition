import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as barcodeGet } from "@/app/api/barcode/[code]/route";
import { POST as estimatePost } from "@/app/api/estimate/route";

const estimateRequest = (body: string, headers: Record<string, string> = {}) =>
  new Request("https://example.test/api/estimate", { method: "POST", body, headers });

const barcodeRequest = (code: string, headers: Record<string, string> = {}) =>
  barcodeGet(new Request(`https://example.test/api/barcode/${code}`, { headers }), {
    params: Promise.resolve({ code }),
  });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/estimate", () => {
  it("returns the sample estimate when no model key is set", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("APP_ACCESS_CODE", "");
    const response = await estimatePost(estimateRequest('{"image":"QUJD","mediaType":"image/jpeg"}'));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ demo: true });
  });

  it("rejects bad JSON and bad input with 400", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("APP_ACCESS_CODE", "");
    expect((await estimatePost(estimateRequest("nope"))).status).toBe(400);
    expect((await estimatePost(estimateRequest('{"image":"!","mediaType":"image/jpeg"}'))).status).toBe(400);
  });

  it("checks the access code before reading the body", async () => {
    vi.stubEnv("APP_ACCESS_CODE", "right-code");
    const denied = estimateRequest("{}", { "x-access-code": "wrong" });
    expect((await estimatePost(denied)).status).toBe(401);
    expect(denied.bodyUsed).toBe(false);
  });

  it.each(["GEMINI_API_KEY", "ANTHROPIC_API_KEY"])("refuses a paid %s call in production without an access code", async (key) => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv(key, "test-key-not-real");
    vi.stubEnv("APP_ACCESS_CODE", "");
    expect((await estimatePost(estimateRequest("{}"))).status).toBe(503);
  });
});

describe("GET /api/barcode/[code]", () => {
  it("rejects values that are not barcode numbers without calling out", async () => {
    vi.stubEnv("APP_ACCESS_CODE", "");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect((await barcodeRequest("abc")).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("requires the access code when one is configured", async () => {
    vi.stubEnv("APP_ACCESS_CODE", "right-code");
    expect((await barcodeRequest("12345678")).status).toBe(401);
  });

  it("maps lookup results to status codes", async () => {
    vi.stubEnv("APP_ACCESS_CODE", "");
    vi.stubEnv("OPEN_FOOD_FACTS_BASE_URL", "https://off.example.test");
    const product = { status: 1, product: { nutriments: { "energy-kcal_100g": 100 } } };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(product))));
    const found = await barcodeRequest("12345678");
    expect(found.status).toBe(200);
    expect(found.headers.get("cache-control")).toContain("max-age=3600");

    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
    expect((await barcodeRequest("12345678")).status).toBe(404);

    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    expect((await barcodeRequest("12345678")).status).toBe(502);
  });
});
