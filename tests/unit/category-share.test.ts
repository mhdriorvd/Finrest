import { describe, expect, it } from "vitest";
import { splitTopCategories } from "@/src/lib/format/category-share";

const items = (...slots: number[]) => slots.map((want, i) => ({ id: i, want }));
const split = (...slots: number[]) => splitTopCategories(items(...slots), (c) => c.want);

describe("splitTopCategories", () => {
  it("keeps the five largest and folds the rest", () => {
    const { top, rest } = split(0, 1, 2, 3, 4, 0, 1);
    expect(top.map((c) => c.id)).toEqual([0, 1, 2, 3, 4]);
    expect(rest.map((c) => c.id)).toEqual([5, 6]);
    expect(split(0, 1).rest).toEqual([]);
  });

  it("never gives two categories the same colour, and the larger one its own", () => {
    expect(split(4, 4, 4, 0, 4).top.map((c) => c.slot)).toEqual([4, 0, 1, 2, 3]);
    expect(split(2).top[0].slot).toBe(2);
  });
});
