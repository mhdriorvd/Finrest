import { z } from "zod";
import { AppError } from "@/src/lib/api/http";
import { ensureCategoryColumns } from "@/src/modules/transactions/repository";

export const importRowSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD."),
  type: z.enum(["income", "expense"]),
  amount: z.number().int().positive("Nominal harus lebih dari 0."),
  accountId: z.string().min(1),
  categoryId: z.string().nullable().optional(),
  note: z.string().trim().max(240).default(""),
});

export const importBatchSchema = z.object({
  rows: z.array(importRowSchema).min(1).max(500),
  skipDuplicates: z.boolean().default(true),
});

export interface ImportPreviewResult {
  totalRows: number;
  importedCount: number;
  skippedDuplicateCount: number;
}

export function buildDuplicateFingerprint(row: {
  date: string;
  amount: number;
  accountId: string;
  note: string;
}): string {
  return `${row.date}|${Math.round(row.amount)}|${row.accountId}|${row.note.trim().toLowerCase()}`;
}

export async function importTransactionsBatch(
  d1: D1Database,
  userId: string,
  input: z.infer<typeof importBatchSchema>
): Promise<ImportPreviewResult> {
  const [{ results: userAccounts }, { results: userCategories }, { results: existingTx }] =
    await Promise.all([
      d1.prepare("SELECT id FROM accounts WHERE user_id = ?").bind(userId).all<{ id: string }>(),
      d1.prepare("SELECT id FROM categories WHERE user_id = ?").bind(userId).all<{ id: string }>(),
      d1
        .prepare("SELECT date, amount, account_id, note FROM transactions WHERE user_id = ?")
        .bind(userId)
        .all<{ date: string; amount: number; account_id: string; note: string }>(),
    ]);

  const validAccounts = new Set(userAccounts.map((a) => a.id));
  const validCategories = new Set(userCategories.map((c) => c.id));
  const existingFingerprints = new Set(
    existingTx.map((t) =>
      buildDuplicateFingerprint({
        date: t.date,
        amount: Number(t.amount),
        accountId: t.account_id,
        note: t.note,
      })
    )
  );

  const toInsert: z.infer<typeof importRowSchema>[] = [];
  let skippedDuplicateCount = 0;

  for (const row of input.rows) {
    if (!validAccounts.has(row.accountId)) {
      throw new AppError("Ada baris impor yang merujuk rekening tidak valid.", 400);
    }
    if (row.categoryId && !validCategories.has(row.categoryId)) {
      throw new AppError("Ada baris impor yang merujuk kategori tidak valid.", 400);
    }
    const fp = buildDuplicateFingerprint(row);
    if (input.skipDuplicates && existingFingerprints.has(fp)) {
      skippedDuplicateCount += 1;
      continue;
    }
    existingFingerprints.add(fp);
    toInsert.push(row);
  }

  if (toInsert.length === 0) {
    return {
      totalRows: input.rows.length,
      importedCount: 0,
      skippedDuplicateCount,
    };
  }

  const nowIso = new Date().toISOString();
  const balanceDeltas = new Map<string, number>();

  // Chunk writes into batches of 80 statements to stay well within D1 batch limits.
  const CHUNK_SIZE = 80;
  for (let i = 0; i < toInsert.length; i += CHUNK_SIZE) {
    const chunk = toInsert.slice(i, i + CHUNK_SIZE);
    const statements = chunk.map((row) => {
      const delta = row.type === "income" ? row.amount : -row.amount;
      balanceDeltas.set(row.accountId, (balanceDeltas.get(row.accountId) ?? 0) + delta);
      return d1
        .prepare(
          `INSERT INTO transactions (
             id, user_id, type, amount, admin_fee, interest_amount, date,
             account_id, destination_account_id, category_id, debt_id, savings_goal_id,
             recurring_id, note, tags_json, created_at, updated_at
           ) VALUES (?, ?, ?, ?, 0, 0, ?, ?, NULL, ?, NULL, NULL, NULL, ?, '[]', ?, ?)`
        )
        .bind(
          crypto.randomUUID(),
          userId,
          row.type,
          row.amount,
          row.date,
          row.accountId,
          row.categoryId ?? null,
          row.note,
          nowIso,
          nowIso
        );
    });
    await d1.batch(statements);
  }

  const balanceStatements = Array.from(balanceDeltas.entries()).map(([accId, delta]) =>
    d1
      .prepare(
        "UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ? AND user_id = ?"
      )
      .bind(delta, nowIso, accId, userId)
  );
  if (balanceStatements.length > 0) {
    await d1.batch(balanceStatements);
  }

  return {
    totalRows: input.rows.length,
    importedCount: toInsert.length,
    skippedDuplicateCount,
  };
}

