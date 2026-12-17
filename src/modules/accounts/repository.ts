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

const NUMBER_MESSAGE = "The account number needs at least 4 digits, except for cash.";

/** Cash and QRIS have no number to transfer to. */
function lacksNumber(account: { role: AccountRole; bankName: string; accountNumber: string }): boolean {
  const needsNone =
    account.role === "cash" || account.bankName.trim().toLowerCase() === "qris";
  return !needsNone && account.accountNumber.trim().length < 4;
}

export const createAccountSchema = z
  .object({
    name: z.string().trim().min(2, "The account name needs at least 2 characters.").max(80),
    bankName: z.string().trim().min(2, "Enter the bank or provider name.").max(60),
    accountNumber: z.string().trim().max(40).default(""),
    accountHolder: z.string().trim().max(80).default(""),
    role: z.enum(ACCOUNT_ROLES).default("operational"),
    initialBalance: z.number().int().min(0, "The opening balance cannot be negative.").default(0),
    color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).default("#023E8A"),
  })
  .superRefine((data, ctx) => {
    if (lacksNumber(data)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["accountNumber"],
        message: NUMBER_MESSAGE,
      });
    }
  });

export const updateAccountSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  bankName: z.string().trim().min(2).max(60).optional(),
  accountNumber: z.string().trim().max(40).optional(),
  accountHolder: z.string().trim().max(80).optional(),
  role: z.enum(ACCOUNT_ROLES).optional(),
  /** What is really in it now, to correct a balance that went out of step. */
  currentBalance: z.number().int().optional(),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  isArchived: z.boolean().optional(),
});

export const transferSchema = z
  .object({
    fromAccountId: z.string().min(1, "Choose the account to transfer from."),
    toAccountId: z.string().min(1, "Choose the account to transfer to."),
    amount: z.number().int().positive("The transfer amount must be above 0."),
    adminFee: z.number().int().min(0).default(0),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "The date must look like YYYY-MM-DD."),
    note: z.string().trim().max(200).default(""),
  })
  .superRefine((data, ctx) => {
    if (data.fromAccountId === data.toAccountId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["toAccountId"],
        message: "Choose two different accounts.",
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
    throw new AppError("Could not create the account.", 500);
  }
  return created;
}

/** Savings goals and recurring bills would go on using an account that is nowhere to be seen. */
async function checkCanBeArchived(
  d1: D1Database,
  userId: string,
  account: AccountRecord
): Promise<void> {
  if (account.linkedSavingsGoalId) {
    throw new AppError(
      `The savings goal ${account.linkedSavingsGoalName} uses this account. Delete the goal first.`,
      409
    );
  }
  const { results: rules } = await d1
    .prepare(
      `SELECT title FROM recurring_rules
       WHERE user_id = ? AND account_id = ? AND is_active = 1 ORDER BY title`
    )
    .bind(userId, account.id)
    .all<{ title: string }>();
  if (rules.length > 0) {
    const named = rules.length === 1 ? rules[0]!.title : `${rules.length} schedules`;
    throw new AppError(
      `${named} in Recurring Bills ${rules.length === 1 ? "uses" : "use"} this account. Choose another account there first.`,
      409
    );
  }
}

/** Accounts that nothing refers to yet, so they can be deleted without losing any history. */
export async function listUnusedAccountIds(d1: D1Database, userId: string): Promise<string[]> {
  const { results } = await d1
    .prepare(
      `SELECT id FROM accounts WHERE user_id = ?1 AND id NOT IN (
         SELECT account_id FROM transactions WHERE user_id = ?1
         UNION SELECT destination_account_id FROM transactions
           WHERE user_id = ?1 AND destination_account_id IS NOT NULL
         UNION SELECT account_id FROM recurring_rules WHERE user_id = ?1
         UNION SELECT account_id FROM savings_goals WHERE user_id = ?1
         UNION SELECT source_account_id FROM payday_checklists WHERE user_id = ?1
       )`
    )
    .bind(userId)
    .all<{ id: string }>();
  return results.map((r) => r.id);
}

export async function updateAccount(
  d1: D1Database,
  userId: string,
  accountId: string,
  input: z.infer<typeof updateAccountSchema>
): Promise<AccountRecord> {
  const existing = await getAccountById(d1, userId, accountId);
  if (!existing) {
    throw new AppError("Account not found.", 404);
  }

  if (input.isArchived && !existing.isArchived) {
    await checkCanBeArchived(d1, userId, existing);
  }

  const next = {
    role: input.role ?? existing.role,
    bankName: input.bankName ?? existing.bankName,
    accountNumber: input.accountNumber ?? existing.accountNumber,
  };
  // An account from before this rule can still be archived or renamed.
  if ((input.role || input.bankName || input.accountNumber !== undefined) && lacksNumber(next)) {
    throw new AppError(NUMBER_MESSAGE, 400);
  }

  // The starting balance takes up the correction, so the entries in Cashflow stay as they are.
  const corrected = input.currentBalance ?? null;
  const nowIso = new Date().toISOString();

  await d1
    .prepare(
      `UPDATE accounts
       SET name = ?,
           bank_name = ?,
           account_number = ?,
           account_holder = ?,
           role = ?,
           initial_balance = initial_balance + COALESCE(? - current_balance, 0),
           current_balance = COALESCE(?, current_balance),
           color = ?,
           is_archived = ?,
           updated_at = ?
       WHERE id = ? AND user_id = ?`
    )
    .bind(
      input.name ?? existing.name,
      next.bankName,
      next.accountNumber,
      input.accountHolder ?? existing.accountHolder,
      next.role,
      corrected,
      corrected,
      input.color ?? existing.color,
      input.isArchived !== undefined ? (input.isArchived ? 1 : 0) : existing.isArchived ? 1 : 0,
      nowIso,
      accountId,
      userId
    )
    .run();

  const updated = await getAccountById(d1, userId, accountId);
  if (!updated) {
    throw new AppError("Account not found.", 404);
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
    throw new AppError("Account not found.", 404);
  }
  if (!(await listUnusedAccountIds(d1, userId)).includes(accountId)) {
    throw new AppError(
      "This account is in use, so it cannot be deleted. Archive it to keep its history.",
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
    throw new AppError("One of the two accounts was not found.", 404);
  }
  if (fromAcc.isArchived || toAcc.isArchived) {
    throw new AppError("An archived account cannot be used for a transfer.", 400);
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
        input.note || `Transfer to ${toAcc.name}`,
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
