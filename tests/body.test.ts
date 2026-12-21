import { describe, expect, it } from "vitest";
import { readJsonBody } from "@/lib/server/body";

const post = (body: string, headers: Record<string, string> = {}) =>
  new Request("https://example.test/api", { method: "POST", body, headers });

describe("readJsonBody", () => {
  it("parses a body within the limit", async () => {
    expect(await readJsonBody(post('{"a":1}'), 100)).toEqual({ ok: true, value: { a: 1 } });
  });

  it("refuses a body whose declared length is over the limit without reading it", async () => {
    const request = post("{}", { "content-length": "5000" });
    expect(await readJsonBody(request, 100)).toEqual({ ok: false, status: 413 });
    expect(request.bodyUsed).toBe(false);
  });

  it("refuses a body that turns out larger than the limit", async () => {
    expect(await readJsonBody(post(JSON.stringify({ a: "x".repeat(500) })), 100)).toEqual({
      ok: false,
      status: 413,
    });
  });

  it("reports invalid JSON and a missing body", async () => {
    expect(await readJsonBody(post("not json"), 100)).toEqual({ ok: false, status: 400 });
    const empty = new Request("https://example.test/api", { method: "POST" });
    expect(await readJsonBody(empty, 100)).toEqual({ ok: false, status: 400 });
  });
});
