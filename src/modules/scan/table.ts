import { formatShortCategory } from "@/src/lib/format/category";
import { buildDrafts, type DraftContext } from "./drafts";
import { parseAmount, parseDate } from "./parse";
import type { RawTransaction, ScanResult } from "./types";

export interface ColumnMap {
  /** Index of the header row, or -1 when the data starts at the first row. */
  headerRow: number;
  date: number;
  note: number[];
  amount: number | null;
  debit: number | null;
  credit: number | null;
  type: number | null;
  category: number | null;
}

type Direction = "income" | "expense";

const HEADER = {
  date: /^(tanggal|tgl|date|waktu|time)\b|\b(tanggal|tgl|date)$/i,
  debit: /\b(debit|debet|db|keluar|pengeluaran|withdrawals?|money\s*out)\b/i,
  credit: /\b(kredit|credit|cr|masuk|pemasukan|deposits?|money\s*in)\b/i,
  type: /^(tipe|type|jenis|arah|d\s*\/\s*k|d\s*\/\s*c)\b/i,
  category: /^(kategori|category)\b/i,
  ignored: /\b(saldo|balance|fee|biaya|rekening|account|cabang|branch|no|nomor|ref\w*)\b/i,
  amount: /\b(jumlah|nominal|amount|nilai|mutasi|harga|total)\b/i,
  note: /\b(keterangan|deskripsi|description|uraian|catatan|notes?|remarks?|berita|detail|rincian|transaksi|transaction|merchant|nama|name|item|barang)\b/i,
};

const IN_WORDS = /\b(income|masuk|pemasukan|kredit|credit|cr|k|in)\b/i;
const OUT_WORDS = /\b(expense|keluar|pengeluaran|debit|debet|db|dr|d|out)\b/i;
const BALANCE_ROW =
  /\b(saldo\s*(awal|akhir)|(opening|closing|beginning|ending|previous)\s*balance)\b/i;
const TOTAL_ROW = /^(grand\s*|sub\s*)?(total|jumlah)(\s*(mutasi|debit|debet|kredit|credit))?\W*$/i;
/** Footers such as "Mutasi Debet" have no date of their own. */
const FOOTER_ROW = /^\W*(saldo|total|jumlah|mutasi|kredit|credit|debit|debet|balance)\b/i;
const EMPTY_AMOUNT = /^\W*(0+([.,]0+)?)?\W*$/;

const cellOf = (row: string[], index: number | null) =>
  index === null ? "" : (row[index] ?? "").trim();

function directionOf(text: string): Direction | null {
  const isIn = IN_WORDS.test(text);
  return isIn === OUT_WORDS.test(text) ? null : isIn ? "income" : "expense";
}

function mapHeader(row: string[], headerRow: number): ColumnMap | null {
  const map: ColumnMap = {
    headerRow, date: -1, note: [], amount: null, debit: null, credit: null, type: null, category: null,
  };
  row.forEach((cell, index) => {
    const text = cell.trim();
    if (!text) return;
    const isDebit = HEADER.debit.test(text);
    const isCredit = HEADER.credit.test(text);
    if (map.date < 0 && HEADER.date.test(text)) map.date = index;
    else if ((isDebit && isCredit) || HEADER.type.test(text)) map.type ??= index;
    else if (isDebit) map.debit ??= index;
    else if (isCredit) map.credit ??= index;
    else if (HEADER.category.test(text)) map.category ??= index;
    else if (HEADER.ignored.test(text)) return;
    else if (HEADER.amount.test(text)) map.amount ??= index;
    else if (HEADER.note.test(text)) map.note.push(index);
  });
  const hasAmount = map.amount !== null || map.debit !== null || map.credit !== null;
  return map.date >= 0 && hasAmount ? map : null;
}

/** Share of filled cells in a column that pass the test. */
function share(rows: string[][], column: number, test: (cell: string) => boolean): number {
  const cells = rows.map((row) => cellOf(row, column)).filter(Boolean);
  return cells.length === 0 ? 0 : cells.filter(test).length / cells.length;
}

const isDirectionCell = (cell: string) => cell.length <= 12 && directionOf(cell) !== null;
const isDateCell = (cell: string) => parseDate(cell, { fallbackYear: 2024 }) !== null;

