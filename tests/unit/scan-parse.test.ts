import { describe, expect, it } from "vitest";
import {
  detectAmountStyle,
  detectDateOrder,
  isSuspiciousDate,
  parseAmount,
  parseDate,
} from "@/src/modules/scan/parse";

describe("parseAmount", () => {
  it.each([
    "10.900",
    "10,900",
    "10.900,00",
    "10,900.00",
    "Rp 10.900",
    "10900",
    "Rp10.900,-",
    "Rp. 10,900",
    "IDR 10.900",
  ])("reads %s as 10900", (text) => {
    expect(parseAmount(text)?.value).toBe(10900);
  });

  it("reads millions and rounds decimals", () => {
    expect(parseAmount("1.260.000")?.value).toBe(1260000);
    expect(parseAmount("321,001.00")?.value).toBe(321001);
    expect(parseAmount("321,000,000.00")?.value).toBe(321000000);
    expect(parseAmount("10900.5")?.value).toBe(10901);
    expect(parseAmount("0")?.value).toBe(0);
  });

  it("reads signs", () => {
    expect(parseAmount("-45.000")).toMatchObject({ value: 45000, sign: -1 });
    expect(parseAmount("-Rp44.000")).toMatchObject({ value: 44000, sign: -1 });
    expect(parseAmount("− Rp 45.000")?.sign).toBe(-1);
    expect(parseAmount("(45.000)")?.sign).toBe(-1);
    expect(parseAmount("45.000-")?.sign).toBe(-1);
    expect(parseAmount("45.000 DB")?.sign).toBe(-1);
    expect(parseAmount("45.000 CR")?.sign).toBe(1);
    expect(parseAmount("+45.000")?.sign).toBe(1);
    expect(parseAmount("45.000")?.sign).toBeNull();
    expect(parseAmount("Rp10.900,-")?.sign).toBeNull();
  });

  it("flags a value that contradicts its column", () => {
    const style = detectAmountStyle(["1.000,50", "2.500,00"]);
    expect(style).toBe("dot_thousand");
    expect(parseAmount("10,900", style)?.ambiguous).toBe(true);
    expect(parseAmount("10.900", style)?.ambiguous).toBe(false);
    expect(detectAmountStyle(["1,000.50"])).toBe("comma_thousand");
    expect(detectAmountStyle(["1000", "2500"])).toBe("unknown");
  });

  it("flags malformed grouping instead of guessing", () => {
    expect(parseAmount("1.23.456")?.ambiguous).toBe(true);
    expect(parseAmount("10.900 20.000")).toBeNull();
  });

  it("returns null without digits", () => {
    expect(parseAmount("TOTAL")).toBeNull();
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("?")).toBeNull();
  });
});

describe("parseDate", () => {
  it.each([
    "2026-12-13",
    "13/12/2026",
    "13-12-26",
    "13.12.2026",
    "13 Des 2026",
    "13 Desember 2026",
    "13 Dec 2026",
    "Dec 13, 2026",
    "13/12/2026 22:42",
    "22.42, 13 Des 2026",
    "Minggu, 13 Desember 2026",
  ])("reads %s", (text) => {
    expect(parseDate(text)).toBe("2026-12-13");
  });

  it("handles order, missing year, and invalid dates", () => {
    expect(detectDateOrder(["12/13/2026", "01/02/2026"])).toBe("mdy");
    expect(detectDateOrder(["01/02/2026"])).toBe("dmy");
    expect(detectDateOrder(["13/12/2026", "12/13/2026"])).toBe("dmy");
    expect(parseDate("12/13/2026", { order: "mdy" })).toBe("2026-12-13");
    expect(parseDate("13/12", { fallbackYear: 2026 })).toBe("2026-12-13");
    expect(parseDate("13 Des", { fallbackYear: 2026 })).toBe("2026-12-13");
    expect(parseDate("13/12")).toBeNull();
    expect(parseDate("31/02/2026")).toBeNull();
    expect(parseDate("16:03:41")).toBeNull();
    expect(parseDate("")).toBeNull();
  });

  it("treats future dates as suspicious", () => {
    expect(isSuspiciousDate("2062-12-13", "2026-12-16")).toBe(true);
    expect(isSuspiciousDate("2026-12-16", "2026-12-16")).toBe(false);
    expect(isSuspiciousDate("2021-10-27", "2026-12-16")).toBe(false);
  });
});
