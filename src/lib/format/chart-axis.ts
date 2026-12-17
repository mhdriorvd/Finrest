import { getActiveCurrencyMeta } from "./currency";

const UNITS = [
  [1_000_000_000_000, "T"],
  [1_000_000_000, "B"],
  [1_000_000, "M"],
  [1_000, "K"],
] as const;

/** The amounts beside a chart: from zero to just above the largest value, in two to four round steps. */
export function axisTicks(max: number): number[] {
  if (!(max > 0)) return [0, 1_000_000];
  const power = 10 ** Math.floor(Math.log10(max / 4));
  const step = [1, 2, 5, 10].map((size) => size * power).find((size) => size * 4 >= max)!;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/** "0", "500K", "1,5M", "10M": short, with the decimal mark of the amounts around it. */
export function formatAxisAmount(amount: number): string {
  const [size, unit] = UNITS.find(([from]) => amount >= from) ?? [1, ""];
  const number = new Intl.NumberFormat(getActiveCurrencyMeta().locale, {
    maximumFractionDigits: 1,
  }).format(amount / size);
  return `${number}${unit}`;
}