/** Finds the columns from their names, or from their contents when there is no header. */
export function detectColumns(rows: string[][]): ColumnMap | null {
  for (let index = 0; index < Math.min(rows.length, 30); index += 1) {
    const map = mapHeader(rows[index], index);
    if (!map) continue;
    const body = rows.slice(index + 1, index + 101);
    const width = Math.max(...rows.slice(index).map((row) => row.length));
    const unnamed = Array.from({ length: width }, (_, i) => i).filter(
      (i) => !cellOf(rows[index], i)
    );
    if (map.type === null && map.amount !== null) {
      // Bank exports often leave the DB/CR column without a name.
      map.type = unnamed.find((i) => share(body, i, isDirectionCell) >= 0.8) ?? null;
    }
    return map;
  }

  const sample = rows.slice(0, 100);
  const columns = Array.from(
    { length: Math.max(0, ...sample.map((row) => row.length)) },
    (_, i) => i
  );
  const date = columns.find((i) => share(sample, i, isDateCell) >= 0.6);
  if (date === undefined) return null;
  const rest = columns.filter((i) => i !== date);
  const type = rest.find((i) => share(sample, i, isDirectionCell) >= 0.8) ?? null;
  const amounts = rest.filter(
    (i) => i !== type && share(sample, i, (c) => /\d/.test(c) && /^[\s\d.,()+\-a-z]*$/i.test(c) && parseAmount(c) !== null && !/[a-z]{4,}/i.test(c)) >= 0.8
  );
  // Two number columns could be an amount and a balance: the person decides.
  if (amounts.length !== 1) return null;
  const note = rest.filter(
    (i) => i !== type && i !== amounts[0] && share(sample, i, (c) => /[a-z]{3,}/i.test(c)) >= 0.5
  );
  return { headerRow: -1, date, note, amount: amounts[0], debit: null, credit: null, type, category: null };
}

/** A year printed above the table, used for dates such as "13/12". */
function findYear(rows: string[][]): number | null {
  for (const row of rows) {
    const year = /(?<!\d)(20\d{2})(?!\d)/.exec(row.join(" "))?.[1];
    if (year) return Number(year);
  }
  return null;
}

export function tableToDrafts(rows: string[][], map: ColumnMap, ctx: DraftContext): ScanResult {
  const body = rows.slice(map.headerRow + 1);
  const isSigned =
    map.amount !== null &&
    body.some((row) => parseAmount(cellOf(row, map.amount))?.sign === -1);

  const transactions: RawTransaction[] = [];
  const unsure: boolean[] = [];
  for (const row of body) {
    const dateText = cellOf(row, map.date).replace(/^'/, "");
    const note = map.note.map((i) => cellOf(row, i)).filter(Boolean).join(" ");
    const firstText = row.find((cell) => cell.trim())?.trim() ?? "";
    if (BALANCE_ROW.test(row.join(" ")) || TOTAL_ROW.test(note || firstText)) continue;

    const debitText = cellOf(row, map.debit);
    const creditText = cellOf(row, map.credit);
    const hasDebit = !EMPTY_AMOUNT.test(debitText);
    const hasCredit = !EMPTY_AMOUNT.test(creditText);
    const totalText = hasDebit ? debitText : hasCredit ? creditText : cellOf(row, map.amount);

    const hasDate = isDateCell(dateText);
    const amount = parseAmount(totalText);
    if (!hasDate && (!amount || amount.value === 0 || FOOTER_ROW.test(firstText))) continue;

    const typeText = cellOf(row, map.type);
    let direction: Direction | null = null;
    if (hasDebit !== hasCredit) direction = hasDebit ? "expense" : "income";
    else if (!hasDebit) {
      direction = directionOf(typeText);
      if (!direction && amount?.sign) direction = amount.sign === -1 ? "expense" : "income";
      if (!direction && isSigned && amount) direction = "income";
    }

    const type = direction ?? "expense";
    const categoryName = cellOf(row, map.category).toLowerCase();
    transactions.push({
      type,
      merchant: "",
      note,
      totalText,
      dateText: dateText || null,
      currency: null,
      accountDigits: null,
      categoryId:
        (categoryName &&
          ctx.categories.find(
            (c) =>
              c.type === type &&
              [c.name, formatShortCategory(c.name)].some((n) => n.toLowerCase() === categoryName)
          )?.id) ||
        null,
      items: [],
      charges: [],
    });
    unsure.push(direction === null);
  }

  const result = buildDrafts(
    {
      transactions,
      periodYear: findYear(rows.slice(0, Math.max(0, map.headerRow))),
      openingText: null,
      closingText: null,
    },
    ctx
  );
  result.drafts.forEach((draft, index) => {
    if (unsure[index]) draft.flags.push("needs_check");
  });
  return result;
}
