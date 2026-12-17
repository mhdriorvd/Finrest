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
      {/* Two lines on a narrow row; a wide one puts the account in the middle. */}
      <div className="flex-1 min-w-0 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5 text-sm leading-[1.5] @min-[640px]:grid-cols-[45%_minmax(0,1fr)_auto]">
        <p
          className="font-bold tracking-[-0.01em] truncate max-w-[55cqw]"
          style={{ color: "var(--text-primary)" }}
        >
          {title}
        </p>
        <span
          className="text-right font-bold tabular-nums-idr @min-[640px]:col-start-3 @min-[640px]:row-start-1"
          style={{ color: amountColor(tx.type) }}
        >
          <span className="sr-only">{typeLabel} </span>
          {formatAmount(tx.amount, privacyMode)}
        </span>
        {detail && (
          <span
            className="truncate max-w-[55cqw] @min-[640px]:col-start-2 @min-[640px]:row-start-1"
            style={{ color: "var(--text-secondary)" }}
          >
            {detail}
          </span>
        )}
        {tx.adminFee > 0 && (
          <span
            className="col-start-2 text-right tabular-nums-idr @min-[640px]:col-start-3"
            style={{ color: "var(--text-secondary)" }}
          >
            Fee {formatAmount(tx.adminFee, privacyMode)}
          </span>
        )}
      </div>
    </>
  );
}
