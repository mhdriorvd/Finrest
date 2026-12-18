import { afterEach, describe, expect, it } from "vitest";
import {
  formatAmount,
  formatIDR,
  formatSignedIDR,
  setAmountDisplay,
} from "@/src/lib/format/currency";

// A space that never breaks, so "Rp" and "K" stay with their number.
const S = " ";

afterEach(() => setAmountDisplay({ showRp: true, thousandsK: false }));

describe("Shorten thousands to K", () => {
  it("writes thousands exactly, without rounding", () => {
    setAmountDisplay({ showRp: true, thousandsK: true });
    expect(formatAmount(1_500_000)).toBe(`1.500${S}K`);
    expect(formatAmount(64_500)).toBe(`64,5${S}K`);
    expect(formatAmount(1_500_250)).toBe(`1.500,25${S}K`);
    expect(formatAmount(1_001)).toBe(`1,001${S}K`);
    expect(formatAmount(1_000)).toBe(`1${S}K`);
    expect(formatAmount(999)).toBe("999");
    expect(formatAmount(0)).toBe("0");
    expect(formatAmount(-64_500)).toBe(`-64,5${S}K`);
  });

  it("puts Rp in front when both are on", () => {
    setAmountDisplay({ showRp: true, thousandsK: true });
    expect(formatIDR(1_500_000)).toBe(`Rp${S}1.500${S}K`);
    expect(formatIDR(-64_500)).toBe(`-Rp${S}64,5${S}K`);
    expect(formatIDR(750)).toBe(`Rp${S}750`);
    expect(formatSignedIDR(64_500)).toBe(`+Rp${S}64,5${S}K`);
    expect(formatSignedIDR(-2_500)).toBe(`-Rp${S}2,5${S}K`);
  });
});

describe("Show Rp", () => {
  it("keeps today's format while on and K is off", () => {
    expect(formatIDR(1_500_000)).toBe(`Rp${S}1.500.000`);
    expect(formatIDR(-64_500)).toBe(`-Rp${S}64.500`);
    expect(formatSignedIDR(64_500)).toBe(`+Rp${S}64.500`);
    expect(formatSignedIDR(0)).toBe(`Rp${S}0`);
    expect(formatAmount(-64_500)).toBe("-64.500");
  });

  it("leaves Rp out when off", () => {
    setAmountDisplay({ showRp: false, thousandsK: false });
    expect(formatIDR(1_500_000)).toBe("1.500.000");
    expect(formatSignedIDR(-64_500)).toBe("-64.500");
    expect(formatSignedIDR(2_000)).toBe("+2.000");
    expect(formatSignedIDR(0)).toBe("0");
    setAmountDisplay({ showRp: false, thousandsK: true });
    expect(formatIDR(64_500)).toBe(`64,5${S}K`);
  });

  it("hides the digits in privacy mode, with Rp only while it is on", () => {
    setAmountDisplay({ showRp: true, thousandsK: true });
    expect(formatIDR(1_500_000, true)).toBe("Rp ••••••");
    expect(formatSignedIDR(1_500_000, true)).toBe("Rp ••••••");
    setAmountDisplay({ showRp: false, thousandsK: true });
    expect(formatIDR(1_500_000, true)).toBe("••••••");
    expect(formatSignedIDR(1_500_000, true)).toBe("••••••");
    expect(formatAmount(1_500_000, true)).toBe("••••••");
  });
});
