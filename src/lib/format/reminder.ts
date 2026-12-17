import type { DueReminderItem } from "@/src/modules/recurring/service";

/** Red when it is due or late, amber in the last days before. The same on every page. */
export function urgencyColor(urgency: DueReminderItem["urgency"]): string {
  if (urgency === "overdue" || urgency === "today") return "var(--status-danger)";
  if (urgency === "h1" || urgency === "h3") return "var(--status-warning)";
  return "var(--text-secondary)";
}
