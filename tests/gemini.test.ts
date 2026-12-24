import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GeminiEstimator } from "@/lib/estimator/gemini";

const KEY = "test-key-not-real";
const REQUEST = { image: "QUJD", mediaType: "image/jpeg", note: "no skin" } as const;
const ESTIMATE = {
  title: "Lunch",
  items: [
    { name: "Rice", grams: 200, gramsLow: 150, gramsHigh: 260, per100g: { kcal: 130, protein: 2.5, carbs: 28, fat: 0.3 }, confidence: 85 },
  ],
  notes: "",
};

const answer = (text: string, status = "completed") => ({
  id: "i",
  status,
  steps: [
    { type: "thought", signature: "s", summary: [] },
    { type: "model_output", content: [{ type: "text", text }] },
  ],
});

const estimatorFor = (body: unknown, status = 200) => {
  const fetcher = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }));
  return { fetcher, estimator: new GeminiEstimator(KEY, { region: "Example City" }, fetcher) };
};

let log: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  log = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("GeminiEstimator", () => {
  it("sends the photo and prompt, asks for no storage, and reads the answer", async () => {
    const { fetcher, estimator } = estimatorFor(answer(JSON.stringify(ESTIMATE)));
    expect(await estimator.estimate(REQUEST)).toEqual({ ...ESTIMATE, demo: false });

    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).not.toContain(KEY);
    expect(new Headers(init.headers).get("x-goog-api-key")).toBe(KEY);
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ model: "gemini-helium", store: false });
    expect(body.system_instruction).toContain("Example City");
    expect(body.input[0]).toEqual({ type: "image", data: "QUJD", mime_type: "image/jpeg" });
    expect(body.input[1].text).toContain("no skin");
    expect(body.response_format.schema.required).toEqual(["title", "items", "notes"]);
  });

  it.each([
    [401, "authentication", 502, "key was rejected"],
    [404, "model_not_found", 502, "NUTRITION_MODEL"],
    [429, "rate_limit_exceeded", 503, "busy"],
    [429, "quota_exceeded", 503, "quota"],
    [503, "service_unavailable", 503, "busy"],
    [400, "safety", 422, "declined"],
    [200, "safety", 422, "declined"],
    [500, "api_error", 502, "returned an error"],
  ])("maps HTTP %i %s to a safe message", async (status, code, expected, text) => {
    const { estimator } = estimatorFor({ error: { code, message: `secret ${KEY}` } }, status);
    const error = await estimator.estimate(REQUEST).catch((caught) => caught);
    expect(error).toMatchObject({ name: "EstimatorError", status: expected });
    expect(error.message).toContain(text);
    expect(error.message + JSON.stringify(log.mock.calls)).not.toContain(KEY);
  });

  it("recognises a rejected key in the shape Google's gateway uses", async () => {
    const details = [{ "@type": "ErrorInfo", reason: "API_KEY_INVALID" }];
    const { estimator } = estimatorFor([{ error: { code: 400, message: "bad key", details } }], 400);
    await expect(estimator.estimate(REQUEST)).rejects.toThrow("key was rejected");
  });

  it.each([
    ["cut off", answer('{"title":"Lu', "incomplete")],
    ["not JSON", answer("Here is your meal")],
    ["the wrong shape", answer('{"title":"Lunch"}')],
    ["empty", {}],
  ])("rejects an answer that is %s", async (_name, body) => {
    await expect(estimatorFor(body).estimator.estimate(REQUEST)).rejects.toMatchObject({ status: 502 });
  });

  it("reports timeouts and connection failures", async () => {
    const failing = (error: Error) => new GeminiEstimator(KEY, {}, async () => Promise.reject(error));
    await expect(failing(new DOMException("slow", "TimeoutError")).estimate(REQUEST)).rejects.toMatchObject({ status: 504 });
    await expect(failing(new TypeError("offline")).estimate(REQUEST)).rejects.toMatchObject({ status: 503 });
  });
});
