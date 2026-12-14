import { z } from "zod";
import { AppError } from "@/src/lib/api/http";

export const ACCOUNT_ROLES = [
  "operational",
  "savings",
  "emergency",
  "ewallet",
  "debt_payment",
  "investment",
  "cash",
] as const;

export type AccountRole = (typeof ACCOUNT_ROLES)[number];

export const createAccountSchema = z
  .object({
    name: z.string().trim().min(2, "Nama rekening minimal 2 karakter.").max(80),
    bankName: z.string().trim().min(2, "Nama bank/penyedia wajib diisi.").max(60),
    accountNumber: z.string().trim().max(40).default(""),
    accountHolder: z.string().trim().max(80).default(""),
    role: z.enum(ACCOUNT_ROLES).default("operational"),
    initialBalance: z.number().int().min(0, "Saldo awal tidak boleh negatif.").default(0),
    color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).default("#023E8A"),
  })
  .superRefine((data, ctx) => {
    const isCashOrQris =
      data.role === "cash" || data.bankName.trim().toLowerCase() === "qris";
    if (!isCashOrQris && data.accountNumber.trim().length < 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["accountNumber"],
        message: "Nomor rekening / nomor akun minimal 4 digit untuk rekening non-tunai.",
      });
    }
  });

export const updateAccountSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  bankName: z.string().trim().min(2).max(60).optional(),
  accountNumber: z.string().trim().max(40).optional(),
  accountHolder: z.string().trim().max(80).optional(),
  role: z.enum(ACCOUNT_ROLES).optional(),
  initialBalance: z.number().int().min(0).optional(),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  isArchived: z.boolean().optional(),
});

export const transferSchema = z
  .object({
    fromAccountId: z.string().min(1, "Pilih rekening asal."),
    toAccountId: z.string().min(1, "Pilih rekening tujuan."),
    amount: z.number().int().positive("Nominal transfer harus lebih dari 0."),
    adminFee: z.number().int().min(0).default(0),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD."),
    note: z.string().trim().max(200).default(""),
  })
  .superRefine((data, ctx) => {
    if (data.fromAccountId === data.toAccountId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["toAccountId"],
        message: "Rekening asal dan tujuan tidak boleh sama.",
      });
    }
  });

export interface AccountRecord {
  id: string;
  userId: string;
  name: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  role: AccountRole;
  initialBalance: number;
  currentBalance: number;
  color: string;
  isArchived: boolean;
  linkedSavingsGoalId: string | null;
  linkedSavingsGoalName: string | null;
  createdAt: string;
}

interface AccountRow {
  id: string;
  user_id: string;
  name: string;
  bank_name: string;
  account_number: string;
  account_holder: string;
  role: string;
  initial_balance: number;
  current_balance: number;
  color: string;
  is_archived: number;
  linked_goal_id: string | null;
  linked_goal_name: string | null;
  created_at: string;
}

function mapAccountRow(row: AccountRow): AccountRecord {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    bankName: row.bank_name,
    accountNumber: row.account_number,
    accountHolder: row.account_holder,
    role: row.role as AccountRole,
    initialBalance: Number(row.initial_balance),
    currentBalance: Number(row.current_balance),
    color: row.color,
    isArchived: Boolean(row.is_archived),
    linkedSavingsGoalId: row.linked_goal_id ?? null,
    linkedSavingsGoalName: row.linked_goal_name ?? null,
    createdAt: row.created_at,
  };
}

export async function listAccounts(
  d1: D1Database,
  userId: string,
  includeArchived = false
): Promise<AccountRecord[]> {
  const filterClause = includeArchived ? "" : "AND a.is_archived = 0";
  const { results } = await d1
    .prepare(
      `SELECT
         a.*,
         sg.id AS linked_goal_id,
         sg.name AS linked_goal_name
       FROM accounts a
       LEFT JOIN savings_goals sg
         ON sg.account_id = a.id AND sg.user_id = a.user_id AND sg.status = 'active'
       WHERE a.user_id = ? ${filterClause}
       ORDER BY a.is_archived ASC, a.created_at ASC`
    )
    .bind(userId)
    .all<AccountRow>();

  return results.map(mapAccountRow);
}

export async function getAccountById(
  d1: D1Database,
  userId: string,
  accountId: string
): Promise<AccountRecord | null> {
  const row = await d1
    .prepare(
      `SELECT
         a.*,
         sg.id AS linked_goal_id,
         sg.name AS linked_goal_name
       FROM accounts a
       LEFT JOIN savings_goals sg
         ON sg.account_id = a.id AND sg.user_id = a.user_id AND sg.status = 'active'
       WHERE a.id = ? AND a.user_id = ?`
    )
    .bind(accountId, userId)
    .first<AccountRow>();

  return row ? mapAccountRow(row) : null;
}

