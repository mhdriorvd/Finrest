import { jsPDF } from "jspdf";
import autoTable, { type CellHookData } from "jspdf-autotable";
import { ordinalDay } from "@/src/lib/finance/debt-plan";
import { formatShortCategory } from "@/src/lib/format/category";
import {
  formatAmount,
  formatDateID,
  formatMonthLabelID,
  getCurrentMonthISO,
  getTodayISO,
} from "@/src/lib/format/currency";
import { daysInMonth } from "@/src/lib/format/period";
import type { MonthlyReport } from "@/src/modules/analytics/report";

const INK = "#041b36";
const QUIET = "#41566e";
const BRAND = "#023e8a";
const LINE = "#e2ecf4";
const GOOD = "#06684b";
const BAD = "#be123c";

const LEFT = 40;
const WIDTH = 515;
const RIGHT = LEFT + WIDTH;
const FOOT = 40;
const BOTTOM = 842 - FOOT;
const ROW_HEIGHT = 19.5;

/**
 * Text that the built-in PDF fonts can show. They know the Latin letters and little else, so
 * an emoji in a name would come out as a row of wrong signs.
 */
export function pdfText(text: string): string {
  return (
    text
      .normalize("NFC")
      .replace(/\u2212/g, "-")
      .replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/gu, "")
      .replace(/\s+/g, " ")
      .trim() || "-"
  );
}

/** "12%", and "<1%" for what is there but would round to nothing. */
function share(part: number, whole: number): string {
  const percent = (part / whole) * 100;
  return percent > 0 && percent < 0.5 ? "<1%" : `${Math.round(percent)}%`;
}

