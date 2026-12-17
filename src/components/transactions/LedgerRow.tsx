import { formatAmount } from "@/src/lib/format/currency";
import { formatShortCategory } from "@/src/lib/format/category";
import { parseQrisNote } from "@/src/lib/format/qris";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import type { TransactionRecord, TransactionType } from "@/src/modules/transactions/repository";

const TYPE_LABELS: Record<TransactionType, string> = {
  income: "Income",
  expense: "Expense",
  transfer: "Transfer",
  debt_payment: "Debt",
  saving_contribution: "Savings",
};

function amountColor(type: TransactionType): string {
  if (type === "income") return "var(--money-income)";
  if (type === "transfer" || type === "saving_contribution") return "var(--text-secondary)";
  return "var(--money-expense)";
}

/**
 * One transaction in a list: the colour says in or out, and the currency stays in
 * the page summary. The parent row needs `@container` for the name limit.
 */
export function LedgerRow({
  tx,
  detail,
  privacyMode,
}: {
  tx: TransactionRecord;
  detail: string;
  privacyMode: boolean;
}) {
  const typeLabel = TYPE_LABELS[tx.type];
  const title =
    parseQrisNote(tx.note).cleanNote ||
    (tx.categoryName ? formatShortCategory(tx.categoryName) : typeLabel);

  return (
    <>
      <CategoryAvatar
        name={tx.categoryName || title}
        type={tx.type}
        icon={tx.categoryIcon}
        size="sm"
        neutral
      />
      <div className="flex-1 min-w-0 space-y-0.5">
        <div className="flex items-baseline justify-between gap-3">
          <p
            className="text-sm font-bold leading-[1.5] tracking-[-0.01em] truncate min-w-0 max-w-[55cqw]"
            style={{ color: "var(--text-primary)" }}
          >
            {title}
          </p>
          <span
            className="text-sm font-bold leading-[1.5] tabular-nums-idr shrink-0"
            style={{ color: amountColor(tx.type) }}
          >
            <span className="sr-only">{typeLabel} </span>
            {formatAmount(tx.amount, privacyMode)}
          </span>
        </div>
        {(detail || tx.adminFee > 0) && (
          <div
            className="flex items-center justify-between gap-2 text-sm font-normal leading-[1.5]"
            style={{ color: "var(--text-secondary)" }}
          >
            <span className="min-w-0 max-w-[55cqw] truncate">{detail}</span>
            {tx.adminFee > 0 && (
              <span className="tabular-nums-idr shrink-0">
                Fee {formatAmount(tx.adminFee, privacyMode)}
              </span>
            )}
          </div>
        )}
      </div>
    </>
  );
}
