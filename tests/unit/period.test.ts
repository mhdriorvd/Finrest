import { describe, expect, it } from "vitest";
import { isDay, periodName, periodRange, stepPeriod } from "@/src/lib/format/period";

const now = new Date(2026, 11, 17);

describe("period", () => {
  it("is a whole month or a single day", () => {
    expect(isDay("2026-12")).toBe(false);
    expect(isDay("2026-12-14")).toBe(true);
    expect(periodRange("2026-12")).toEqual({ fromDate: "2026-12-01", toDate: "2026-12-31" });
    expect(periodRange("2026-12-14")).toEqual({ fromDate: "2026-12-14", toDate: "2026-12-14" });
  });

  it("steps by its own unit, across months and years", () => {
    expect(stepPeriod("2026-12", 1)).toBe("2027-01");
    expect(stepPeriod("2026-01", -1)).toBe("2025-12");
    expect(stepPeriod("2026-12-31", 1)).toBe("2027-01-01");
    expect(stepPeriod("2028-03-01", -1)).toBe("2028-02-29");
  });

  it("reads as the end of a sentence", () => {
    expect(periodName("2026-12", now)).toBe("this month");
    expect(periodName("2026-11", now)).toBe("in November 2026");
    expect(periodName("2026-12-17", now)).toBe("today");
    expect(periodName("2026-12-16", now)).toBe("yesterday");
    expect(periodName("2026-12-14", now)).toBe("on Mon, Dec 14");
  });
});
