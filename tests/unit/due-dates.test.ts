import { describe, expect, it } from "vitest";
import {
  countDueBy,
  dayInMonth,
  dueTags,
  nextDueDate,
  settledDueDate,
} from "@/src/lib/finance/due-dates";

describe("nextDueDate", () => {
  it("keeps a bill of the 31st on the last day of shorter months only", () => {
    const dates = ["2027-01-31"];
    while (dates.length < 6) {
      dates.push(nextDueDate(dates.at(-1)!, "monthly", dates.at(-2)));
    }
    expect(dates).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
      "2027-05-31",
      "2027-06-30",
    ]);
  });

  it("does not take an edited due date for a shortened one", () => {
    expect(nextDueDate("2027-02-15", "monthly", "2027-01-31")).toBe("2027-03-15");
    expect(nextDueDate("2027-02-28", "monthly")).toBe("2027-03-28");
  });

  it("goes over the end of a month and a year", () => {
    expect(nextDueDate("2026-12-28", "weekly")).toBe("2027-01-04");
    expect(nextDueDate("2026-12-20", "monthly")).toBe("2027-01-20");
    expect(nextDueDate("2028-02-29", "yearly")).toBe("2029-02-28");
  });
});

describe("countDueBy", () => {
  it("counts missed times and the rest of the month", () => {
    expect(countDueBy("2026-12", "2026-12-17", "weekly")).toBe(3);
    expect(countDueBy("2026-12", "2026-12-20", "monthly")).toBe(1);
    expect(countDueBy("2026-12", "2026-10-31", "monthly")).toBe(3);
    expect(countDueBy("2026-12", "2025-11-03", "yearly")).toBe(2);
    expect(countDueBy("2026-12", "2027-01-01", "weekly")).toBe(0);
  });
});

it("keeps a due day inside its month", () => {
  expect(dayInMonth("2027-02", 31)).toBe("2027-02-28");
  expect(dayInMonth("2027-02", 0)).toBe("2027-02-01");
});

it("knows which due date a payment settled, also from before it was kept", () => {
  expect(settledDueDate({ date: "2026-12-17", tags_json: dueTags("2026-12-05") })).toBe("2026-12-05");
  expect(settledDueDate({ date: "2026-12-17", tags_json: "[]" })).toBe("2026-12-17");
});
