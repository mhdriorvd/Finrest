import { detectDateOrder, parseAmount, parseDate, type DateOrder } from "./parse";
import type { RawScan, RawTransaction } from "./types";

export interface StatementCell {
  text: string;
  x0: number;
  x1: number;
}

export interface StatementLine {
  text: string;
  /** Pieces separated by wide gaps. Empty when positions are unknown. */
  cells: StatementCell[];
}

export interface StatementReading {
  raw: RawScan;
  /** True for each transaction whose direction was a guess. */
  unsure: boolean[];
}

type Direction = "income" | "expense";

const MONTH = "(?:jan|feb|peb|mar|mrt|apr|mei|may|jun|jul|agu|ags|agt|aug|sep|okt|oct|nov|nop|des|dec)[a-z]*";
const DATE = `(?:\\d{4}-\\d{1,2}-\\d{1,2}|\\d{1,2}[/.-]\\d{1,2}(?:[/.-](?:\\d{4}|\\d{2}))?(?![\\d.,])|\\d{1,2}[ -]${MONTH}\\b(?:[ -]\\d{4}\\b|[ -]\\d{2}\\b(?!:))?)`;
/** A row may start with its number, and may repeat the date as a value date. */
const ROW_START = new RegExp(
  `^\\W*(?:\\d{1,3}\\s+)?(${DATE})(?:[\\s,]+\\d{1,2}[:.]\\d{2}(?:[:.]\\d{2})?(?:\\s*WIB)?)?(?:\\s+${DATE})?\\s*`,
  "i"
);
const MONEY =
  /(?<![\d/:.,-])(?:[-+−(]\s?)?(?:(?:rp|idr)\.?\s*)?[-+−]?(?:\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+[.,]\d{2})(?![\d/:])\)?(?:\s*(?:DB|CR|DR|D|K)\b|\s?[-+](?!\S))?/gi;

const OPENING = /\b(saldo\s*awal|opening\s*balance|beginning\s*balance|previous\s*balance)\b/i;
const CLOSING = /\b(saldo\s*akhir|closing\s*balance|ending\s*balance)\b/i;
/** Page headers, footers, and summaries end the description of the row above them. */
const NOT_A_DETAIL =
  /^\W*(halaman|page|bersambung|saldo|total|mutasi|tanggal|periode|period|no\.?\s*rek|nomor|rekening|catatan|nama|cabang|mata\s*uang|opening|closing|balance|date)\b/i;
const STATEMENT_WORDS =
  /\b(saldo|mutasi|rekening\s*koran|account\s*statement|e-?statement|opening\s*balance|closing\s*balance)\b/i;
const MAX_DETAIL_LINES = 3;

interface Money {
  text: string;
  value: number;
  direction: Direction | null;
  /** Horizontal centre, when known. */
  x: number | null;
}

function readMoney(line: StatementLine): Money[] {
  const read = (text: string, x: number | null) =>
    [...text.matchAll(MONEY)].flatMap((match): Money[] => {
      const parsed = parseAmount(match[0]);
      if (!parsed) return [];
      const direction = parsed.sign === null ? null : parsed.sign === -1 ? "expense" : "income";
      return [{ text: match[0].trim(), value: parsed.value, direction, x }];
    });
  if (line.cells.length === 0) return read(line.text, null);

  const found: Money[] = [];
  for (const cell of line.cells) {
    const marker = /^(DB|CR|DR|D|K)$/i.exec(cell.text.trim())?.[1];
    const previous = found[found.length - 1];
    if (marker && previous && !previous.direction) {
      previous.direction = /^(CR|K)$/i.test(marker) ? "income" : "expense";
      continue;
    }
    found.push(...read(cell.text, (cell.x0 + cell.x1) / 2));
  }
  return found;
}

interface Columns {
  debit: number;
  credit: number;
  balance: number | null;
}

function findColumns(line: StatementLine): Columns | null {
  const centre = (pattern: RegExp) => {
    const cell = line.cells.find((c) => pattern.test(c.text) && c.text.length < 30);
    return cell ? (cell.x0 + cell.x1) / 2 : null;
  };
  const debit = centre(/\b(debit|debet|keluar|withdrawals?|money\s*out)\b/i);
  const credit = centre(/\b(kredit|credit|masuk|deposits?|money\s*in)\b/i);
  if (debit === null || credit === null || debit === credit) return null;
  return { debit, credit, balance: centre(/\b(saldo|balance)\b/i) };
}

function nearestColumn(x: number, columns: Columns): keyof Columns {
  const distances = (Object.entries(columns) as [keyof Columns, number | null][])
    .filter((entry): entry is [keyof Columns, number] => entry[1] !== null)
    .sort((a, b) => Math.abs(a[1] - x) - Math.abs(b[1] - x));
  return distances[0][0];
}

