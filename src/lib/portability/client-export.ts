"use client";

import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { readSheet } from "read-excel-file/browser";
import writeXlsxFile from "write-excel-file/browser";
import {
  formatIDR,
  formatMonthLabelID,
  maskAccountNumber,
} from "@/src/lib/format/currency";
import { formatShortCategory } from "@/src/lib/format/category";
import { formatHealthGradeLabel } from "@/src/lib/finance/health-score";
import type { AnalyticsOverview } from "@/src/modules/analytics/service";
import type { TransactionRecord } from "@/src/modules/transactions/repository";

/** Excel writes semicolons in locales where the comma is the decimal mark, such as Indonesia. */
function detectDelimiter(csvText: string): "," | ";" {
  for (const line of csvText.split("\n")) {
    const unquoted = line.replace(/"[^"]*"/g, "");
    const semicolons = unquoted.split(";").length;
    const commas = unquoted.split(",").length;
    if (semicolons > 1 || commas > 1) return semicolons > commas ? ";" : ",";
  }
  return ",";
}

/** Numbers become whole rupiah, so "3333.333" is never mistaken for 3,333,333. */
export function spreadsheetCellToText(cell: unknown): string {
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  if (typeof cell === "number") return String(Math.round(cell));
  return cell === null || cell === undefined ? "" : String(cell).trim();
}

export function parseCsvText(csvText: string): string[][] {
  const delimiter = detectDelimiter(csvText);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = "";
    } else if (ch !== "\r") {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) {
    rows.push(row);
  }
  return rows;
}

export async function parseSpreadsheetFile(file: File): Promise<string[][]> {
  if (file.name.toLowerCase().endsWith(".csv")) {
    const text = await file.text();
    return parseCsvText(text);
  }
  const rawRows = await readSheet(file);
  return rawRows.map((row) => row.map(spreadsheetCellToText));
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function downloadTransactionsCsv(
  transactions: readonly TransactionRecord[],
  filename: string
): void {
  const header = ["Date", "Type", "Account", "Category", "Amount (IDR)", "Admin Fee", "Note"];
  const lines = [
    header.join(","),
    ...transactions.map((t) =>
      [
        t.date,
        t.type,
        t.accountName,
        t.categoryName ? formatShortCategory(t.categoryName) : "",
        t.amount,
        t.adminFee,
        t.note,
      ]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];
  const blob = new Blob([`\uFEFF${lines.join("\n")}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadTransactionsXlsx(
  transactions: readonly TransactionRecord[],
  filename: string
): Promise<void> {
  const headerRow = [
    { value: "Date", fontWeight: "bold" as const },
    { value: "Type", fontWeight: "bold" as const },
    { value: "Account", fontWeight: "bold" as const },
    { value: "Category", fontWeight: "bold" as const },
    { value: "Amount (IDR)", fontWeight: "bold" as const },
    { value: "Admin Fee", fontWeight: "bold" as const },
    { value: "Note", fontWeight: "bold" as const },
  ];
  const dataRows = transactions.map((t) => [
    { type: String, value: t.date },
    { type: String, value: t.type },
    { type: String, value: t.accountName },
    { type: String, value: t.categoryName ? formatShortCategory(t.categoryName) : "-" },
    { type: Number, value: t.amount },
    { type: Number, value: t.adminFee },
    { type: String, value: t.note },
  ]);
  await writeXlsxFile([headerRow, ...dataRows]).toFile(filename);
}

export function downloadMonthlyPdfReport(
  overview: AnalyticsOverview,
  options: { maskAccountNumbers: boolean }
): void {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const monthTitle = formatMonthLabelID(overview.month);

  doc.setFillColor(2, 62, 138);
  doc.rect(0, 0, 595, 86, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text("Finrest - Monthly Financial Report", 40, 42);
  doc.setFontSize(11);
  doc.text(
    `Period: ${monthTitle} | Health Score: ${overview.healthScore.totalScore}/100 (${formatHealthGradeLabel(overview.healthScore.gradeLabel)})`,
    40,
    64
  );

  doc.setTextColor(17, 24, 39);
  doc.setFontSize(13);
  doc.text("1. Net Worth & Cashflow Summary", 40, 118);

  autoTable(doc, {
    startY: 128,
    head: [["Metric", "Value"]],
    body: [
      ["Net worth", formatIDR(overview.kpi.netWorth)],
      ["Total account and savings balance", formatIDR(overview.kpi.totalAssets)],
      ["Total active debt", formatIDR(overview.kpi.totalDebt)],
      ["Monthly income", formatIDR(overview.kpi.monthlyIncome)],
      ["Monthly expenses", formatIDR(overview.kpi.monthlyExpense)],
      ["Net surplus or deficit", formatIDR(overview.kpi.monthlySurplus)],
      ["Savings rate", `${overview.kpi.savingsRatePercent}%`],
      ["Debt-to-income ratio (DTI)", `${overview.kpi.dtiPercent}%`],
      ["Burn rate and runway", `${formatIDR(overview.burnRate.averageMonthlyExpense)}/mo (${overview.burnRate.runwayMonths} months)`],
    ],
    headStyles: { fillColor: [2, 62, 138] },
    styles: { fontSize: 9.5 },
  });

  const afterKpiY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 340;
  doc.setFontSize(13);
  doc.text("2. Dedicated Savings Goals (1-to-1 Accounts)", 40, afterKpiY + 28);

  autoTable(doc, {
    startY: afterKpiY + 38,
    head: [["Goal", "Bank", "Account Number", "Saved", "Target", "Progress"]],
    body:
      overview.savingsGoals.length > 0
        ? overview.savingsGoals.map((g) => [
            g.name,
            g.bankName,
            maskAccountNumber(g.accountNumber, options.maskAccountNumbers),
            formatIDR(g.currentAmount),
            formatIDR(g.targetAmount),
            `${g.progress.progressPercent}%`,
          ])
        : [["No active savings goals yet", "-", "-", "-", "-", "-"]],
    headStyles: { fillColor: [2, 62, 138] },
    styles: { fontSize: 9 },
  });

  const afterGoalsY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 480;
  doc.setFontSize(13);
  doc.text("3. Active Debts", 40, afterGoalsY + 28);

  autoTable(doc, {
    startY: afterGoalsY + 38,
    head: [["Debt", "Lender", "Remaining", "APR", "Min. Payment", "Due Day"]],
    body:
      overview.activeDebts.length > 0
        ? overview.activeDebts.map((d) => [
            d.name,
            d.creditor,
            formatIDR(d.remainingAmount),
            `${d.annualInterestRate}%`,
            formatIDR(d.minimumPayment),
            `Day ${d.dueDay}`,
          ])
        : [["No active debts", "-", "-", "-", "-", "-"]],
    headStyles: { fillColor: [2, 62, 138] },
    styles: { fontSize: 9 },
  });

  doc.save(`Finrest-Report-${overview.month}.pdf`);
}
