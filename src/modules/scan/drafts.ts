import { guessCategoryId } from "./categorize";
import {
  detectAmountStyle,
  detectDateOrder,
  isSuspiciousDate,
  parseAmount,
  parseDate,
  type AmountStyle,
} from "./parse";
import type { ReceiptReading } from "./receipt-text";
import type { StatementReading } from "./statement-text";
import type {
  OwnAccount,
  RawScan,
  RawTransaction,
  ScanCategory,
  ScanDraft,
  ScanFlag,
  ScanItem,
  ScanResult,
} from "./types";

export interface DraftContext {
  categories: ScanCategory[];
  accounts: OwnAccount[];
  todayIso: string;
}

const TRANSFER_WORDS = /\b(trsf|transfer|trf|bi-?fast)\b/i;
const RUPIAH = /^(idr|rp\.?|rupiah)$/i;
/** Decimals printed on a receipt can leave the item sum one rupiah away from the total. */
export const ROUNDING_TOLERANCE = 1;

export function isOwnTransfer(text: string, accounts: OwnAccount[]): boolean {
  if (!TRANSFER_WORDS.test(text)) return false;
  const joinedDigits = text.replace(/(?<=\d)[\s.-]+(?=\d)/g, "");
  const upper = text.toUpperCase();
  return accounts.some((account) => {
    const digits = account.accountNumber.replace(/\D/g, "");
    const holder = account.accountHolder.trim().toUpperCase();
    return (
      (digits.length >= 6 && joinedDigits.includes(digits)) ||
      (holder.length >= 4 && upper.includes(holder))
    );
  });
}

function validCategoryId(
  id: string | null,
  type: "income" | "expense",
  categories: ScanCategory[]
): string | null {
  return categories.some((c) => c.id === id && c.type === type) ? id : null;
}

function buildDraft(
  raw: RawTransaction,
  ctx: DraftContext,
  style: AmountStyle,
  dateOpts: { order: "dmy" | "mdy"; fallbackYear?: number }
): ScanDraft {
  const flags: ScanFlag[] = [];

  const isForeign = raw.currency !== null && !RUPIAH.test(raw.currency);
  const total = parseAmount(raw.totalText, style);
  let amount: number | null = null;
  if (isForeign) {
    flags.push("foreign_currency");
  } else if (!total || total.value === 0) {
    flags.push("check_amount");
  } else {
    amount = total.value;
    if (total.ambiguous) flags.push("check_amount");
  }

  let date = raw.dateText ? parseDate(raw.dateText, dateOpts) : null;
  if (!date) {
    date = ctx.todayIso;
    flags.push("check_date");
  } else if (isSuspiciousDate(date, ctx.todayIso)) {
    flags.push("check_date");
  }

  let unreadable = false;
  const signedAmount = (text: string): number => {
    const parsed = parseAmount(text, style);
    if (!parsed) {
      unreadable = true;
      return 0;
    }
    return parsed.sign === -1 ? -parsed.value : parsed.value;
  };
  const items: ScanItem[] = raw.items.map((item) => ({
    id: crypto.randomUUID(),
    name: item.name,
    quantity: item.quantity,
    amount: signedAmount(item.amountText),
    categoryId:
      validCategoryId(item.categoryId, raw.type, ctx.categories) ??
      guessCategoryId(item.name, raw.type, ctx.categories),
  }));
  const adjustment = raw.charges.reduce((sum, charge) => {
    const value = signedAmount(charge.amountText);
    return sum + (charge.isDiscount ? -Math.abs(value) : value);
  }, 0);
  if (amount !== null && items.length > 0) {
    const itemSum = items.reduce((sum, item) => sum + item.amount, 0);
    if (unreadable || Math.abs(itemSum + adjustment - amount) > ROUNDING_TOLERANCE) {
      flags.push("total_mismatch");
    }
  }

  if (isOwnTransfer(`${raw.merchant} ${raw.note}`, ctx.accounts)) flags.push("possible_transfer");

  return {
    id: crypto.randomUUID(),
    type: raw.type,
    amount,
    date,
    merchant: raw.merchant,
    note: raw.note,
    categoryId:
      validCategoryId(raw.categoryId, raw.type, ctx.categories) ??
      guessCategoryId(`${raw.merchant} ${raw.note}`, raw.type, ctx.categories),
    accountDigits: raw.accountDigits?.replace(/\D/g, "") || null,
    items,
    adjustment,
    flags,
  };
}

/** True when the printed balances prove that a row is missing or misread. */
function hasBalanceMismatch(raw: RawScan, drafts: ScanDraft[], style: AmountStyle): boolean {
  const opening = raw.openingText ? parseAmount(raw.openingText, style) : null;
  const closing = raw.closingText ? parseAmount(raw.closingText, style) : null;
  if (!opening || !closing) return false;
  const signed = ({ value, sign }: { value: number; sign: -1 | 1 | null }) =>
    sign === -1 ? -value : value;
  const change = drafts.reduce(
    (sum, d) => sum + (d.type === "income" ? 1 : -1) * (d.amount ?? 0),
    0
  );
  // Each row may have lost half a rupiah to rounding.
  return Math.abs(signed(opening) + change - signed(closing)) > Math.max(1, drafts.length / 2);
}

export function buildDrafts(raw: RawScan, ctx: DraftContext): ScanResult {
  const style = detectAmountStyle(
    raw.transactions.flatMap((t) => [t.totalText, ...t.items.map((item) => item.amountText)])
  );
  const order = detectDateOrder(raw.transactions.map((t) => t.dateText ?? ""));
  const dateOpts = { order, fallbackYear: raw.periodYear ?? undefined };
  const drafts = raw.transactions.map((t) => buildDraft(t, ctx, style, dateOpts));
  return { drafts, balanceMismatch: hasBalanceMismatch(raw, drafts, style) };
}

export function buildStatementResult(reading: StatementReading, ctx: DraftContext): ScanResult {
  const result = buildDrafts(reading.raw, ctx);
  result.drafts.forEach((draft, index) => {
    if (reading.unsure[index]) draft.flags.push("needs_check");
  });
  return result;
}

/** A single receipt read by on-device OCR. An unconfirmed total always carries a warning. */
export function buildReceiptDraft(reading: ReceiptReading, ctx: DraftContext): ScanDraft {
  const [draft] = buildDrafts(
    { transactions: [reading.transaction], periodYear: null, openingText: null, closingText: null },
    ctx
  ).drafts;
  if (!reading.totalConfirmed && draft.amount !== null && !draft.flags.includes("check_amount")) {
    draft.flags.unshift("check_amount");
  }
  return draft;
}
