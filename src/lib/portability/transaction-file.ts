import writeXlsxFile from "write-excel-file/browser";
import { formatShortCategory } from "@/src/lib/format/category";
import type { ExportedTransaction } from "@/src/modules/portability/transactions";
import type { TransactionType } from "@/src/modules/transactions/repository";

const TYPE_NAMES: Record<TransactionType, string> = {
  income: "Income",
  expense: "Expense",
  transfer: "Transfer",
  debt_payment: "Debt payment",
  saving_contribution: "Savings",
};

interface Column {
  header: string;
  /** In characters. */
  width: number;
  value: (row: ExportedTransaction) => string | number | Date;
}

const COLUMNS: readonly Column[] = [
  // Midnight UTC: the Excel writer counts in UTC, so the day stays the same everywhere.
  { header: "Date", width: 12, value: (row) => new Date(`${row.date}T00:00:00Z`) },
  { header: "Type", width: 14, value: (row) => TYPE_NAMES[row.type] },
  { header: "Account", width: 20, value: (row) => row.account },
  { header: "To", width: 20, value: (row) => row.to },
  {
    header: "Category",
    width: 24,
    value: (row) => (row.category ? formatShortCategory(row.category) : ""),
  },
  { header: "Amount (IDR)", width: 16, value: (row) => row.amount },
  { header: "Fee (IDR)", width: 12, value: (row) => row.fee },
  { header: "Note", width: 40, value: (row) => row.note },
];

function csvCell(value: string | number | Date): string {
  if (typeof value === "number") return String(value);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  // A spreadsheet would run a note that starts like this as a formula.
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",;\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function transactionsToCsv(rows: readonly ExportedTransaction[]): Blob {
  const lines = [
    COLUMNS.map((column) => column.header),
    ...rows.map((row) => COLUMNS.map((column) => csvCell(column.value(row)))),
  ];
  // Excel only reads the file as UTF-8 when it starts with this mark.
  return new Blob([`\uFEFF${lines.map((cells) => cells.join(",")).join("\r\n")}\r\n`], {
    type: "text/csv;charset=utf-8",
  });
}

function excelCell(value: string | number | Date) {
  if (typeof value === "number") return { type: Number, value, format: "#,##0" };
  if (value instanceof Date) return { type: Date, value, format: "yyyy-mm-dd" };
  return value ? { type: String, value } : null;
}

export function transactionsToExcel(rows: readonly ExportedTransaction[]): Promise<Blob> {
  return writeXlsxFile(
    [
      COLUMNS.map((column) => ({ value: column.header, fontWeight: "bold" as const })),
      ...rows.map((row) => COLUMNS.map((column) => excelCell(column.value(row)))),
    ],
    {
      sheet: "Transactions",
      columns: COLUMNS.map(({ width }) => ({ width })),
      stickyRowsCount: 1,
    }
  ).toBlob();
}
