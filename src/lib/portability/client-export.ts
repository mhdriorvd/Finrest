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
import type { AnalyticsOverview } from "@/src/modules/analytics/service";
import type { TransactionRecord } from "@/src/modules/transactions/repository";

export function parseCsvText(csvText: string): string[][] {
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
    } else if (ch === ",") {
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
  return rawRows.map((r) =>
    r.map((cell) => {
      if (cell instanceof Date) {
        return cell.toISOString().slice(0, 10);
      }
      return cell === null || cell === undefined ? "" : String(cell).trim();
    })
  );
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
  const header = ["Tanggal", "Tipe", "Rekening", "Kategori", "Nominal (IDR)", "Biaya Admin", "Catatan"];
  const lines = [
    header.join(","),
    ...transactions.map((t) =>
      [
        t.date,
        t.type,
        t.accountName,
        t.categoryName ?? "",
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
    { value: "Tanggal", fontWeight: "bold" as const },
    { value: "Tipe", fontWeight: "bold" as const },
    { value: "Rekening", fontWeight: "bold" as const },
    { value: "Kategori", fontWeight: "bold" as const },
    { value: "Nominal (IDR)", fontWeight: "bold" as const },
    { value: "Biaya Admin", fontWeight: "bold" as const },
    { value: "Catatan", fontWeight: "bold" as const },
  ];
  const dataRows = transactions.map((t) => [
    { type: String, value: t.date },
    { type: String, value: t.type },
    { type: String, value: t.accountName },
    { type: String, value: t.categoryName ?? "-" },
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

  doc.setFillColor(6, 95, 70);
  doc.rect(0, 0, 595, 86, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text("Finrest - Laporan Finansial Bulanan", 40, 42);
  doc.setFontSize(11);
  doc.text(`Periode: ${monthTitle} | Skor Kesehatan: ${overview.healthScore.totalScore}/100 (${overview.healthScore.gradeLabel})`, 40, 64);

  doc.setTextColor(17, 24, 39);
  doc.setFontSize(13);
  doc.text("1. Ringkasan Kekayaan & Arus Kas", 40, 118);

  autoTable(doc, {
    startY: 128,
    head: [["Metrik", "Nilai"]],
    body: [
      ["Kekayaan Bersih (Net Worth)", formatIDR(overview.kpi.netWorth)],
      ["Total Saldo Rekening & Tabungan", formatIDR(overview.kpi.totalAssets)],
      ["Total Sisa Hutang Aktif", formatIDR(overview.kpi.totalDebt)],
      ["Uang Masuk Bulan Ini", formatIDR(overview.kpi.monthlyIncome)],
      ["Uang Keluar Bulan Ini", formatIDR(overview.kpi.monthlyExpense)],
      ["Surplus / Defisit Bersih", formatIDR(overview.kpi.monthlySurplus)],
      ["Rasio Tabungan (Savings Rate)", `${overview.kpi.savingsRatePercent}%`],
      ["Rasio Beban Hutang (DTI)", `${overview.kpi.dtiPercent}%`],
      ["Burn Rate & Daya Tahan (Runway)", `${formatIDR(overview.burnRate.averageMonthlyExpense)}/bln (${overview.burnRate.runwayMonths} bulan)`],
    ],
    headStyles: { fillColor: [6, 95, 70] },
    styles: { fontSize: 9.5 },
  });

  const afterKpiY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 340;
  doc.setFontSize(13);
  doc.text("2. Pos Tabungan 1-ke-1 (Nomor Rekening Masing-Masing)", 40, afterKpiY + 28);

  autoTable(doc, {
    startY: afterKpiY + 38,
    head: [["Pos Tabungan", "Bank", "Nomor Rekening", "Terkumpul", "Target", "Progres"]],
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
        : [["Belum ada pos tabungan aktif", "-", "-", "-", "-", "-"]],
    headStyles: { fillColor: [6, 95, 70] },
    styles: { fontSize: 9 },
  });

  const afterGoalsY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 480;
  doc.setFontSize(13);
  doc.text("3. Kewajiban Hutang Aktif", 40, afterGoalsY + 28);

  autoTable(doc, {
    startY: afterGoalsY + 38,
    head: [["Hutang", "Kreditor", "Sisa Pokok", "Bunga p.a.", "Cicilan Min.", "Jatuh Tempo"]],
    body:
      overview.activeDebts.length > 0
        ? overview.activeDebts.map((d) => [
            d.name,
            d.creditor,
            formatIDR(d.remainingAmount),
            `${d.annualInterestRate}%`,
            formatIDR(d.minimumPayment),
            `Tgl ${d.dueDay}`,
          ])
        : [["Tidak ada hutang aktif", "-", "-", "-", "-", "-"]],
    headStyles: { fillColor: [6, 95, 70] },
    styles: { fontSize: 9 },
  });

  doc.save(`Finrest-Laporan-${overview.month}.pdf`);
}
