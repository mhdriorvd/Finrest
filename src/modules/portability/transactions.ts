import { ensureCategoryColumns, type TransactionType } from "@/src/modules/transactions/repository";

/** One line of an Excel or CSV file. */
export interface ExportedTransaction {
  date: string;
  type: TransactionType;
  amount: number;
  fee: number;
  account: string;
  /** Where the money went: the other account, or the debt. */
  to: string;
  category: string;
  note: string;
}

/** Every transaction of a month ("2026-12") or a year ("2026"), the newest first. */
export async function listTransactionsForExport(
  d1: D1Database,
  userId: string,
  period: string
): Promise<ExportedTransaction[]> {
  await ensureCategoryColumns(d1);
  const [fromDate, toDate] =
    period.length === 4
      ? [`${period}-01-01`, `${period}-12-31`]
      : [`${period}-01`, `${period}-31`];
  const { results } = await d1
    .prepare(
      `SELECT t.date, t.type, t.amount, t.admin_fee AS fee, a.name AS account,
              COALESCE(da.name, d.name, '') AS destination,
              COALESCE(c.name, '') AS category, t.note
       FROM transactions t
       INNER JOIN accounts a ON a.id = t.account_id
       LEFT JOIN accounts da ON da.id = t.destination_account_id
       LEFT JOIN debts d ON d.id = t.debt_id
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = ? AND t.date >= ? AND t.date <= ?
       ORDER BY t.date DESC, t.created_at DESC`
    )
    .bind(userId, fromDate, toDate)
    .all<{
      date: string;
      type: string;
      amount: number;
      fee: number;
      account: string;
      destination: string;
      category: string;
      note: string;
    }>();

  return results.map((row) => ({
    date: row.date,
    type: row.type as TransactionType,
    amount: Number(row.amount),
    fee: Number(row.fee),
    account: row.account,
    to: row.destination,
    category: row.category,
    note: row.note,
  }));
}
