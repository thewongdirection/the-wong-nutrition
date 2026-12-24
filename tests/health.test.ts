import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as burnedGet } from "@/app/api/google-health/burned/route";
import { GET as callbackGet } from "@/app/api/google-health/callback/route";
import { GET as connectGet } from "@/app/api/google-health/connect/route";
import { POST as disconnectPost } from "@/app/api/google-health/disconnect/route";
import { STATE_COOKIE, TOKEN_COOKIE } from "@/lib/health/cookies";
import { isDayKey, SCOPE } from "@/lib/health/google";
import { seal, unseal } from "@/lib/health/seal";

const SECRET = "test-secret-not-real";
const BASE = "http://localhost:3000/api/google-health";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const request = (path: string, cookies: Record<string, string> = {}, init: { method?: string } = {}) =>
  new NextRequest(`${BASE}/${path}`, {
    ...init,
    headers: { cookie: Object.entries(cookies).map(([name, value]) => `${name}=${value}`).join("; ") },
  });
const connected = () => ({ [TOKEN_COOKIE]: seal("refresh-1", SECRET) });
const stubFetch = (...responses: Response[]) => {
  const fetcher = vi.fn(async (_url: string, _init: RequestInit) => responses.shift() ?? json({}, 500));
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
};
const burnedOn = async (day: string, cookies = connected()) =>
  (await burnedGet(request(`burned?day=${day}`, cookies))).json();

let log: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.stubEnv("GOOGLE_HEALTH_CLIENT_ID", "client");
  vi.stubEnv("GOOGLE_HEALTH_CLIENT_SECRET", SECRET);
  vi.stubEnv("APP_URL", "");
  vi.stubEnv("APP_ACCESS_CODE", "");
  log = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("seal", () => {
  it("round-trips, and rejects changed values and other secrets", () => {
    const sealed = seal("refresh-1", SECRET);
    expect(sealed).not.toContain("refresh");
    expect(unseal(sealed, SECRET)).toBe("refresh-1");
    expect(unseal(sealed, "other")).toBeNull();
    expect(unseal((sealed[0] === "A" ? "B" : "A") + sealed.slice(1), SECRET)).toBeNull();
    expect(unseal("", SECRET)).toBeNull();
  });
});

describe("connecting", () => {
  it("asks Google for read-only activity and remembers the state", async () => {
    const response = await connectGet();
    const url = new URL(response.headers.get("location")!);
    expect(url.origin).toBe("https://accounts.google.com");
    expect(url.searchParams.get("scope")).toBe(SCOPE);
    expect(url.searchParams.get("redirect_uri")).toBe(`${BASE}/callback`);
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(response.cookies.get(STATE_COOKIE)).toMatchObject({
      value: url.searchParams.get("state"),
      httpOnly: true,
      sameSite: "lax",
    });
  });

  it("stores the refresh token sealed after a good answer", async () => {
    const fetcher = stubFetch(json({ access_token: "a", refresh_token: "refresh-1", scope: `openid ${SCOPE}` }));
    const response = await callbackGet(request("callback?state=s&code=c", { [STATE_COOKIE]: "s" }));
    expect(response.headers.get("location")).toBe("http://localhost:3000/settings?health=connected");
    expect(unseal(response.cookies.get(TOKEN_COOKIE)!.value, SECRET)).toBe("refresh-1");
    expect(String(fetcher.mock.calls[0]![1].body)).toContain("grant_type=authorization_code");
  });

  it.each([
    ["a missing state cookie", "callback?state=s&code=c", {}],
    ["a different state", "callback?state=other&code=c", { [STATE_COOKIE]: "s" }],
  ])("refuses %s without calling Google", async (_name, path, cookies) => {
    const fetcher = stubFetch();
    const response = await callbackGet(request(path, cookies as Record<string, string>));
    expect(response.headers.get("location")).toContain("health=failed");
    expect(response.cookies.get(TOKEN_COOKIE)).toBeUndefined();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("reports a refusal, and a permission that was unticked", async () => {
    const refused = await callbackGet(request("callback?state=s&error=access_denied", { [STATE_COOKIE]: "s" }));
    expect(refused.headers.get("location")).toContain("health=denied");
    stubFetch(json({ access_token: "a", refresh_token: "r", scope: "openid" }));
    const unticked = await callbackGet(request("callback?state=s&code=c", { [STATE_COOKIE]: "s" }));
    expect(unticked.headers.get("location")).toContain("health=denied");
    expect(unticked.cookies.get(TOKEN_COOKIE)).toBeUndefined();
  });
});

describe("calories burned", () => {
  it("reads one calendar day, across a year end", async () => {
    const fetcher = stubFetch(json({ access_token: "a" }), json({ rollupDataPoints: [{ totalCalories: { kcalSum: 2150.5 } }] }));
    expect(await burnedOn("2026-12-31")).toEqual({ status: "ok", kcal: 2150.5 });
    expect(JSON.parse(String(fetcher.mock.calls[1]![1].body)).range).toEqual({
      start: { date: { year: 2026, month: 12, day: 31 } },
      end: { date: { year: 2027, month: 1, day: 1 } },
    });
  });

  it("does not turn missing data into zero", async () => {
    stubFetch(json({ access_token: "a" }), json({}));
    expect(await burnedOn("2026-12-24")).toEqual({ status: "no_data" });
  });

  it.each([
    ["reconnect", [json({ error: "invalid_grant" }, 400)]],
    ["unavailable", [json({ error: "invalid_client" }, 401)]],
    ["reconnect", [json({ access_token: "a" }), json({ error: { status: "PERMISSION_DENIED", details: [{ reason: "MISSING_OAUTH_SCOPE" }] } }, 403)]],
    ["no_health_account", [json({ access_token: "a" }), json({ error: { details: [{ reason: "ACCOUNT_NOT_LINKED" }] } }, 400)]],
    ["unavailable", [json({ access_token: "a" }), json({}, 503)]],
  ])("answers %s for a matching failure, without logging secrets", async (status, responses) => {
    stubFetch(...responses);
    expect(await burnedOn("2026-12-24")).toEqual({ status });
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/refresh-1|test-secret/);
  });

  it("says when it is not set up, not connected or holds an unreadable cookie", async () => {
    const fetcher = stubFetch();
    expect(await burnedOn("2026-12-24", {} as never)).toEqual({ status: "not_connected" });
    expect(await burnedOn("2026-12-24", { [TOKEN_COOKIE]: "junk" })).toEqual({ status: "reconnect" });
    vi.stubEnv("GOOGLE_HEALTH_CLIENT_ID", "");
    expect(await burnedOn("2026-12-24")).toEqual({ status: "not_configured" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("checks the day and the access code", async () => {
    expect((await burnedGet(request("burned?day=2026-02-30"))).status).toBe(400);
    vi.stubEnv("APP_ACCESS_CODE", "right-code");
    expect((await burnedGet(request("burned?day=2026-12-24"))).status).toBe(401);
    expect([isDayKey("2028-02-29"), isDayKey("2026-13-01"), isDayKey(null)]).toEqual([true, false, false]);
  });
});

describe("disconnecting", () => {
  it("withdraws access at Google and clears the cookie even if Google fails", async () => {
    const fetcher = stubFetch(json({}, 503));
    const response = await disconnectPost(request("disconnect", connected(), { method: "POST" }));
    expect(response.status).toBe(204);
    expect(String(fetcher.mock.calls[0]![1].body)).toBe("token=refresh-1");
    expect(response.cookies.get(TOKEN_COOKIE)).toMatchObject({ value: "", maxAge: 0 });
  });
});
