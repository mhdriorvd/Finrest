import type { DebtStrategy, DebtStrategyComparison } from "./debt-engine";

/** The orders a user can choose from. The engine also knows `minimum_only`, as the baseline. */
export type DebtOrder = Exclude<DebtStrategy, "minimum_only">;

/** One wording for Debt Payoff and Payday Split. */
export const DEBT_ORDER_OPTIONS: { value: DebtOrder; label: string; description: string }[] = [
  { value: "avalanche", label: "Highest interest", description: "Costs the least interest" },
  { value: "snowball", label: "Smallest debt", description: "One debt gone soonest" },
  { value: "custom", label: "My own order", description: "The place set in each debt" },
];

export interface DebtPlan {
  /** Digits only, empty when nothing extra is paid. */
  extra: string;
  order: DebtOrder;
}

export const EMPTY_DEBT_PLAN: DebtPlan = { extra: "", order: "avalanche" };

/** What was stored on this device, with anything unknown in it dropped. */
export function parseDebtPlan(raw: string | null): DebtPlan {
  try {
    const saved = JSON.parse(raw ?? "null") as { extra?: unknown; order?: unknown } | null;
    const extra = saved?.extra;
    return {
      extra: typeof extra === "string" && /^\d{1,12}$/.test(extra) ? extra : "",
      order: DEBT_ORDER_OPTIONS.find((o) => o.value === saved?.order)?.value ?? "avalanche",
    };
  } catch {
    return EMPTY_DEBT_PLAN;
  }
}

export function ordinalDay(day: number): string {
  const teen = day % 100 >= 11 && day % 100 <= 13;
  const suffix = teen ? "th" : (["th", "st", "nd", "rd"][day % 10] ?? "th");
  return `${day}${suffix}`;
}

function countOf(count: number, unit: string): string {
  return `${count} ${count === 1 ? unit : `${unit}s`}`;
}

/** 26 months say little, so from a year on it is `2 years 2 months`. */
export function formatDuration(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return countOf(rest, "month");
  return rest === 0 ? countOf(years, "year") : `${countOf(years, "year")} ${countOf(rest, "month")}`;
}

/** How the plan compares with paying only the minimum, as one short sentence. */
export function describePlanLead(
  comparison: DebtStrategyComparison,
  order: DebtOrder,
  formatMoney: (amount: number) => string
): string | null {
  const plan = comparison[order];
  const minimum = comparison.minimumOnly;
  if (!plan.debtFreeMonth) return null;
  if (!minimum.debtFreeMonth) return "The minimum payments alone do not finish it";
  const months = minimum.monthsToPayoff - plan.monthsToPayoff;
  if (months > 0) return `${formatDuration(months)} sooner than minimum only`;
  const interest = minimum.totalInterestPaid - plan.totalInterestPaid;
  if (interest > 0) return `${formatMoney(interest)} less interest than minimum only`;
  return "Pay a little extra to finish sooner";
}

/** Another order that costs less interest than the chosen one, if there is any. */
export function findCheaperOrder(
  comparison: DebtStrategyComparison,
  order: DebtOrder
): { order: DebtOrder; label: string; saved: number } | null {
  const chosen = comparison[order];
  if (!chosen.debtFreeMonth) return null;
  let best: { order: DebtOrder; label: string; saved: number } | null = null;
  for (const { value, label } of DEBT_ORDER_OPTIONS) {
    if (!comparison[value].debtFreeMonth) continue;
    const saved = chosen.totalInterestPaid - comparison[value].totalInterestPaid;
    if (saved > (best?.saved ?? 0)) best = { order: value, label, saved };
  }
  return best;
}