/** The month on paper: what came in, where it went, and what there was at its end. */
export function monthlyReportToPdf(report: MonthlyReport, owner: string, now = new Date()): Blob {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const isRunning = report.month === getCurrentMonthISO(now);
  const lastDay = isRunning
    ? getTodayISO(now)
    : `${report.month}-${String(daysInMonth(report.month)).padStart(2, "0")}`;
  const title = formatMonthLabelID(report.month);
  let y = 0;

  const write = (
    text: string,
    x: number,
    at: number,
    size: number,
    color: string,
    { bold = false, align = "left" as "left" | "right" } = {}
  ) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(color);
    doc.text(pdfText(text), x, at, { align });
  };

  const table = (
    heading: string,
    head: string[],
    body: string[][],
    { widths, boldLast = false }: { widths: (number | "auto")[]; boldLast?: boolean }
  ) => {
    // A short table stays in one piece, and a long one starts with a few rows.
    if (y + 31 + (1 + Math.min(body.length, 6)) * ROW_HEIGHT > BOTTOM) {
      doc.addPage();
      y = 24;
    }
    write(heading, LEFT, y + 25, 12, INK, { bold: true });
    autoTable(doc, {
      startY: y + 31,
      margin: { left: LEFT, right: LEFT, top: 40, bottom: FOOT },
      theme: "plain",
      head: [head],
      body: body.map((row) => row.map(pdfText)),
      styles: {
        fontSize: 10.5,
        textColor: INK,
        cellPadding: { top: 3.4, bottom: 3.4, left: 0, right: 0 },
        lineColor: LINE,
        lineWidth: { bottom: 0.6 },
      },
      headStyles: { textColor: QUIET, fontStyle: "normal" },
      columnStyles: Object.fromEntries(widths.map((cellWidth, i) => [i, { cellWidth }])),
      didParseCell: ({ cell, column, row, section }: CellHookData) => {
        if (column.index > 0) cell.styles.halign = "right";
        if (boldLast && section === "body" && row.index === body.length - 1) {
          cell.styles.fontStyle = "bold";
        }
      },
      didDrawPage: ({ cursor }) => {
        y = cursor?.y ?? y;
      },
    });
  };

  write("Finrest", LEFT, 52, 11, BRAND, { bold: true });
  write(title, LEFT, 78, 21, INK, { bold: true });
  write(owner, RIGHT, 64, 9.5, QUIET, { align: "right" });
  write(
    isRunning
      ? `Until ${formatDateID(lastDay)}. All amounts in rupiah.`
      : "All amounts in rupiah.",
    RIGHT,
    78,
    9.5,
    QUIET,
    { align: "right" }
  );
  doc.setDrawColor(BRAND);
  doc.setLineWidth(1.4);
  doc.line(LEFT, 92, RIGHT, 92);

  const left = report.income - report.expense;
  const figures: [string, string, string][] = [
    [left < 0 ? "Overspent" : "Left", formatAmount(Math.abs(left)), left < 0 ? BAD : GOOD],
    ["Income", formatAmount(report.income), INK],
    ["Expenses", formatAmount(report.expense), INK],
    ["Financial health", `${report.healthScore} of 100`, INK],
  ];
  figures.forEach(([label, value, color], i) => {
    const x = LEFT + (i * WIDTH) / figures.length;
    write(label, x, 116, 9.5, QUIET);
    // Billions still fit their quarter of the line.
    write(value, x, 136, value.length > 13 ? 13 : 15.5, color, { bold: true });
  });
  y = 142;

  if (report.spending.length > 0) {
    table(
      "Spending",
      ["Category", "Share", "Amount"],
      report.spending.map(({ name, amount }) => [
        formatShortCategory(name),
        share(amount, report.expense),
        formatAmount(amount),
      ]),
      { widths: ["auto", 60, 130] }
    );
  }
  if (report.budgets.length > 0) {
    table(
      "Budgets",
      ["Category", "Limit", "Spent", "Left"],
      report.budgets.map(({ name, limit, spent }) => [
        formatShortCategory(name),
        formatAmount(limit),
        formatAmount(spent),
        formatAmount(limit - spent),
      ]),
      { widths: ["auto", 100, 100, 100] }
    );
  }
  table(
    "Net worth",
    [`On ${formatDateID(lastDay)}`, "Amount"],
    [
      ["Accounts", formatAmount(report.accountsTotal)],
      ["Debts", formatAmount(0 - report.debtsTotal)],
      ["Net worth", formatAmount(report.accountsTotal - report.debtsTotal)],
    ],
    { widths: ["auto", 160], boldLast: true }
  );
  if (report.runwayMonths > 0) {
    const months = `${report.runwayMonths} ${report.runwayMonths === 1 ? "month" : "months"}`;
    y += 16;
    write(
      `With average spending of ${formatAmount(report.averageMonthlyExpense)} a month, the accounts last ${months}.`,
      LEFT,
      y,
      9.5,
      QUIET
    );
  }
  if (report.savingsGoals.length > 0) {
    table(
      "Savings goals",
      ["Goal", "Target", "Saved", ""],
      report.savingsGoals.map(({ name, account, target, saved }) => [
        `${name}, ${account}`,
        formatAmount(target),
        formatAmount(saved),
        share(Math.min(Math.max(0, saved), target), target),
      ]),
      { widths: ["auto", 100, 100, 50] }
    );
  }
  if (report.debts.length > 0) {
    table(
      "Debts",
      ["Debt", "Interest", "Due", "Payment", "Remaining"],
      report.debts.map((debt) => [
        debt.name,
        `${debt.interestRate}%`,
        ordinalDay(debt.dueDay),
        formatAmount(debt.minimumPayment),
        formatAmount(debt.remaining),
      ]),
      { widths: ["auto", 60, 50, 95, 110] }
    );
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; pages > 1 && page <= pages; page += 1) {
    doc.setPage(page);
    write(`${title}, page ${page} of ${pages}`, RIGHT, 820, 9, QUIET, { align: "right" });
  }
  doc.setProperties({ title: `Finrest, ${title}` });
  return doc.output("blob");
}