export const backupPayloadSchema = z.object({
  schema_version: z.literal(1),
  exported_at: z.string(),
  profile: z.object({
    displayName: z.string().min(1),
    paydayDate: z.number().int().min(1).max(31),
    dependentStatus: z.string(),
    emergencyMonthsTarget: z.number().int().min(1).max(24),
    privacyModeDefault: z.boolean(),
  }),
  accounts: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      bank_name: z.string(),
      account_number: z.string(),
      account_holder: z.string(),
      role: z.string(),
      initial_balance: z.number().int(),
      current_balance: z.number().int(),
      color: z.string(),
      is_archived: z.number().int(),
      created_at: z.string(),
      updated_at: z.string(),
    })
  ),
  categories: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      type: z.enum(["income", "expense"]),
      is_essential: z.number().int(),
      color: z.string(),
      is_default: z.number().int(),
      parent_id: z.string().nullable().optional(),
      group_name: z.string().optional(),
      icon: z.string().optional(),
      is_favorite: z.number().int().optional(),
      sort_order: z.number().int().optional(),
      created_at: z.string(),
    })
  ),
  debts: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      creditor: z.string(),
      debt_type: z.string(),
      principal_amount: z.number().int(),
      remaining_amount: z.number().int(),
      annual_interest_rate: z.number(),
      interest_type: z.string(),
      minimum_payment: z.number().int(),
      due_day: z.number().int(),
      default_source_account_id: z.string().nullable(),
      payment_bank_name: z.string(),
      payment_account_number: z.string(),
      custom_priority: z.number().int(),
      status: z.string(),
      created_at: z.string(),
      updated_at: z.string(),
    })
  ),
  savings_goals: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      goal_type: z.string(),
      account_id: z.string(),
      target_amount: z.number().int(),
      target_date: z.string().nullable(),
      allocation_mode: z.string(),
      allocation_value: z.number().int(),
      priority: z.string(),
      status: z.string(),
      created_at: z.string(),
      updated_at: z.string(),
    })
  ),
  recurring_rules: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      type: z.string(),
      amount: z.number().int(),
      account_id: z.string(),
      category_id: z.string().nullable(),
      frequency: z.string(),
      next_run_date: z.string(),
      auto_post: z.number().int(),
      is_active: z.number().int(),
      note: z.string(),
      created_at: z.string(),
      updated_at: z.string(),
    })
  ),
  budgets: z.array(
    z.object({
      id: z.string(),
      category_id: z.string(),
      month: z.string(),
      limit_amount: z.number().int(),
      created_at: z.string(),
      updated_at: z.string(),
    })
  ),
  transactions: z.array(
    z.object({
      id: z.string(),
      type: z.string(),
      amount: z.number().int(),
      admin_fee: z.number().int(),
      interest_amount: z.number().int(),
      date: z.string(),
      account_id: z.string(),
      destination_account_id: z.string().nullable(),
      category_id: z.string().nullable(),
      debt_id: z.string().nullable(),
      savings_goal_id: z.string().nullable(),
      recurring_id: z.string().nullable(),
      note: z.string(),
      tags_json: z.string(),
      created_at: z.string(),
      updated_at: z.string(),
    })
  ),
});

