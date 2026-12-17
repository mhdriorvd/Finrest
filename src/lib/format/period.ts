import { formatMonthLabelID, formatShortDate, getCurrentMonthISO, getTodayISO } from "./currency";
import { ledgerDayHeading } from "./ledger";

/** What a list covers: a whole month ("2026-12") or a single day ("2026-12-14"). */
export type Period = string;

export function isDay(period: Period): boolean {
  return period.length === 10;
}

export function periodRange(period: Period): { fromDate: string; toDate: string } {
  return isDay(period)
    ? { fromDate: period, toDate: period }
    : { fromDate: `${period}-01`, toDate: `${period}-31` };
}

export function stepPeriod(period: Period, delta: number): Period {
  const [year, month, day] = period.split("-").map(Number);
  return isDay(period)
    ? getTodayISO(new Date(year, month - 1, day + delta))
    : getCurrentMonthISO(new Date(year, month - 1 + delta, 1));
}

/** The period on its own: "December 2026" or "Mon, Dec 14". */
export function periodTitle(period: Period, now = new Date()): string {
  return isDay(period) ? formatShortDate(period, { weekday: true, now }) : formatMonthLabelID(period);
}

/** The period after a verb: "this month", "in November 2026", "today", "on Mon, Dec 14". */
export function periodName(period: Period, now = new Date()): string {
  if (!isDay(period)) {
    return period === getCurrentMonthISO(now) ? "this month" : `in ${formatMonthLabelID(period)}`;
  }
  const heading = ledgerDayHeading(period, now);
  return heading === "Today" || heading === "Yesterday" ? heading.toLowerCase() : `on ${heading}`;
}
