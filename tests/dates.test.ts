import { describe, expect, it } from "vitest";
import { dayKeyOf, formatDayKey, shiftDayKey } from "@/lib/dates";

describe("dates", () => {
  it("formats a local day key with zero padding", () => {
    expect(dayKeyOf(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  it("shifts across month and year boundaries", () => {
    expect(shiftDayKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDayKey("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("names today and yesterday", () => {
    expect(formatDayKey("2026-12-21", "2026-12-21")).toBe("Today");
    expect(formatDayKey("2026-12-20", "2026-12-21")).toBe("Yesterday");
    expect(formatDayKey("2026-12-01", "2026-12-21")).not.toMatch(/Today|Yesterday/);
  });
});
