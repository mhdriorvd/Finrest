import { daysInMonth } from "@/src/lib/format/period";

export type Frequency = "weekly" | "monthly" | "yearly";

export type Urgency = "overdue" | "today" | "h1" | "h3" | "upcoming";

function parts(isoDate: string): [year: number, month: number, day: number] {
  const [y, m, d] = isoDate.split("-").map(Number);
  return [y, m, d];
}

/** The given day of a month, or its last day where the month is shorter. */
export function dayInMonth(month: string, day: number): string {
  const safe = Math.min(Math.max(1, day), daysInMonth(month));
  return `${month}-${String(safe).padStart(2, "0")}`;
}

/**
 * The due date after this one. A bill of the 31st is due on the 28th in February, and only the
 * due date before that (`previousDue`) still tells that March is the 31st again.
 */
export function nextDueDate(due: string, frequency: Frequency, previousDue?: string): string {
  const [y, m, d] = parts(due);
  if (frequency === "weekly") {
    return new Date(Date.UTC(y, m - 1, d + 7)).toISOString().slice(0, 10);
  }
  const step = frequency === "monthly" ? 1 : 12;
  const nextMonth = new Date(Date.UTC(y, m - 1 + step, 1)).toISOString().slice(0, 7);
  const wasCutShort = previousDue !== undefined && nextDueDate(previousDue, frequency) === due;
  return dayInMonth(nextMonth, wasCutShort ? Math.max(d, parts(previousDue)[2]) : d);
}

/** How many times a bill is due up to the end of a month, the missed times included. */
export function countDueBy(month: string, due: string, frequency: Frequency): number {
  const [dueYear, dueMonth] = parts(due);
  const [year, monthNumber] = month.split("-").map(Number);
  const monthsAhead = (year - dueYear) * 12 + monthNumber - dueMonth;
  if (monthsAhead < 0) return 0;
  if (frequency === "weekly") return Math.floor(daysBetween(due, dayInMonth(month, 31)) / 7) + 1;
  return Math.floor(monthsAhead / (frequency === "monthly" ? 1 : 12)) + 1;
}

export function daysBetween(fromISO: string, toISO: string): number {
  const [fy, fm, fd] = parts(fromISO);
  const [ty, tm, td] = parts(toISO);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

export function classifyUrgency(days: number): { urgency: Urgency; urgencyLabel: string } {
  if (days < 0) {
    const overdue = Math.abs(days);
    return {
      urgency: "overdue",
      urgencyLabel: `Overdue by ${overdue} ${overdue === 1 ? "day" : "days"}`,
    };
  }
  if (days === 0) return { urgency: "today", urgencyLabel: "Due today" };
  if (days === 1) return { urgency: "h1", urgencyLabel: "Due tomorrow" };
  return { urgency: days <= 3 ? "h3" : "upcoming", urgencyLabel: `In ${days} days` };
}

const DUE_TAG = /"due:(\d{4}-\d{2}-\d{2})"/;

/** Kept with a recorded payment: which due date it settled, as it is dated the day it was paid. */
export function dueTags(due: string): string {
  return JSON.stringify([`due:${due}`]);
}

/** Payments from before the tag existed were dated on their due date. */
export function settledDueDate(payment: { date: string; tags_json: string }): string {
  return DUE_TAG.exec(payment.tags_json)?.[1] ?? payment.date;
}
