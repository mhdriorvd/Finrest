import { z } from "zod";
import { AppError } from "@/src/lib/api/http";
import { getAccountById } from "@/src/modules/accounts/repository";

export const TRANSACTION_TYPES = [
  "income",
  "expense",
  "transfer",
  "debt_payment",
  "saving_contribution",
] as const;

export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter.").max(60),
  type: z.enum(["income", "expense"]),
  isEssential: z.boolean().default(false),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).default("#065F46"),
});

export const createTransactionSchema = z.object({
  type: z.enum(TRANSACTION_TYPES),
  amount: z.number().int().positive("Nominal transaksi harus lebih dari 0."),
  adminFee: z.number().int().min(0).default(0),
  interestAmount: z.number().int().min(0).default(0),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD."),
  accountId: z.string().min(1, "Pilih rekening."),
  destinationAccountId: z.string().nullable().optional(),
  categoryId: z.string().nullable().optional(),
  debtId: z.string().nullable().optional(),
  savingsGoalId: z.string().nullable().optional(),
  recurringId: z.string().nullable().optional(),
  note: z.string().trim().max(240).default(""),
  tags: z.array(z.string().trim().max(30)).max(5).default([]),
});

export const updateTransactionSchema = z.object({
  amount: z.number().int().positive("Nominal transaksi harus lebih dari 0.").optional(),
  adminFee: z.number().int().min(0).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  accountId: z.string().min(1).optional(),
  categoryId: z.string().nullable().optional(),
  note: z.string().trim().max(240).optional(),
});

export interface CategoryRecord {
  id: string;
  userId: string;
  name: string;
  type: "income" | "expense";
  isEssential: boolean;
  color: string;
  isDefault: boolean;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  adminFee: number;
  interestAmount: number;
  date: string;
  accountId: string;
  accountName: string;
  accountBankName: string;
  destinationAccountId: string | null;
  destinationAccountName: string | null;
  destinationBankName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  debtId: string | null;
  savingsGoalId: string | null;
  note: string;
  tags: string[];
  createdAt: string;
}

export interface TransactionListResult {
  transactions: TransactionRecord[];
  summary: {
    totalIncome: number;
    totalExpense: number;
    netCashflow: number;
    savingsRatePercent: number;
  };
}

interface RawTxRow {
  id: string;
  user_id: string;
  type: string;
  amount: number;
  admin_fee: number;
  interest_amount: number;
  date: string;
  account_id: string;
  account_name: string;
  account_bank_name: string;
  destination_account_id: string | null;
  destination_account_name: string | null;
  destination_bank_name: string | null;
  category_id: string | null;
  category_name: string | null;
  category_color: string | null;
  debt_id: string | null;
  savings_goal_id: string | null;
  note: string;
  tags_json: string;
  created_at: string;
}

function mapTxRow(row: RawTxRow): TransactionRecord {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(row.tags_json);
    if (Array.isArray(parsed)) {
      tags = parsed.filter((v): v is string => typeof v === "string");
    }
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type as TransactionType,
    amount: Number(row.amount),
    adminFee: Number(row.admin_fee),
    interestAmount: Number(row.interest_amount),
    date: row.date,
    accountId: row.account_id,
    accountName: row.account_name,
    accountBankName: row.account_bank_name,
    destinationAccountId: row.destination_account_id,
    destinationAccountName: row.destination_account_name,
    destinationBankName: row.destination_bank_name ?? null,
    categoryId: row.category_id,
    categoryName: row.category_name,
    categoryColor: row.category_color,
    debtId: row.debt_id,
    savingsGoalId: row.savings_goal_id,
    note: row.note,
    tags,
    createdAt: row.created_at,
  };
}

export async function listCategories(d1: D1Database, userId: string): Promise<CategoryRecord[]> {
  const { results } = await d1
    .prepare(
      `SELECT id, user_id, name, type, is_essential, color, is_default
       FROM categories
       WHERE user_id = ?
       ORDER BY type ASC, is_essential DESC, name ASC`
    )
    .bind(userId)
    .all<{
      id: string;
      user_id: string;
      name: string;
      type: string;
      is_essential: number;
      color: string;
      is_default: number;
    }>();

  return results.map((r) => ({
    id: r.id,
    userId: r.user_id,
    name: r.name,
    type: r.type as "income" | "expense",
    isEssential: Boolean(r.is_essential),
    color: r.color,
    isDefault: Boolean(r.is_default),
  }));
}

