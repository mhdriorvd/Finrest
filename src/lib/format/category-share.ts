/** As many as there are `--series-*` colours that stay apart for colour-blind readers too. */
const SERIES_COUNT = 5;

/**
 * The largest categories, each with a colour of its own, and the rest to show as one.
 * A category asks for the same slot every month, so it changes colour only when a larger
 * one already took it.
 */
export function splitTopCategories<T>(
  largestFirst: readonly T[],
  preferredSlot: (item: T) => number
): { top: (T & { slot: number })[]; rest: T[] } {
  const taken = new Set<number>();
  const top = largestFirst.slice(0, SERIES_COUNT).map((item) => {
    let slot = preferredSlot(item) % SERIES_COUNT;
    while (taken.has(slot)) slot = (slot + 1) % SERIES_COUNT;
    taken.add(slot);
    return { ...item, slot };
  });
  return { top, rest: largestFirst.slice(SERIES_COUNT) };
}
