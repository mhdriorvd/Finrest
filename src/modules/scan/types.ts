import { z } from "zod";

/**
 * What the model returns. Every `...Text` value is copied from the document as printed;
 * code in `parse.ts` turns it into a number or date, never the model.
 */
export interface RawTransaction {
  type: "income" | "expense";
  merchant: string;
  note: string;
  totalText: string;
  dateText: string | null;
  currency: string | null;
  accountDigits: string | null;
  categoryId: string | null;
  items: { name: string; quantity: number; amountText: string; categoryId: string | null }[];
  charges: { label: string; amountText: string; isDiscount: boolean }[];
}

export interface RawScan {
  transactions: RawTransaction[];
  periodYear: number | null;
  openingText: string | null;
  closingText: string | null;
}

const text = z.string().nullish().transform((v) => v?.trim() ?? "");
const nullableText = z
  .string()
  .nullish()
  .transform((v) => v?.trim() || null);

const rawTransactionSchema = z.object({
  type: z.enum(["income", "expense"]),
  merchant: text,
  note: text,
  // A JSON number would turn a printed "10.900" into 10.9, so only strings are accepted.
  totalText: text,
  dateText: nullableText,
  currency: nullableText,
  accountDigits: nullableText,
  categoryId: nullableText,
  items: z
    .array(
      z.object({
        name: text,
        quantity: z.number().positive().nullish().transform((v) => v ?? 1),
        amountText: text,
        categoryId: nullableText,
      })
    )
    .nullish()
    .transform((v) => v ?? []),
  charges: z
    .array(
      z.object({
        label: text,
        amountText: text,
        isDiscount: z.boolean().nullish().transform((v) => v ?? false),
      })
    )
    .nullish()
    .transform((v) => v ?? []),
});

export const rawScanSchema: z.ZodType<RawScan, z.ZodTypeDef, unknown> = z.object({
  transactions: z.array(rawTransactionSchema),
  periodYear: z.number().int().min(2000).max(2100).nullish().catch(null).transform((v) => v ?? null),
  openingText: nullableText,
  closingText: nullableText,
});

export type ScanFlag =
  | "check_amount"
  | "check_date"
  | "total_mismatch"
  | "possible_transfer"
  | "foreign_currency"
  | "possible_duplicate"
  | "needs_check";

export interface ScanItem {
  id: string;
  name: string;
  quantity: number;
  amount: number;
  categoryId: string | null;
}

export interface ScanDraft {
  id: string;
  type: "income" | "expense";
  amount: number | null;
  date: string | null;
  merchant: string;
  note: string;
  categoryId: string | null;
  accountDigits: string | null;
  items: ScanItem[];
  /** Printed tax, service, and discounts together, negative when discounts weigh more. */
  adjustment: number;
  flags: ScanFlag[];
}

export interface ScanResult {
  drafts: ScanDraft[];
  balanceMismatch: boolean;
}

export interface ScanCategory {
  id: string;
  name: string;
  type: "income" | "expense";
  parentName: string | null;
}

export interface OwnAccount {
  id: string;
  accountNumber: string;
  accountHolder: string;
}
