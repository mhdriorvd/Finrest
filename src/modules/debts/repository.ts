import { z } from "zod";
import { AppError } from "@/src/lib/api/http";
import type { InterestType } from "@/src/lib/finance/debt-engine";
import { getAccountById } from "@/src/modules/accounts/repository";

export const DEBT_TYPES = [
  "credit_card",
  "paylater",
  "kta",
  "kpr",
  "vehicle",
  "personal",
  "other",
] as const;

export const createDebtSchema = z.object({
  name: z.string().trim().min(2, "Nama hutang minimal 2 karakter.").max(80),
  creditor: z.string().trim().min(2, "Nama kreditor wajib diisi.").max(80),
  debtType: z.enum(DEBT_TYPES).default("other"),
  principalAmount: z.number().int().positive("Pokok hutang harus lebih dari 0."),
  remainingAmount: z.number().int().min(0).optional(),
  annualInterestRate: z.number().min(0).max(200).default(0),
  interestType: z.enum(["effective", "flat", "zero"]).default("effective"),
  minimumPayment: z.number().int().positive("Cicilan minimum harus lebih dari 0."),
  dueDay: z.number().int().min(1).max(31).default(1),
  defaultSourceAccountId: z.string().nullable().optional(),
  paymentBankName: z.string().trim().max(60).default(""),
  paymentAccountNumber: z.string().trim().max(40).default(""),
  customPriority: z.number().int().min(1).max(999).default(99),
});

export const updateDebtSchema = createDebtSchema.partial().extend({
  status: z.enum(["active", "paid_off"]).optional(),
});

export const payDebtSchema = z.object({
  sourceAccountId: z.string().min(1, "Pilih rekening sumber pembayaran."),
  amount: z.number().int().positive("Nominal pembayaran harus lebih dari 0."),
  interestAmount: z.number().int().min(0).default(0),
  adminFee: z.number().int().min(0).default(0),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD."),
  note: z.string().trim().max(200).default(""),
});

export interface DebtRecord {
  id: string;
  userId: string;
  name: string;
  creditor: string;
  debtType: (typeof DEBT_TYPES)[number];
  principalAmount: number;
  remainingAmount: number;
  annualInterestRate: number;
  interestType: InterestType;
  minimumPayment: number;
  dueDay: number;
  defaultSourceAccountId: string | null;
  paymentBankName: string;
  paymentAccountNumber: string;
  customPriority: number;
  status: "active" | "paid_off";
  progressPercent: number;
  createdAt: string;
}

interface DebtRow {
  id: string;
  user_id: string;
  name: string;
  creditor: string;
  debt_type: string;
  principal_amount: number;
  remaining_amount: number;
  annual_interest_rate: number;
  interest_type: string;
  minimum_payment: number;
  due_day: number;
  default_source_account_id: string | null;
  payment_bank_name: string;
  payment_account_number: string;
  custom_priority: number;
  status: string;
  created_at: string;
}

function mapDebtRow(row: DebtRow): DebtRecord {
  const principal = Number(row.principal_amount);
  const remaining = Number(row.remaining_amount);
  const paid = Math.max(0, principal - remaining);
  const progressPercent = principal > 0 ? Math.min(100, Math.round((paid / principal) * 100)) : 100;

  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    creditor: row.creditor,
    debtType: row.debt_type as DebtRecord["debtType"],
    principalAmount: principal,
    remainingAmount: remaining,
    annualInterestRate: Number(row.annual_interest_rate),
    interestType: row.interest_type as InterestType,
    minimumPayment: Number(row.minimum_payment),
    dueDay: Number(row.due_day),
    defaultSourceAccountId: row.default_source_account_id,
    paymentBankName: row.payment_bank_name,
    paymentAccountNumber: row.payment_account_number,
    customPriority: Number(row.custom_priority),
    status: row.status as "active" | "paid_off",
    progressPercent,
    createdAt: row.created_at,
  };
}

export async function listDebts(d1: D1Database, userId: string): Promise<DebtRecord[]> {
  const { results } = await d1
    .prepare(
      `SELECT * FROM debts
       WHERE user_id = ?
       ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END,
                custom_priority ASC,
                annual_interest_rate DESC,
                created_at ASC`
    )
    .bind(userId)
    .all<DebtRow>();

  return results.map(mapDebtRow);
}

export async function getDebtById(
  d1: D1Database,
  userId: string,
  debtId: string
): Promise<DebtRecord | null> {
  const row = await d1
    .prepare("SELECT * FROM debts WHERE id = ? AND user_id = ?")
    .bind(debtId, userId)
    .first<DebtRow>();
  return row ? mapDebtRow(row) : null;
}

