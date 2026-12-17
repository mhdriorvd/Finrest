import { describe, expect, it } from "vitest";
import { runningTotals, spentBy } from "@/src/lib/finance/spending-pace";
import { axisTicks, formatAxisAmount } from "@/src/lib/format/chart-axis";

describe("axisTicks", () => {
  it("runs from zero to just above the largest amount in round steps", () => {
    const M = 1_000_000;
    expect(axisTicks(13.25 * M)).toEqual([0, 5 * M, 10 * M, 15 * M]);
    expect(axisTicks(8.2 * M)).toEqual([0, 5 * M, 10 * M]);
    expect(axisTicks(2.3 * M)).toEqual([0, 1 * M, 2 * M, 3 * M]);
    expect(axisTicks(1.2 * M)).toEqual([0, 0.5 * M, 1 * M, 1.5 * M]);
    expect(axisTicks(10 * M)).toEqual([0, 5 * M, 10 * M]);
    expect(axisTicks(85_000)).toEqual([0, 50_000, 100_000]);
  });

  it("always covers the largest amount with two to four steps", () => {
    for (let max = 1_000; max < 5_000_000_000; max = Math.round(max * 1.37)) {
      const ticks = axisTicks(max);
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(max);
      expect(ticks.length).toBeGreaterThanOrEqual(3);
      expect(ticks.length).toBeLessThanOrEqual(5);
    }
  });

  it("still has a scale when there is nothing to show", () => {
    expect(axisTicks(0)).toEqual([0, 1_000_000]);
  });
});

describe("formatAxisAmount", () => {
  it("is short and never rounds two lines to the same text", () => {
    const labels = (max: number) => axisTicks(max).map(formatAxisAmount);
    expect(labels(13_250_000)).toEqual(["0", "5M", "10M", "15M"]);
    // The decimal comma goes with the dots in 13.250.000.
    expect(labels(1_200_000)).toEqual(["0", "500K", "1M", "1,5M"]);
    expect(labels(1_800_000_000)).toEqual(["0", "500M", "1B", "1,5B", "2B"]);
    expect(labels(700)).toEqual(["0", "200", "400", "600", "800"]);
    for (let max = 1_000; max < 5_000_000_000; max = Math.round(max * 1.37)) {
      expect(new Set(labels(max)).size).toBe(axisTicks(max).length);
    }
  });
});

describe("Spending pace", () => {
  it("adds the days up", () => {
    expect(runningTotals([5, 0, 10])).toEqual([5, 5, 15]);
    expect(runningTotals([])).toEqual([]);
  });

  it("compares the 31st with the last day of a shorter month", () => {
    const november = runningTotals(Array.from({ length: 30 }, () => 1));
    expect(spentBy(november, 17)).toBe(17);
    expect(spentBy(november, 31)).toBe(30);
    expect(spentBy(november, 0)).toBe(0);
  });
});
