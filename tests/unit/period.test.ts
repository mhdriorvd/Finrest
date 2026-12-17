import { describe, expect, it } from "vitest";
import {
  isDay,
  isMonth,
  isRange,
  moveToMonth,
  periodFromDays,
  periodName,
  periodRange,
  periodShortTitle,
  periodTitle,
  stepPeriod,
} from "@/src/lib/format/period";

const now = new Date(2026, 11, 17);
// Intl puts thin spaces around the dash of a range.
const plain = (text: string) => text.replace(/\s/g, " ");

describe("period", () => {
  it("is a whole month, a single day or a range of days", () => {
    const kinds = (period: string) => [isMonth(period), isDay(period), isRange(period)];
    expect(kinds("2026-12")).toEqual([true, false, false]);
    expect(kinds("2026-12-14")).toEqual([false, true, false]);
    expect(kinds("2026-12-14..2026-12-20")).toEqual([false, false, true]);
    expect(periodRange("2026-12")).toEqual({ fromDate: "2026-12-01", toDate: "2026-12-31" });
    expect(periodRange("2026-12-14")).toEqual({ fromDate: "2026-12-14", toDate: "2026-12-14" });
    expect(periodRange("2026-12-14..2026-12-20")).toEqual({
      fromDate: "2026-12-14",
      toDate: "2026-12-20",
    });
  });

  it("steps by its own unit, across months and years", () => {
    expect(stepPeriod("2026-12", 1)).toBe("2027-01");
    expect(stepPeriod("2026-01", -1)).toBe("2025-12");
    expect(stepPeriod("2026-12-31", 1)).toBe("2027-01-01");
    expect(stepPeriod("2028-03-01", -1)).toBe("2028-02-29");
    expect(stepPeriod("2026-12-14..2026-12-20", 1)).toBe("2026-12-21..2026-12-27");
    expect(stepPeriod("2026-12-14..2026-12-20", -1)).toBe("2026-12-07..2026-12-13");
    expect(stepPeriod("2026-12-28..2027-01-03", 1)).toBe("2027-01-04..2027-01-10");
    expect(stepPeriod("2027-01-25..2027-02-24", 1)).toBe("2027-02-25..2027-03-24");
    expect(stepPeriod("2026-12-25..2027-01-24", -1)).toBe("2026-11-25..2026-12-24");
  });

  it("is put together from a month and its days", () => {
    expect(periodFromDays("2026-12")).toBe("2026-12");
    expect(periodFromDays("2026-12", 4)).toBe("2026-12-04");
    expect(periodFromDays("2026-12", 14, 20)).toBe("2026-12-14..2026-12-20");
    expect(periodFromDays("2026-12", 14, 14)).toBe("2026-12-14");
  });

  it("ends in the next month when the last day comes before the first", () => {
    expect(periodFromDays("2026-11", 25, 24)).toBe("2026-11-25..2026-12-24");
    expect(periodFromDays("2025-12", 25, 24)).toBe("2025-12-25..2026-01-24");
  });

  it("refuses days that the month does not have", () => {
    expect(periodFromDays("2026-12", 0)).toBeNull();
    expect(periodFromDays("2026-11", 31)).toBeNull();
    expect(periodFromDays("2026-11", 14, 31)).toBeNull();
    expect(periodFromDays("2026-11", 14, 0)).toBeNull();
    expect(periodFromDays("2026-01", 31, 30)).toBeNull();
    expect(periodFromDays("2028-02", 29)).toBe("2028-02-29");
  });

  it("keeps its days in another month, as far as they exist", () => {
    expect(moveToMonth("2026-12", "2024-08")).toBe("2024-08");
    expect(moveToMonth("2026-12-14", "2025-12")).toBe("2025-12-14");
    expect(moveToMonth("2026-12-31", "2026-11")).toBe("2026-11-30");
    expect(moveToMonth("2026-12-01..2026-12-31", "2026-11")).toBe("2026-11-01..2026-11-30");
    expect(moveToMonth("2025-12-25..2026-01-24", "2026-11")).toBe("2026-11-25..2026-12-24");
    expect(moveToMonth("2026-12-30..2026-12-31", "2026-02")).toBe("2026-02-28");
  });

  it("names itself in full or short", () => {
    expect(periodTitle("2026-09", now)).toBe("September 2026");
    expect(periodShortTitle("2026-09", now)).toBe("Sep 2026");
    expect(periodTitle("2026-12-14", now)).toBe("Mon, Dec 14");
    expect(periodShortTitle("2026-12-14", now)).toBe("Dec 14");
    expect(periodTitle("2025-11-13", now)).toBe("Nov 13, 2025");
    expect(plain(periodTitle("2026-12-14..2026-12-20", now))).toBe("Dec 14 – 20");
    expect(plain(periodTitle("2025-12-25..2026-01-24", now))).toBe("Dec 25, 2025 – Jan 24, 2026");
    expect(plain(periodShortTitle("2025-12-25..2026-01-24", now))).toBe("Dec 25 – Jan 24");
  });

  it("reads as the end of a sentence", () => {
    expect(periodName("2026-12", now)).toBe("this month");
    expect(periodName("2026-11", now)).toBe("in November 2026");
    expect(periodName("2026-12-17", now)).toBe("today");
    expect(periodName("2026-12-16", now)).toBe("yesterday");
    expect(periodName("2026-12-14", now)).toBe("on Mon, Dec 14");
    expect(plain(periodName("2026-11-28..2026-12-04", now))).toBe("for Nov 28 – Dec 4");
  });
});
