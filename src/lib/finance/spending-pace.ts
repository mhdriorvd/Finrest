/** What was spent up to and including each day, the first day first. */
export function runningTotals(perDay: readonly number[]): number[] {
  let total = 0;
  return perDay.map((amount) => (total += amount));
}

/** The total by the end of a day. A shorter month stays at that of its last day. */
export function spentBy(totals: readonly number[], day: number): number {
  return totals[Math.min(day, totals.length) - 1] ?? 0;
}
