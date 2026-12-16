import type { ScanItem } from "./types";

export interface SplitGroup {
  categoryId: string | null;
  amount: number;
}

/**
 * Splits a receipt total over its categories in proportion to the items, so tax and
 * discounts are shared fairly. The parts always add up to `total` exactly.
 */
export function splitByCategory(
  items: Pick<ScanItem, "categoryId" | "amount">[],
  total: number
): SplitGroup[] {
  const sums = new Map<string | null, number>();
  for (const { categoryId, amount } of items) {
    sums.set(categoryId, (sums.get(categoryId) ?? 0) + amount);
  }
  const groups = [...sums].filter(([, sum]) => sum > 0);
  const base = groups.reduce((sum, [, amount]) => sum + amount, 0);
  if (base <= 0 || total <= 0) return [];

  const split = groups.map(([categoryId, amount]) => ({
    categoryId,
    amount: Math.round((amount / base) * total),
  }));
  const largest = split.reduce((a, b) => (b.amount > a.amount ? b : a));
  largest.amount += total - split.reduce((sum, group) => sum + group.amount, 0);
  return split.filter((group) => group.amount > 0);
}