export async function createDebt(
  d1: D1Database,
  userId: string,
  input: z.infer<typeof createDebtSchema>
): Promise<DebtRecord> {
  if (input.defaultSourceAccountId) {
    const acc = await getAccountById(d1, userId, input.defaultSourceAccountId);
    if (!acc) {
      throw new AppError("Rekening sumber pembayaran tidak ditemukan.", 404);
    }
  }

  const remaining = input.remainingAmount ?? input.principalAmount;
  const interestRate = input.interestType === "zero" ? 0 : input.annualInterestRate;
  const status = remaining === 0 ? "paid_off" : "active";
  const nowIso = new Date().toISOString();
  const id = crypto.randomUUID();

  await d1
    .prepare(
      `INSERT INTO debts (
         id, user_id, name, creditor, debt_type, principal_amount, remaining_amount,
         annual_interest_rate, interest_type, minimum_payment, due_day,
         default_source_account_id, payment_bank_name, payment_account_number,
         custom_priority, status, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      userId,
      input.name,
      input.creditor,
      input.debtType,
      input.principalAmount,
      remaining,
      interestRate,
      input.interestType,
      input.minimumPayment,
      input.dueDay,
      input.defaultSourceAccountId ?? null,
      input.paymentBankName,
      input.paymentAccountNumber,
      input.customPriority,
      status,
      nowIso,
      nowIso
    )
    .run();

  const created = await getDebtById(d1, userId, id);
  if (!created) {
    throw new AppError("Gagal menyimpan hutang.", 500);
  }
  return created;
}

export async function updateDebt(
  d1: D1Database,
  userId: string,
  debtId: string,
  input: z.infer<typeof updateDebtSchema>
): Promise<DebtRecord> {
  const existing = await getDebtById(d1, userId, debtId);
  if (!existing) {
    throw new AppError("Data hutang tidak ditemukan.", 404);
  }

  if (input.defaultSourceAccountId) {
    const acc = await getAccountById(d1, userId, input.defaultSourceAccountId);
    if (!acc) {
      throw new AppError("Rekening sumber pembayaran tidak ditemukan.", 404);
    }
  }

  const nextInterestType = input.interestType ?? existing.interestType;
  const nextRate =
    nextInterestType === "zero"
      ? 0
      : (input.annualInterestRate ?? existing.annualInterestRate);
  const nextRemaining = input.remainingAmount ?? existing.remainingAmount;
  const nextStatus = input.status ?? (nextRemaining === 0 ? "paid_off" : "active");
  const nowIso = new Date().toISOString();

  await d1
    .prepare(
      `UPDATE debts
       SET name = ?, creditor = ?, debt_type = ?, principal_amount = ?, remaining_amount = ?,
           annual_interest_rate = ?, interest_type = ?, minimum_payment = ?, due_day = ?,
           default_source_account_id = ?, payment_bank_name = ?, payment_account_number = ?,
           custom_priority = ?, status = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`
    )
    .bind(
      input.name ?? existing.name,
      input.creditor ?? existing.creditor,
      input.debtType ?? existing.debtType,
      input.principalAmount ?? existing.principalAmount,
      nextRemaining,
      nextRate,
      nextInterestType,
      input.minimumPayment ?? existing.minimumPayment,
      input.dueDay ?? existing.dueDay,
      input.defaultSourceAccountId !== undefined
        ? input.defaultSourceAccountId
        : existing.defaultSourceAccountId,
      input.paymentBankName ?? existing.paymentBankName,
      input.paymentAccountNumber ?? existing.paymentAccountNumber,
      input.customPriority ?? existing.customPriority,
      nextStatus,
      nowIso,
      debtId,
      userId
    )
    .run();

  const updated = await getDebtById(d1, userId, debtId);
  if (!updated) {
    throw new AppError("Data hutang tidak ditemukan.", 404);
  }
  return updated;
}

export async function deleteDebt(
  d1: D1Database,
  userId: string,
  debtId: string
): Promise<void> {
  const res = await d1
    .prepare("DELETE FROM debts WHERE id = ? AND user_id = ?")
    .bind(debtId, userId)
    .run();

  if (Number(res.meta.changes ?? 0) === 0) {
    throw new AppError("Data hutang tidak ditemukan.", 404);
  }
}

export async function recordDebtPayment(
  d1: D1Database,
  userId: string,
  debtId: string,
  input: z.infer<typeof payDebtSchema>
): Promise<{ transactionId: string; remainingAmount: number; status: "active" | "paid_off" }> {
  const [debt, sourceAccount] = await Promise.all([
    getDebtById(d1, userId, debtId),
    getAccountById(d1, userId, input.sourceAccountId),
  ]);

  if (!debt) {
    throw new AppError("Data hutang tidak ditemukan.", 404);
  }
  if (!sourceAccount) {
    throw new AppError("Rekening sumber pembayaran tidak ditemukan.", 404);
  }
  if (debt.remainingAmount <= 0) {
    throw new AppError("Hutang ini sudah lunas.", 400);
  }

  const debtCat = await d1
    .prepare(
      "SELECT id FROM categories WHERE user_id = ? AND type = 'expense' AND name IN ('Loans', 'Cicilan Hutang') LIMIT 1"
    )
    .bind(userId)
    .first<{ id: string }>();

  const principalPaid = Math.max(0, input.amount - input.interestAmount);
  const nextRemaining = Math.max(0, debt.remainingAmount - principalPaid);
  const nextStatus: "active" | "paid_off" = nextRemaining === 0 ? "paid_off" : "active";
  const txId = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  await d1.batch([
    d1
      .prepare(
        `INSERT INTO transactions (
           id, user_id, type, amount, admin_fee, interest_amount, date,
           account_id, destination_account_id, category_id, debt_id, savings_goal_id,
           recurring_id, note, tags_json, created_at, updated_at
         ) VALUES (?, ?, 'debt_payment', ?, ?, ?, ?, ?, NULL, ?, ?, NULL, NULL, ?, '[]', ?, ?)`
      )
      .bind(
        txId,
        userId,
        input.amount,
        input.adminFee,
        input.interestAmount,
        input.date,
        sourceAccount.id,
        debtCat?.id ?? null,
        debt.id,
        input.note || `Cicilan ${debt.name}`,
        nowIso,
        nowIso
      ),
    d1
      .prepare(
        "UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ? AND user_id = ?"
      )
      .bind(input.amount + input.adminFee, nowIso, sourceAccount.id, userId),
    d1
      .prepare(
        "UPDATE debts SET remaining_amount = ?, status = ?, updated_at = ? WHERE id = ? AND user_id = ?"
      )
      .bind(nextRemaining, nextStatus, nowIso, debt.id, userId),
  ]);

  return {
    transactionId: txId,
    remainingAmount: nextRemaining,
    status: nextStatus,
  };
}
