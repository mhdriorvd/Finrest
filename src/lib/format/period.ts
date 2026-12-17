import {
  formatDateRange,
  formatMonthLabelID,
  formatShortDate,
  getCurrentMonthISO,
  getTodayISO,
} from "./currency";
import { ledgerDayHeading } from "./ledger";

/**
 * What a list covers: a whole month ("2026-12"), a single day ("2026-12-14") or the days
 * from one to another ("2026-12-14..2026-12-20").
 */
export type Period = string;

/** A month that can come from an address: "2026-12". */
export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isMonth(period: Period): boolean {
  return period.length === 7;
}

export function isDay(period: Period): boolean {
  return period.length === 10;
}

export function isRange(period: Period): boolean {
  return period.includes("..");
}

/** The month a period is in, or starts in. */
export function periodMonth(period: Period): Period {
  return period.slice(0, 7);
}

export function periodRange(period: Period): { fromDate: string; toDate: string } {
  if (isMonth(period)) return { fromDate: `${period}-01`, toDate: `${period}-31` };
  const [fromDate, toDate = fromDate] = period.split("..");
  return { fromDate, toDate };
}

function shiftDay(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  return getTodayISO(new Date(year, month - 1, day + days));
}

/**
 * The next or previous month or day. A range moves on by its own length, or by a month
 * once it is about that long, so a pay period keeps starting on the same day.
 */
export function stepPeriod(period: Period, delta: number): Period {
  if (isMonth(period)) {
    const [year, month] = period.split("-").map(Number);
    return getCurrentMonthISO(new Date(year, month - 1 + delta, 1));
  }
  if (isDay(period)) return shiftDay(period, delta);
  const { fromDate, toDate } = periodRange(period);
  const length = Math.round((Date.parse(toDate) - Date.parse(fromDate)) / 86_400_000) + 1;
  if (length >= 28) return moveToMonth(period, stepPeriod(periodMonth(period), delta));
  return `${shiftDay(fromDate, delta * length)}..${shiftDay(toDate, delta * length)}`;
}

export function daysInMonth(month: Period): number {
  const [year, number] = month.split("-").map(Number);
  return new Date(year, number, 0).getDate();
}

function dayOf(month: Period, day: number): string {
  return `${month}-${String(day).padStart(2, "0")}`;
}

/**
 * A month, or one of its days, or the days from the first to the last. A last day before
 * the first is in the next month, so 25 to 24 is one pay period. Null if there is no
 * such day.
 */
export function periodFromDays(month: Period, first?: number, last?: number): Period | null {
  if (first === undefined) return month;
  if (first < 1 || first > daysInMonth(month)) return null;
  const from = dayOf(month, first);
  if (last === undefined || last === first) return from;
  const lastMonth = last < first ? stepPeriod(month, 1) : month;
  return last < 1 || last > daysInMonth(lastMonth) ? null : `${from}..${dayOf(lastMonth, last)}`;
}

/** The same days in another month. The 31st becomes the 30th or 28th where it must. */
export function moveToMonth(period: Period, month: Period): Period {
  if (isMonth(period)) return month;
  const { fromDate, toDate } = periodRange(period);
  const staysInMonth = periodMonth(fromDate) === periodMonth(toDate);
  const lastMonth = staysInMonth ? month : stepPeriod(month, 1);
  const clamp = (iso: string, to: Period) =>
    dayOf(to, Math.min(Number(iso.slice(8)), daysInMonth(to)));
  const from = clamp(fromDate, month);
  const to = clamp(toDate, lastMonth);
  return from === to ? from : `${from}..${to}`;
}

/** The period on its own: "December 2026", "Mon, Dec 14", "Nov 13, 2025" or "Dec 14 – 20". */
export function periodTitle(period: Period, now = new Date()): string {
  if (isMonth(period)) return formatMonthLabelID(period);
  const thisYear = String(now.getFullYear());
  if (isDay(period)) {
    return formatShortDate(period, { weekday: period.startsWith(thisYear), now });
  }
  const { fromDate, toDate } = periodRange(period);
  const year = !fromDate.startsWith(thisYear) || !toDate.startsWith(thisYear);
  return formatDateRange(fromDate, toDate, { year });
}

/** A month in a sentence: "December", with its year only when that is not the current one. */
export function monthName(month: Period, now = new Date()): string {
  const title = formatMonthLabelID(month);
  return month.startsWith(String(now.getFullYear())) ? title.replace(/ \d{4}$/, "") : title;
}

/** The same for tight spaces: "Dec 2026", "Dec 14", and a range without its years. */
export function periodShortTitle(period: Period, now = new Date()): string {
  if (isMonth(period)) {
    return formatMonthLabelID(period).replace(/^\p{L}+/u, (month) => month.slice(0, 3));
  }
  if (isDay(period)) return formatShortDate(period, { now });
  const { fromDate, toDate } = periodRange(period);
  return formatDateRange(fromDate, toDate);
}

/** The period after a verb: "this month", "in November 2026", "today", "for Dec 14 – 20". */
export function periodName(period: Period, now = new Date()): string {
  if (isMonth(period)) {
    return period === getCurrentMonthISO(now) ? "this month" : `in ${formatMonthLabelID(period)}`;
  }
  if (isRange(period)) return `for ${periodTitle(period, now)}`;
  const heading = ledgerDayHeading(period, now);
  return heading === "Today" || heading === "Yesterday" ? heading.toLowerCase() : `on ${heading}`;
}
