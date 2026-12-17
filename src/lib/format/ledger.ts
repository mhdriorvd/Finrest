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
 * Money in minus money out for a day, counted like the month's result (fees
 * included). Null when the day has fewer than two incomes or expenses: the total
 * would repeat the only row.
 */
export function dailyNet(
  items: readonly Pick<TransactionRecord, "type" | "amount" | "adminFee">[]
): number | null {
  let net = 0;
  let entries = 0;
  for (const tx of items) {
    if (tx.type === "income") {
      net += tx.amount;
      entries += 1;
      continue;
    }
    if (tx.type === "expense" || tx.type === "debt_payment") {
      net -= tx.amount;
      entries += 1;
    }
    net -= tx.adminFee;
  }
  return entries >= 2 ? net : null;
}

/** Green for a surplus, red for a deficit. */
export function netColor(net: number): string {
  if (net > 0) return "var(--money-income)";
  if (net < 0) return "var(--money-expense)";
  return "var(--text-primary)";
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
