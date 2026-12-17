import { readSheet } from "read-excel-file/node";
import { describe, expect, it } from "vitest";
import { pdfText } from "@/src/lib/portability/report-pdf";
import { parseCsvText } from "@/src/lib/portability/read-spreadsheet";
import { transactionsToCsv, transactionsToExcel } from "@/src/lib/portability/transaction-file";
import type { ExportedTransaction } from "@/src/modules/portability/transactions";

const ROWS: ExportedTransaction[] = [
  {
    date: "2026-12-31",
    type: "transfer",
    amount: 1_500_000,
    fee: 2_500,
    account: "BCA",
    to: "Cash",
    category: "",
    note: 'For "rent", and\nfood',
  },
  {
    date: "2026-12-01",
    type: "debt_payment",
    amount: 450_000,
    fee: 0,
    account: "BCA",
    to: "Card",
    category: "Loans",
    note: "=HYPERLINK(1)",
  },
];
const HEADERS = ["Date", "Type", "Account", "To", "Category", "Amount (IDR)", "Fee (IDR)", "Note"];

describe("Transactions as a file", () => {
  it("writes a CSV that keeps quotes and lines, and cannot start a formula", async () => {
    const bytes = new Uint8Array(await transactionsToCsv(ROWS).arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(parseCsvText(new TextDecoder().decode(bytes))).toEqual([
      HEADERS,
      ["2026-12-31", "Transfer", "BCA", "Cash", "", "1500000", "2500", 'For "rent", and\nfood'],
      ["2026-12-01", "Debt payment", "BCA", "Card", "Loans", "450000", "0", "'=HYPERLINK(1)"],
    ]);
  });

  it("writes an Excel file with real dates and numbers", async () => {
    const file = await transactionsToExcel(ROWS);
    const rows = await readSheet(Buffer.from(await file.arrayBuffer()));
    expect(rows[0]).toEqual(HEADERS);
    expect(rows[1]!.slice(0, 7)).toEqual([
      new Date("2026-12-31T00:00:00Z"),
      "Transfer",
      "BCA",
      "Cash",
      null,
      1_500_000,
      2_500,
    ]);
    expect(rows[2]![7]).toBe("=HYPERLINK(1)");
  });
});

describe("Text in the PDF", () => {
  it("keeps what the font has and drops the rest", () => {
    expect(pdfText("Liburan 🏖️ Bali")).toBe("Liburan Bali");
    expect(pdfText("Café \u2212 Bank Jago •••• 4756")).toBe("Café - Bank Jago •••• 4756");
    expect(pdfText("🎉")).toBe("-");
  });
});