export type BackupPayload = z.infer<typeof backupPayloadSchema>;

export async function exportUserBackupJson(
  d1: D1Database,
  userId: string
): Promise<BackupPayload> {
  await ensureCategoryColumns(d1);
  const [
    profileRow,
    accountsRes,
    categoriesRes,
    debtsRes,
    goalsRes,
    recurringRes,
    budgetsRes,
    txRes,
  ] = await Promise.all([
    d1
      .prepare(
        `SELECT display_name, payday_date, dependent_status, emergency_months_target, privacy_mode_default
         FROM users WHERE id = ?`
      )
      .bind(userId)
      .first<{
        display_name: string;
        payday_date: number;
        dependent_status: string;
        emergency_months_target: number;
        privacy_mode_default: number;
      }>(),
    d1
      .prepare(
        `SELECT id, name, bank_name, account_number, account_holder, role,
                initial_balance, current_balance, color, is_archived, created_at, updated_at
         FROM accounts WHERE user_id = ?`
      )
      .bind(userId)
      .all(),
    d1
      .prepare(
        `SELECT id, name, type, is_essential, color, is_default,
                parent_id, group_name, icon, is_favorite, sort_order, created_at
         FROM categories WHERE user_id = ?`
      )
      .bind(userId)
      .all(),
    d1
      .prepare(
        `SELECT id, name, creditor, debt_type, principal_amount, remaining_amount,
                annual_interest_rate, interest_type, minimum_payment, due_day,
                default_source_account_id, payment_bank_name, payment_account_number,
                custom_priority, status, created_at, updated_at
         FROM debts WHERE user_id = ?`
      )
      .bind(userId)
      .all(),
    d1
      .prepare(
        `SELECT id, name, goal_type, account_id, target_amount, target_date,
                allocation_mode, allocation_value, priority, status, created_at, updated_at
         FROM savings_goals WHERE user_id = ?`
      )
      .bind(userId)
      .all(),
    d1
      .prepare(
        `SELECT id, title, type, amount, account_id, category_id, frequency,
                next_run_date, auto_post, is_active, note, created_at, updated_at
         FROM recurring_rules WHERE user_id = ?`
      )
      .bind(userId)
      .all(),
    d1
      .prepare(
        `SELECT id, category_id, month, limit_amount, created_at, updated_at
         FROM budgets WHERE user_id = ?`
      )
      .bind(userId)
      .all(),
    d1
      .prepare(
        `SELECT id, type, amount, admin_fee, interest_amount, date, account_id,
                destination_account_id, category_id, debt_id, savings_goal_id,
                recurring_id, note, tags_json, created_at, updated_at
         FROM transactions WHERE user_id = ?`
      )
      .bind(userId)
      .all(),
  ]);

  if (!profileRow) {
    throw new AppError("Akun tidak ditemukan.", 404);
  }

  return {
    schema_version: 1,
    exported_at: new Date().toISOString(),
    profile: {
      displayName: profileRow.display_name,
      paydayDate: Number(profileRow.payday_date),
      dependentStatus: profileRow.dependent_status,
      emergencyMonthsTarget: Number(profileRow.emergency_months_target),
      privacyModeDefault: Boolean(profileRow.privacy_mode_default),
    },
    accounts: accountsRes.results as BackupPayload["accounts"],
    categories: categoriesRes.results as BackupPayload["categories"],
    debts: debtsRes.results as BackupPayload["debts"],
    savings_goals: goalsRes.results as BackupPayload["savings_goals"],
    recurring_rules: recurringRes.results as BackupPayload["recurring_rules"],
    budgets: budgetsRes.results as BackupPayload["budgets"],
    transactions: txRes.results as BackupPayload["transactions"],
  };
}