/** Gives "13/12" its year from the printed period, which may cross new year. */
function resolveDate(text: string, order: DateOrder, period: string[], year: number | null) {
  const own = parseDate(text, { order });
  if (own) return own;
  const [start, end] = period;
  for (const candidate of start && end ? [start, end] : []) {
    const date = parseDate(text, { order, fallbackYear: Number(candidate.slice(0, 4)) });
    if (date && date >= start && date <= end) return date;
  }
  return (year && parseDate(text, { order, fallbackYear: year })) || text;
}

function findPeriod(lines: StatementLine[]): { period: string[]; year: number | null } {
  const head = lines.slice(0, 60).map((l) => l.text);
  for (const text of head) {
    if (!/\b(periode?|period|tanggal|from|dari)\b/i.test(text)) continue;
    const dates = (text.match(new RegExp(DATE, "gi")) ?? [])
      .map((d) => parseDate(d))
      .filter((d): d is string => d !== null)
      .sort();
    if (dates.length >= 2) return { period: [dates[0], dates[dates.length - 1]], year: null };
  }
  const labelled = head.find((t) => /\bperiode?\b/i.test(t) && /\b20\d{2}\b/.test(t));
  const year = /(?<!\d)(20\d{2})(?!\d)/.exec(labelled ?? head.join(" "))?.[1];
  return { period: [], year: year ? Number(year) : null };
}

const lastMoney = (line: StatementLine) => readMoney(line).at(-1)?.text ?? null;

/** Turns the printed lines of a bank statement into transactions, or null when it is not one. */
export function readStatement(lines: StatementLine[]): StatementReading | null {
  const { period, year } = findPeriod(lines);
  const starts = lines.flatMap(({ text }) => ROW_START.exec(text)?.[1] ?? []);
  const order = detectDateOrder(starts);

  const transactions: RawTransaction[] = [];
  const unsure: boolean[] = [];
  let openingText: string | null = null;
  let closingText: string | null = null;
  let columns: Columns | null = null;
  let balance: number | null = null;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    columns = findColumns(line) ?? columns;
    if (OPENING.test(line.text)) {
      openingText ??= lastMoney(line);
      balance ??= openingText ? (parseAmount(openingText)?.value ?? null) : null;
      continue;
    }
    if (CLOSING.test(line.text)) {
      closingText = lastMoney(line) ?? closingText;
      continue;
    }
    const start = ROW_START.exec(line.text);
    if (!start) continue;

    const details: string[] = [];
    let money = readMoney(line);
    for (let next = index + 1; next < lines.length; next += 1) {
      const { text } = lines[next];
      if (ROW_START.test(text) || NOT_A_DETAIL.test(text) || findColumns(lines[next])) break;
      if (money.length === 0) money = readMoney(lines[next]);
      if (details.length < MAX_DETAIL_LINES) details.push(text.replace(MONEY, " "));
    }

    let chosen: Money | undefined;
    let direction: Direction | null = null;
    let rowBalance: number | null = null;
    if (columns && money.some((m) => m.x !== null)) {
      for (const item of money) {
        const column = nearestColumn(item.x ?? 0, columns);
        if (column === "balance") rowBalance = item.value;
        else if (item.value > 0 && !chosen) {
          chosen = item;
          direction = column === "debit" ? "expense" : "income";
        }
      }
    } else if (money.length >= 3 && (money[0].value === 0) !== (money[1].value === 0)) {
      // Debit, credit, balance, with a zero printed in the unused one.
      chosen = money[0].value > 0 ? money[0] : money[1];
      direction = money[0].value > 0 ? "expense" : "income";
      rowBalance = money[money.length - 1].value;
    } else {
      chosen = money.find((m) => m.value > 0);
      direction = chosen?.direction ?? null;
      if (money.length >= 2) rowBalance = money[money.length - 1].value;
    }
    if (!chosen) continue;

    if (!direction && balance !== null && rowBalance !== null) {
      if (rowBalance - balance === chosen.value) direction = "income";
      if (balance - rowBalance === chosen.value) direction = "expense";
    }
    if (rowBalance !== null) balance = rowBalance;
    else if (balance !== null && direction) {
      balance += direction === "income" ? chosen.value : -chosen.value;
    }

    const rest = line.text.slice(start[0].length).replace(MONEY, " ");
    if (!direction) {
      const isDebit = /\b(DB|DR|debit|debet)\b/i.test(rest);
      const isCredit = /\b(CR|kredit|credit)\b/i.test(rest);
      if (isDebit !== isCredit) direction = isDebit ? "expense" : "income";
    }
    transactions.push({
      type: direction ?? "expense",
      merchant: "",
      note: [rest, ...details].join(" ").replace(/\s+/g, " ").trim().slice(0, 160),
      totalText: chosen.text,
      dateText: resolveDate(start[1], order, period, year),
      currency: null,
      accountDigits: null,
      categoryId: null,
      items: [],
      charges: [],
    });
    unsure.push(direction === null);
  }

  const isStatement =
    transactions.length >= 3 ||
    (transactions.length > 0 && lines.some(({ text }) => STATEMENT_WORDS.test(text)));
  if (!isStatement) return null;
  return { raw: { transactions, periodYear: year, openingText, closingText }, unsure };
}
