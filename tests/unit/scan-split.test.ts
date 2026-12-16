import { describe, expect, it } from "vitest";
import { splitByCategory } from "@/src/modules/scan/split";

const split = (items: [string | null, number][], total: number) =>
  splitByCategory(items.map(([categoryId, amount]) => ({ categoryId, amount })), total).map((g) => [
    g.categoryId,
    g.amount,
  ]);

describe("splitByCategory", () => {
  it("shares a discount and a tax in proportion", () => {
    expect(split([["food", 60000], ["soap", 40000]], 90000)).toEqual([["food", 54000], ["soap", 36000]]);
    expect(split([["food", 60000], ["soap", 40000]], 111000)).toEqual([["food", 66600], ["soap", 44400]]);
  });

  it("always adds up to the total", () => {
    const parts = split([["a", 1], ["b", 1], ["c", 1]], 100).map(([, amount]) => Number(amount));
    expect(parts.sort()).toEqual([33, 33, 34]);
    expect(split([["a", 1], ["b", 1], ["c", 1]], 2).reduce((s, [, a]) => s + Number(a), 0)).toBe(2);
  });

  it("merges items of one category and drops empty groups", () => {
    expect(split([["food", 10000], ["food", 20000]], 30000)).toEqual([["food", 30000]]);
    expect(split([["food", 10900], ["drink", 0]], 10900)).toEqual([["food", 10900]]);
    expect(split([["food", 50000], ["food", -10000], ["soap", 20000]], 60000)).toEqual([["food", 40000], ["soap", 20000]]);
    expect(split([[null, 5000], ["food", 5000]], 10000)).toEqual([[null, 5000], ["food", 5000]]);
  });

  it("gives up when there is nothing to share", () => {
    expect(split([["a", 0], ["b", 0]], 10900)).toEqual([]);
    expect(split([["a", 100]], 0)).toEqual([]);
  });
});