export async function createAccount(
  d1: D1Database,
  userId: string,
  input: z.infer<typeof createAccountSchema>
): Promise<AccountRecord> {
  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  await d1
    .prepare(
      `INSERT INTO accounts (
         id, user_id, name, bank_name, account_number, account_holder,
         role, initial_balance, current_balance, color, is_archived, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    )
    .bind(
      id,
      userId,
      input.name,
      input.bankName,
      input.accountNumber,
      input.accountHolder,
      input.role,
      input.initialBalance,
      input.initialBalance,
      input.color,
      nowIso,
      nowIso
    )
    .run();

  const created = await getAccountById(d1, userId, id);
  if (!created) {
    throw new AppError("Gagal membuat rekening.", 500);
  }
  return created;
}

export async function updateAccount(
  d1: D1Database,
  userId: string,
  accountId: string,
  input: z.infer<typeof updateAccountSchema>
): Promise<AccountRecord> {
  const existing = await getAccountById(d1, userId, accountId);
  if (!existing) {
    throw new AppError("Rekening tidak ditemukan.", 404);
  }

  if (input.isArchived && existing.linkedSavingsGoalId) {
    throw new AppError(
      `Rekening ini masih terhubung ke pos tabungan aktif "${existing.linkedSavingsGoalName}". Arsipkan atau pindahkan pos tabungan terlebih dahulu.`,
      409
    );
  }

  const nextRole = input.role ?? existing.role;
  const nextNumber = input.accountNumber !== undefined ? input.accountNumber : existing.accountNumber;
  if (nextRole !== "cash" && nextNumber.trim().length < 4) {
    throw new AppError("Nomor rekening minimal 4 digit untuk rekening non-tunai.", 400);
  }

  const nextInitial = input.initialBalance ?? existing.initialBalance;
  const deltaInitial = nextInitial - existing.initialBalance;
  const nextCurrent = existing.currentBalance + deltaInitial;
  const nowIso = new Date().toISOString();

  await d1
    .prepare(
      `UPDATE accounts
       SET name = ?,
           bank_name = ?,
           account_number = ?,
           account_holder = ?,
           role = ?,
           initial_balance = ?,
           current_balance = ?,
           color = ?,
           is_archived = ?,
           updated_at = ?
       WHERE id = ? AND user_id = ?`
    )
    .bind(
      input.name ?? existing.name,
      input.bankName ?? existing.bankName,
      nextNumber,
      input.accountHolder ?? existing.accountHolder,
      nextRole,
      nextInitial,
      nextCurrent,
      input.color ?? existing.color,
      input.isArchived !== undefined ? (input.isArchived ? 1 : 0) : existing.isArchived ? 1 : 0,
      nowIso,
      accountId,
      userId
    )
    .run();

  const updated = await getAccountById(d1, userId, accountId);
  if (!updated) {
    throw new AppError("Rekening tidak ditemukan.", 404);
  }
  return updated;
}

export async function deleteAccount(
  d1: D1Database,
  userId: string,
  accountId: string
): Promise<void> {
  const existing = await getAccountById(d1, userId, accountId);
  if (!existing) {
    throw new AppError("Rekening tidak ditemukan.", 404);
  }
  if (existing.linkedSavingsGoalId) {
    throw new AppError("Rekening terhubung ke pos tabungan aktif dan tidak dapat dihapus.", 409);
  }

  const txCount = await d1
    .prepare(
      `SELECT COUNT(*) AS cnt FROM transactions
       WHERE user_id = ? AND (account_id = ? OR destination_account_id = ?)`
    )
    .bind(userId, accountId, accountId)
    .first<{ cnt: number }>();

  if (Number(txCount?.cnt ?? 0) > 0) {
    throw new AppError(
      "Rekening yang sudah memiliki riwayat transaksi tidak dapat dihapus. Gunakan fitur Arsipkan agar histori tetap utuh.",
      409
    );
  }

  await d1.prepare("DELETE FROM accounts WHERE id = ? AND user_id = ?").bind(accountId, userId).run();
}

export async function transferBetweenAccounts(
  d1: D1Database,
  userId: string,
  input: z.infer<typeof transferSchema>
): Promise<{ transactionId: string; fromBalance: number; toBalance: number }> {
  const [fromAcc, toAcc] = await Promise.all([
    getAccountById(d1, userId, input.fromAccountId),
    getAccountById(d1, userId, input.toAccountId),
  ]);

  if (!fromAcc || !toAcc) {
    throw new AppError("Rekening asal atau tujuan tidak ditemukan.", 404);
  }
  if (fromAcc.isArchived || toAcc.isArchived) {
    throw new AppError("Tidak dapat melakukan transfer menggunakan rekening yang diarsipkan.", 400);
  }

  const nowIso = new Date().toISOString();
  const txId = crypto.randomUUID();
  const adminFee = input.adminFee ?? 0;
  const totalDeducted = input.amount + adminFee;
  const statements: D1PreparedStatement[] = [
    d1
      .prepare(
        `INSERT INTO transactions (
           id, user_id, type, amount, admin_fee, interest_amount, date,
           account_id, destination_account_id, category_id, debt_id, savings_goal_id,
           recurring_id, note, tags_json, created_at, updated_at
         ) VALUES (?, ?, 'transfer', ?, ?, 0, ?, ?, ?, NULL, NULL, NULL, NULL, ?, '[]', ?, ?)`
      )
      .bind(
        txId,
        userId,
        input.amount,
        adminFee,
        input.date,
        fromAcc.id,
        toAcc.id,
        input.note || `Transfer ke ${toAcc.name}`,
        nowIso,
        nowIso
      ),
    d1
      .prepare(
        `UPDATE accounts SET current_balance = current_balance - ?, updated_at = ?
         WHERE id = ? AND user_id = ?`
      )
      .bind(totalDeducted, nowIso, fromAcc.id, userId),
    d1
      .prepare(
        `UPDATE accounts SET current_balance = current_balance + ?, updated_at = ?
         WHERE id = ? AND user_id = ?`
      )
      .bind(input.amount, nowIso, toAcc.id, userId),
  ];

  await d1.batch(statements);

  return {
    transactionId: txId,
    fromBalance: fromAcc.currentBalance - totalDeducted,
    toBalance: toAcc.currentBalance + input.amount,
  };
}