export async function restoreUserBackupJson(
  d1: D1Database,
  userId: string,
  payload: BackupPayload
): Promise<{ restoredAccounts: number; restoredTransactions: number }> {
  await ensureCategoryColumns(d1);
  const nowIso = new Date().toISOString();

  // Remap IDs on restore so restoring into a fresh account never collides with another user's primary keys.
  const accIdMap = new Map<string, string>();
  const catIdMap = new Map<string, string>();
  const debtIdMap = new Map<string, string>();
  const goalIdMap = new Map<string, string>();
  const recIdMap = new Map<string, string>();

  for (const a of payload.accounts) accIdMap.set(a.id, crypto.randomUUID());
  for (const c of payload.categories) catIdMap.set(c.id, crypto.randomUUID());
  for (const d of payload.debts) debtIdMap.set(d.id, crypto.randomUUID());
  for (const g of payload.savings_goals) goalIdMap.set(g.id, crypto.randomUUID());
  for (const r of payload.recurring_rules) recIdMap.set(r.id, crypto.randomUUID());

  const statements: D1PreparedStatement[] = [
    d1.prepare("DELETE FROM payday_checklist_items WHERE user_id = ?").bind(userId),
    d1.prepare("DELETE FROM payday_checklists WHERE user_id = ?").bind(userId),
    d1.prepare("DELETE FROM transactions WHERE user_id = ?").bind(userId),
    d1.prepare("DELETE FROM budgets WHERE user_id = ?").bind(userId),
    d1.prepare("DELETE FROM recurring_rules WHERE user_id = ?").bind(userId),
    d1.prepare("DELETE FROM savings_goals WHERE user_id = ?").bind(userId),
    d1.prepare("DELETE FROM debts WHERE user_id = ?").bind(userId),
    d1.prepare("DELETE FROM categories WHERE user_id = ?").bind(userId),
    d1.prepare("DELETE FROM accounts WHERE user_id = ?").bind(userId),
    d1
      .prepare(
        `UPDATE users
         SET display_name = ?, payday_date = ?, dependent_status = ?,
             emergency_months_target = ?, privacy_mode_default = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(
        payload.profile.displayName,
        payload.profile.paydayDate,
        payload.profile.dependentStatus,
        payload.profile.emergencyMonthsTarget,
        payload.profile.privacyModeDefault ? 1 : 0,
        nowIso,
        userId
      ),
  ];

  for (const a of payload.accounts) {
    statements.push(
      d1
        .prepare(
          `INSERT INTO accounts (
             id, user_id, name, bank_name, account_number, account_holder, role,
             initial_balance, current_balance, color, is_archived, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          accIdMap.get(a.id)!,
          userId,
          a.name,
          a.bank_name,
          a.account_number,
          a.account_holder,
          a.role,
          a.initial_balance,
          a.current_balance,
          a.color,
          a.is_archived,
          a.created_at,
          a.updated_at
        )
    );
  }

  const orderedCategories = [
    ...payload.categories.filter((c) => !c.parent_id),
    ...payload.categories.filter((c) => Boolean(c.parent_id)),
  ];

  for (const c of orderedCategories) {
    statements.push(
      d1
        .prepare(
          `INSERT INTO categories (
             id, user_id, name, type, is_essential, color, is_default,
             parent_id, group_name, icon, is_favorite, sort_order, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          catIdMap.get(c.id)!,
          userId,
          c.name,
          c.type,
          c.is_essential,
          c.color,
          c.is_default,
          c.parent_id ? (catIdMap.get(c.parent_id) ?? null) : null,
          c.group_name ?? (c.type === "income" ? "INCOME CATEGORIES" : "OTHERS"),
          c.icon ?? "",
          c.is_favorite ?? 0,
          c.sort_order ?? 0,
          c.created_at
        )
    );
  }

  for (const d of payload.debts) {
    statements.push(
      d1
        .prepare(
          `INSERT INTO debts (
             id, user_id, name, creditor, debt_type, principal_amount, remaining_amount,
             annual_interest_rate, interest_type, minimum_payment, due_day,
             default_source_account_id, payment_bank_name, payment_account_number,
             custom_priority, status, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          debtIdMap.get(d.id)!,
          userId,
          d.name,
          d.creditor,
          d.debt_type,
          d.principal_amount,
          d.remaining_amount,
          d.annual_interest_rate,
          d.interest_type,
          d.minimum_payment,
          d.due_day,
          d.default_source_account_id ? (accIdMap.get(d.default_source_account_id) ?? null) : null,
          d.payment_bank_name,
          d.payment_account_number,
          d.custom_priority,
          d.status,
          d.created_at,
          d.updated_at
        )
    );
  }

  for (const g of payload.savings_goals) {
    const mappedAcc = accIdMap.get(g.account_id);
    if (!mappedAcc) continue;
    statements.push(
      d1
        .prepare(
          `INSERT INTO savings_goals (
             id, user_id, name, goal_type, account_id, target_amount, target_date,
             allocation_mode, allocation_value, priority, status, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          goalIdMap.get(g.id)!,
          userId,
          g.name,
          g.goal_type,
          mappedAcc,
          g.target_amount,
          g.target_date,
          g.allocation_mode,
          g.allocation_value,
          g.priority,
          g.status,
          g.created_at,
          g.updated_at
        )
    );
  }

  for (const r of payload.recurring_rules) {
    const mappedAcc = accIdMap.get(r.account_id);
    if (!mappedAcc) continue;
    statements.push(
      d1
        .prepare(
          `INSERT INTO recurring_rules (
             id, user_id, title, type, amount, account_id, category_id, frequency,
             next_run_date, auto_post, is_active, note, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          recIdMap.get(r.id)!,
          userId,
          r.title,
          r.type,
          r.amount,
          mappedAcc,
          r.category_id ? (catIdMap.get(r.category_id) ?? null) : null,
          r.frequency,
          r.next_run_date,
          r.auto_post,
          r.is_active,
          r.note,
          r.created_at,
          r.updated_at
        )
    );
  }

  for (const b of payload.budgets) {
    const mappedCat = catIdMap.get(b.category_id);
    if (!mappedCat) continue;
    statements.push(
      d1
        .prepare(
          `INSERT INTO budgets (id, user_id, category_id, month, limit_amount, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          crypto.randomUUID(),
          userId,
          mappedCat,
          b.month,
          b.limit_amount,
          b.created_at,
          b.updated_at
        )
    );
  }

  for (const t of payload.transactions) {
    const mappedAcc = accIdMap.get(t.account_id);
    if (!mappedAcc) continue;
    statements.push(
      d1
        .prepare(
          `INSERT INTO transactions (
             id, user_id, type, amount, admin_fee, interest_amount, date,
             account_id, destination_account_id, category_id, debt_id, savings_goal_id,
             recurring_id, note, tags_json, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          crypto.randomUUID(),
          userId,
          t.type,
          t.amount,
          t.admin_fee,
          t.interest_amount,
          t.date,
          mappedAcc,
          t.destination_account_id ? (accIdMap.get(t.destination_account_id) ?? null) : null,
          t.category_id ? (catIdMap.get(t.category_id) ?? null) : null,
          t.debt_id ? (debtIdMap.get(t.debt_id) ?? null) : null,
          t.savings_goal_id ? (goalIdMap.get(t.savings_goal_id) ?? null) : null,
          t.recurring_id ? (recIdMap.get(t.recurring_id) ?? null) : null,
          t.note,
          t.tags_json,
          t.created_at,
          t.updated_at
        )
    );
  }

  await d1.batch(statements);
  return {
    restoredAccounts: payload.accounts.length,
    restoredTransactions: payload.transactions.length,
  };
}