export async function createCategory(
  d1: D1Database,
  userId: string,
  input: z.infer<typeof createCategorySchema>
): Promise<CategoryRecord> {
  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  await d1
    .prepare(
      `INSERT INTO categories (id, user_id, name, type, is_essential, color, is_default, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
    )
    .bind(id, userId, input.name, input.type, input.isEssential ? 1 : 0, input.color, nowIso)
    .run();

  return {
    id,
    userId,
    name: input.name,
    type: input.type,
    isEssential: input.isEssential,
    color: input.color,
    isDefault: false,
  };
}

export async function deleteCategory(
  d1: D1Database,
  userId: string,
  categoryId: string
): Promise<void> {
  const existing = await d1
    .prepare("SELECT id FROM categories WHERE id = ? AND user_id = ?")
    .bind(categoryId, userId)
    .first<{ id: string }>();

  if (!existing) {
    throw new AppError("Kategori tidak ditemukan.", 404);
  }
  await d1
    .prepare("DELETE FROM categories WHERE id = ? AND user_id = ?")
    .bind(categoryId, userId)
    .run();
}

export async function listTransactions(
  d1: D1Database,
  userId: string,
  filters: {
    fromDate?: string;
    toDate?: string;
    accountId?: string;
    type?: TransactionType;
    categoryId?: string;
    search?: string;
    limit?: number;
  } = {}
): Promise<TransactionListResult> {
  const where: string[] = ["t.user_id = ?"];
  const params: (string | number)[] = [userId];

  if (filters.fromDate) {
    where.push("t.date >= ?");
    params.push(filters.fromDate);
  }
  if (filters.toDate) {
    where.push("t.date <= ?");
    params.push(filters.toDate);
  }
  if (filters.accountId) {
    where.push("(t.account_id = ? OR t.destination_account_id = ?)");
    params.push(filters.accountId, filters.accountId);
  }
  if (filters.type) {
    where.push("t.type = ?");
    params.push(filters.type);
  }
  if (filters.categoryId) {
    where.push("t.category_id = ?");
    params.push(filters.categoryId);
  }
  if (filters.search && filters.search.trim().length > 0) {
    where.push("(LOWER(t.note) LIKE ? OR LOWER(COALESCE(c.name, '')) LIKE ?)");
    const term = `%${filters.search.trim().toLowerCase()}%`;
    params.push(term, term);
  }

  const limit = Math.min(500, Math.max(1, filters.limit ?? 200));
  params.push(limit);

  const { results } = await d1
    .prepare(
      `SELECT
         t.*,
         a.name AS account_name,
         a.bank_name AS account_bank_name,
         da.name AS destination_account_name,
         da.bank_name AS destination_bank_name,
         c.name AS category_name,
         c.color AS category_color
       FROM transactions t
       INNER JOIN accounts a ON a.id = t.account_id
       LEFT JOIN accounts da ON da.id = t.destination_account_id
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE ${where.join(" AND ")}
       ORDER BY t.date DESC, t.created_at DESC
       LIMIT ?`
    )
    .bind(...params)
    .all<RawTxRow>();

  const transactions = results.map(mapTxRow);

  let totalIncome = 0;
  let totalExpense = 0;
  for (const tx of transactions) {
    if (tx.type === "income") {
      totalIncome += tx.amount;
    } else if (tx.type === "expense" || tx.type === "debt_payment") {
      totalExpense += tx.amount + tx.adminFee;
    } else if (tx.type === "transfer" || tx.type === "saving_contribution") {
      // Transfers and savings contributions are neutral on cashflow except any bank admin fee.
      totalExpense += tx.adminFee;
    }
  }

  const netCashflow = totalIncome - totalExpense;
  const savingsRatePercent =
    totalIncome > 0 ? Math.round((netCashflow / totalIncome) * 100) : 0;

  return {
    transactions,
    summary: {
      totalIncome,
      totalExpense,
      netCashflow,
      savingsRatePercent,
    },
  };
}

export async function createTransaction(
  d1: D1Database,
  userId: string,
  input: z.infer<typeof createTransactionSchema>
): Promise<{ id: string }> {
  const account = await getAccountById(d1, userId, input.accountId);
  if (!account) {
    throw new AppError("Rekening tidak ditemukan.", 404);
  }
  if (account.isArchived) {
    throw new AppError("Rekening sudah diarsipkan.", 400);
  }

  if (input.categoryId) {
    const cat = await d1
      .prepare("SELECT id FROM categories WHERE id = ? AND user_id = ?")
      .bind(input.categoryId, userId)
      .first<{ id: string }>();
    if (!cat) {
      throw new AppError("Kategori tidak ditemukan.", 404);
    }
  }

  let destinationAccountId = input.destinationAccountId ?? null;
  if (input.type === "transfer" || input.type === "saving_contribution") {
    if (!destinationAccountId) {
      throw new AppError("Rekening tujuan wajib dipilih.", 400);
    }
    if (destinationAccountId === input.accountId) {
      throw new AppError("Rekening asal dan tujuan tidak boleh sama.", 400);
    }
    const dest = await getAccountById(d1, userId, destinationAccountId);
    if (!dest) {
      throw new AppError("Rekening tujuan tidak ditemukan.", 404);
    }
  } else {
    destinationAccountId = null;
  }

  const nowIso = new Date().toISOString();
  const txId = crypto.randomUUID();
  const adminFee = input.adminFee ?? 0;
  const interestAmount = input.interestAmount ?? 0;

  const statements: D1PreparedStatement[] = [
    d1
      .prepare(
        `INSERT INTO transactions (
           id, user_id, type, amount, admin_fee, interest_amount, date,
           account_id, destination_account_id, category_id, debt_id, savings_goal_id,
           recurring_id, note, tags_json, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        txId,
        userId,
        input.type,
        input.amount,
        adminFee,
        interestAmount,
        input.date,
        input.accountId,
        destinationAccountId,
        input.categoryId ?? null,
        input.debtId ?? null,
        input.savingsGoalId ?? null,
        input.recurringId ?? null,
        input.note,
        JSON.stringify(input.tags ?? []),
        nowIso,
        nowIso
      ),
  ];

  if (input.type === "income") {
    statements.push(
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(input.amount, nowIso, input.accountId, userId)
    );
  } else if (input.type === "expense" || input.type === "debt_payment") {
    statements.push(
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(input.amount + adminFee, nowIso, input.accountId, userId)
    );
  } else if (
    (input.type === "transfer" || input.type === "saving_contribution") &&
    destinationAccountId
  ) {
    statements.push(
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(input.amount + adminFee, nowIso, input.accountId, userId),
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(input.amount, nowIso, destinationAccountId, userId)
    );
  }

  if (input.type === "debt_payment" && input.debtId) {
    const debt = await d1
      .prepare("SELECT id, remaining_amount FROM debts WHERE id = ? AND user_id = ?")
      .bind(input.debtId, userId)
      .first<{ id: string; remaining_amount: number }>();
    if (!debt) {
      throw new AppError("Data hutang tidak ditemukan.", 404);
    }
    const principalReduction = Math.max(0, input.amount - interestAmount);
    const nextRemaining = Math.max(0, Number(debt.remaining_amount) - principalReduction);
    const nextStatus = nextRemaining === 0 ? "paid_off" : "active";
    statements.push(
      d1
        .prepare(
          "UPDATE debts SET remaining_amount = ?, status = ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(nextRemaining, nextStatus, nowIso, debt.id, userId)
    );
  }

  await d1.batch(statements);
  return { id: txId };
}

export async function updateTransaction(
  d1: D1Database,
  userId: string,
  txId: string,
  input: z.infer<typeof updateTransactionSchema>
): Promise<void> {
  const existing = await d1
    .prepare("SELECT * FROM transactions WHERE id = ? AND user_id = ?")
    .bind(txId, userId)
    .first<{
      id: string;
      type: TransactionType;
      amount: number;
      admin_fee: number;
      interest_amount: number;
      date: string;
      account_id: string;
      destination_account_id: string | null;
      category_id: string | null;
      debt_id: string | null;
      note: string;
    }>();

  if (!existing) {
    throw new AppError("Transaksi tidak ditemukan.", 404);
  }

  const nextAccountId = input.accountId ?? existing.account_id;
  if (nextAccountId !== existing.account_id) {
    const targetAcc = await getAccountById(d1, userId, nextAccountId);
    if (!targetAcc) {
      throw new AppError("Rekening baru tidak ditemukan.", 404);
    }
  }

  if (input.categoryId) {
    const cat = await d1
      .prepare("SELECT id FROM categories WHERE id = ? AND user_id = ?")
      .bind(input.categoryId, userId)
      .first<{ id: string }>();
    if (!cat) {
      throw new AppError("Kategori tidak ditemukan.", 404);
    }
  }

  const nextAmount = input.amount ?? Number(existing.amount);
  const nextAdminFee = input.adminFee ?? Number(existing.admin_fee);
  const oldAmount = Number(existing.amount);
  const oldAdminFee = Number(existing.admin_fee);
  const nowIso = new Date().toISOString();

  const statements: D1PreparedStatement[] = [];

  // Reverse old balance effect before applying the edited transaction values.
  if (existing.type === "income") {
    statements.push(
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(oldAmount, nowIso, existing.account_id, userId),
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(nextAmount, nowIso, nextAccountId, userId)
    );
  } else if (existing.type === "expense" || existing.type === "debt_payment") {
    statements.push(
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(oldAmount + oldAdminFee, nowIso, existing.account_id, userId),
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(nextAmount + nextAdminFee, nowIso, nextAccountId, userId)
    );
  } else if (
    (existing.type === "transfer" || existing.type === "saving_contribution") &&
    existing.destination_account_id
  ) {
    statements.push(
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(oldAmount + oldAdminFee, nowIso, existing.account_id, userId),
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(oldAmount, nowIso, existing.destination_account_id, userId),
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(nextAmount + nextAdminFee, nowIso, nextAccountId, userId),
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(nextAmount, nowIso, existing.destination_account_id, userId)
    );
  }

  if (existing.type === "debt_payment" && existing.debt_id && nextAmount !== oldAmount) {
    const debt = await d1
      .prepare("SELECT id, principal_amount, remaining_amount FROM debts WHERE id = ? AND user_id = ?")
      .bind(existing.debt_id, userId)
      .first<{ id: string; principal_amount: number; remaining_amount: number }>();
    if (debt) {
      const oldPrincipal = Math.max(0, oldAmount - Number(existing.interest_amount));
      const newPrincipal = Math.max(0, nextAmount - Number(existing.interest_amount));
      const nextRemaining = Math.min(
        Number(debt.principal_amount),
        Math.max(0, Number(debt.remaining_amount) + oldPrincipal - newPrincipal)
      );
      statements.push(
        d1
          .prepare(
            "UPDATE debts SET remaining_amount = ?, status = ?, updated_at = ? WHERE id = ? AND user_id = ?"
          )
          .bind(
            nextRemaining,
            nextRemaining === 0 ? "paid_off" : "active",
            nowIso,
            debt.id,
            userId
          )
      );
    }
  }

  statements.push(
    d1
      .prepare(
        `UPDATE transactions
         SET amount = ?, admin_fee = ?, date = ?, account_id = ?, category_id = ?, note = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`
      )
      .bind(
        nextAmount,
        nextAdminFee,
        input.date ?? existing.date,
        nextAccountId,
        input.categoryId !== undefined ? input.categoryId : existing.category_id,
        input.note ?? existing.note,
        nowIso,
        txId,
        userId
      )
  );

  await d1.batch(statements);
}

export async function deleteTransaction(
  d1: D1Database,
  userId: string,
  txId: string
): Promise<void> {
  const existing = await d1
    .prepare("SELECT * FROM transactions WHERE id = ? AND user_id = ?")
    .bind(txId, userId)
    .first<{
      id: string;
      type: TransactionType;
      amount: number;
      admin_fee: number;
      interest_amount: number;
      account_id: string;
      destination_account_id: string | null;
      debt_id: string | null;
    }>();

  if (!existing) {
    throw new AppError("Transaksi tidak ditemukan.", 404);
  }

  const nowIso = new Date().toISOString();
  const amount = Number(existing.amount);
  const adminFee = Number(existing.admin_fee);
  const statements: D1PreparedStatement[] = [];

  if (existing.type === "income") {
    statements.push(
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(amount, nowIso, existing.account_id, userId)
    );
  } else if (existing.type === "expense" || existing.type === "debt_payment") {
    statements.push(
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(amount + adminFee, nowIso, existing.account_id, userId)
    );
  } else if (
    (existing.type === "transfer" || existing.type === "saving_contribution") &&
    existing.destination_account_id
  ) {
    statements.push(
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(amount + adminFee, nowIso, existing.account_id, userId),
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(amount, nowIso, existing.destination_account_id, userId)
    );
  }

  if (existing.type === "debt_payment" && existing.debt_id) {
    const debt = await d1
      .prepare("SELECT id, principal_amount, remaining_amount FROM debts WHERE id = ? AND user_id = ?")
      .bind(existing.debt_id, userId)
      .first<{ id: string; principal_amount: number; remaining_amount: number }>();
    if (debt) {
      const principalRestored = Math.max(0, amount - Number(existing.interest_amount));
      const nextRemaining = Math.min(
        Number(debt.principal_amount),
        Number(debt.remaining_amount) + principalRestored
      );
      statements.push(
        d1
          .prepare(
            "UPDATE debts SET remaining_amount = ?, status = 'active', updated_at = ? WHERE id = ? AND user_id = ?"
          )
          .bind(nextRemaining, nowIso, debt.id, userId)
      );
    }
  }

  statements.push(
    d1.prepare("DELETE FROM transactions WHERE id = ? AND user_id = ?").bind(txId, userId)
  );

  await d1.batch(statements);
}
