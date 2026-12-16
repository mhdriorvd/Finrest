export type AmountStyle = "dot_thousand" | "comma_thousand" | "unknown";
export type DateOrder = "dmy" | "mdy";

export interface ParsedAmount {
  /** Whole rupiah, never negative. The direction lives in `sign`. */
  value: number;
  sign: -1 | 1 | null;
  ambiguous: boolean;
}

type Separator = "." | ",";

/** Returns the only number in the text, or null when there is none or more than one. */
function extractNumber(text: string): string | null {
  const tokens = text.match(/\d[\d.,]*/g);
  if (!tokens || tokens.length !== 1) return null;
  return tokens[0].replace(/[.,]+$/, "");
}

function thousandSeparatorOf(token: string): Separator | null {
  const lastDot = token.lastIndexOf(".");
  const lastComma = token.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) return lastDot > lastComma ? "," : ".";
  if (lastDot < 0 && lastComma < 0) return null;

  const sep: Separator = lastDot >= 0 ? "." : ",";
  const parts = token.split(sep);
  if (parts.length > 2) return sep;
  if (parts[1].length <= 2) return sep === "." ? "," : ".";
  // A single separator followed by three digits reads as thousands, but is not proof.
  return null;
}

export function detectAmountStyle(values: string[]): AmountStyle {
  let dot = false;
  let comma = false;
  for (const value of values) {
    const token = extractNumber(value);
    const sep = token ? thousandSeparatorOf(token) : null;
    if (sep === ".") dot = true;
    if (sep === ",") comma = true;
  }
  if (dot === comma) return "unknown";
  return dot ? "dot_thousand" : "comma_thousand";
}

function readSign(text: string): -1 | 1 | null {
  if (/^\(.*\)$/.test(text)) return -1;
  const prefix = text.slice(0, text.search(/\d/));
  if (/[-−–]/.test(prefix)) return -1;
  if (prefix.includes("+")) return 1;

  const suffix = text.replace(/^.*\d[.,]*/s, "").trim();
  if (/^[-−–]/.test(suffix) || /\b(db|dr|d|debit|debet)\b/i.test(suffix)) return -1;
  if (/^\+/.test(suffix) || /\b(cr|k|kredit|credit)\b/i.test(suffix)) return 1;
  return null;
}

function hasValidGroups(integerPart: string, sep: Separator): boolean {
  const [first, ...rest] = integerPart.split(sep);
  return rest.length === 0 || (first.length <= 3 && rest.every((group) => group.length === 3));
}

export function parseAmount(text: string, style: AmountStyle = "unknown"): ParsedAmount | null {
  // "10.900,-" is a price ending, not a minus sign.
  const cleaned = text.trim().replace(/([.,])\s*[-–—=]+\s*$/, "");
  const token = extractNumber(cleaned);
  if (!token) return null;

  let integerPart = token;
  let decimalPart = "";
  let ambiguous = false;

  const hasDot = token.includes(".");
  const hasComma = token.includes(",");
  if (hasDot && hasComma) {
    const decimalAt = Math.max(token.lastIndexOf("."), token.lastIndexOf(","));
    const thousand: Separator = token[decimalAt] === "." ? "," : ".";
    integerPart = token.slice(0, decimalAt);
    decimalPart = token.slice(decimalAt + 1);
    ambiguous = integerPart.includes(token[decimalAt]) || !hasValidGroups(integerPart, thousand);
  } else if (hasDot || hasComma) {
    const sep: Separator = hasDot ? "." : ",";
    const parts = token.split(sep);
    const isDecimal =
      parts.length === 2 && (parts[1].length <= 2 || parts[0].length > 3 || parts[0] === "0");
    if (isDecimal) {
      [integerPart, decimalPart] = parts;
    } else {
      const columnThousand =
        style === "dot_thousand" ? "." : style === "comma_thousand" ? "," : null;
      ambiguous =
        !hasValidGroups(token, sep) || (columnThousand !== null && columnThousand !== sep);
    }
  }

  const value = Math.round(Number(`${integerPart.replace(/[.,]/g, "")}.${decimalPart || "0"}`));
  if (!Number.isSafeInteger(value)) return null;
  return { value, sign: readSign(cleaned), ambiguous };
}

const MONTHS: Record<string, number> = {
  jan: 1, januari: 1, january: 1,
  feb: 2, februari: 2, february: 2, peb: 2, pebruari: 2,
  mar: 3, mrt: 3, maret: 3, march: 3,
  apr: 4, april: 4,
  mei: 5, may: 5,
  jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7,
  agu: 8, ags: 8, agt: 8, agust: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10,
  nov: 11, nop: 11, november: 11, nopember: 11,
  des: 12, desember: 12, dec: 12, december: 12,
};

const DAY_MONTH_YEAR = /(?<!\d)(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?!\d)/;

function toIso(year: number, month: number, day: number): string | null {
  const fullYear = year < 100 ? 2000 + year : year;
  const date = new Date(Date.UTC(fullYear, month - 1, day));
  if (
    date.getUTCFullYear() !== fullYear ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

export function detectDateOrder(values: string[]): DateOrder {
  let firstOverTwelve = false;
  let secondOverTwelve = false;
  for (const value of values) {
    const match = DAY_MONTH_YEAR.exec(value);
    if (!match) continue;
    if (Number(match[1]) > 12) firstOverTwelve = true;
    if (Number(match[2]) > 12) secondOverTwelve = true;
  }
  return secondOverTwelve && !firstOverTwelve ? "mdy" : "dmy";
}

export function parseDate(
  text: string,
  opts: { order?: DateOrder; fallbackYear?: number } = {}
): string | null {
  const { order = "dmy", fallbackYear } = opts;

  const iso = /(?<!\d)(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?!\d)/.exec(text);
  if (iso) return toIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  // Day before month name. The year must not be the start of a clock time such as "22:42".
  for (const m of text.matchAll(
    /(?<!\d)(\d{1,2})[\s./-]*([a-z]{3,})(?:[\s.,'/-]*(\d{4}|\d{2})(?![\d:]|\.\d))?/gi
  )) {
    const month = MONTHS[m[2].toLowerCase()];
    const year = m[3] ? Number(m[3]) : fallbackYear;
    if (month && year !== undefined) return toIso(year, month, Number(m[1]));
  }

  for (const m of text.matchAll(
    /([a-z]{3,})[\s.]*(\d{1,2})(?!\d)(?:\s*,?\s*(\d{4})(?!\d))?/gi
  )) {
    const month = MONTHS[m[1].toLowerCase()];
    const year = m[3] ? Number(m[3]) : fallbackYear;
    if (month && year !== undefined) return toIso(year, month, Number(m[2]));
  }

  const full = DAY_MONTH_YEAR.exec(text);
  if (full) {
    const [first, second, year] = [Number(full[1]), Number(full[2]), Number(full[3])];
    return order === "mdy" ? toIso(year, first, second) : toIso(year, second, first);
  }

  const short = /(?<![\d/-])(\d{1,2})[/-](\d{1,2})(?![\d/-])/.exec(text);
  if (short && fallbackYear !== undefined) {
    const [first, second] = [Number(short[1]), Number(short[2])];
    return order === "mdy"
      ? toIso(fallbackYear, first, second)
      : toIso(fallbackYear, second, first);
  }
  return null;
}

export function isSuspiciousDate(iso: string, todayIso: string): boolean {
  return iso > todayIso;
}
