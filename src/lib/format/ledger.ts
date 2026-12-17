import { formatShortDate, getTodayISO } from "./currency";
import type { TransactionRecord } from "@/src/modules/transactions/repository";

/** "Today", "Yesterday", or a short date with its weekday. */
export function ledgerDayHeading(dateIso: string, now = new Date()): string {
  if (dateIso === getTodayISO(now)) return "Today";
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (dateIso === getTodayISO(yesterday)) return "Yesterday";
  return formatShortDate(dateIso, { weekday: true, now });
}

/**
 * What a day cost, counted like the month's "Out" (fees included). Null when the
 * day has fewer than two expenses: the total would repeat the only row.
 */
export function dailySpending(
  items: readonly Pick<TransactionRecord, "type" | "amount" | "adminFee">[]
): number | null {
  let total = 0;
  let expenses = 0;
  for (const tx of items) {
    if (tx.type === "income") continue;
    if (tx.type === "expense" || tx.type === "debt_payment") {
      total += tx.amount;
      expenses += 1;
    }
    total += tx.adminFee;
  }
  return expenses >= 2 ? total : null;
}

/** The account line of a row. With one account chosen, only the other side of a transfer is news. */
export function otherAccountLabel(
  tx: Pick<
    TransactionRecord,
    "accountId" | "accountName" | "destinationAccountId" | "destinationAccountName"
  >,
  chosenAccountId: string
): string {
  if (!chosenAccountId) {
    return tx.destinationAccountName
      ? `${tx.accountName} → ${tx.destinationAccountName}`
      : tx.accountName;
  }
  if (tx.destinationAccountId === chosenAccountId) return `From ${tx.accountName}`;
  return tx.destinationAccountName ? `To ${tx.destinationAccountName}` : "";
}
