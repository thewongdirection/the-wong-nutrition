import { describe, expect, it } from "vitest";
import { checkAccess } from "@/lib/server/access";

describe("checkAccess", () => {
  it("allows everything in development when no code is configured", () => {
    expect(checkAccess(null, { paid: true }, { NODE_ENV: "development" })).toEqual({ allowed: true });
  });

  it("refuses paid calls in production until a code is configured", () => {
    const decision = checkAccess(null, { paid: true }, { NODE_ENV: "production" });
    expect(decision).toMatchObject({ allowed: false, status: 503 });
  });

  it("still allows free calls in production without a code", () => {
    expect(checkAccess(null, { paid: false }, { NODE_ENV: "production" })).toEqual({ allowed: true });
  });

  it("ignores surrounding spaces on both sides", () => {
    const env = { NODE_ENV: "production", APP_ACCESS_CODE: "open-sesame" };
    expect(checkAccess("  open-sesame ", { paid: true }, env)).toEqual({ allowed: true });
  });

  it("requires the configured code on every call", () => {
    const env = { NODE_ENV: "production", APP_ACCESS_CODE: " open-sesame " };
    expect(checkAccess("open-sesame", { paid: true }, env)).toEqual({ allowed: true });
    for (const wrong of [null, "", "open-sesam", "open-sesame2", "OPEN-SESAME"]) {
      expect(checkAccess(wrong, { paid: false }, env)).toMatchObject({ allowed: false, status: 401 });
    }
  });
});
