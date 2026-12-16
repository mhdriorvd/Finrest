import { z } from "zod";
import { runAtomicBatch } from "@/src/db";
import { AppError } from "@/src/lib/api/http";
import { MAX_BATCH_ROWS } from "./limits";

const MAX_AMOUNT = 999_999_999_999;
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date format YYYY-MM-DD.");

const batchRowSchema = z.object({
  id: z.string().uuid(),
  type: z.enum(["income", "expense"]),
  amount: z.number().int().positive("Amount must be greater than 0.").max(MAX_AMOUNT),
  date: isoDate,
  accountId: z.string().min(1, "Choose an account."),
  categoryId: z.string().nullable().default(null),
  note: z.string().trim().max(240).default(""),
});

export type BatchRow = z.infer<typeof batchRowSchema>;

export const batchSchema = z.object({
  transactions: z
    .array(batchRowSchema)
    .min(1)
    .max(MAX_BATCH_ROWS)
    .refine((rows) => new Set(rows.map((r) => r.id)).size === rows.length, "Duplicate row id."),
});

export const duplicateCheckSchema = z.object({
  accountId: z.string().min(1),
  rows: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        type: z.enum(["income", "expense"]),
        date: isoDate,
        amount: z.number().int().positive(),
      })
    )
    .max(MAX_BATCH_ROWS),
});

async function assertOwnedReferences(
  d1: D1Database,
  userId: string,
  rows: BatchRow[]
): Promise<void> {
  const [{ results: accounts }, { results: categories }] = await Promise.all([
    d1
      .prepare("SELECT id, is_archived FROM accounts WHERE user_id = ?")
      .bind(userId)
      .all<{ id: string; is_archived: number }>(),
    d1
      .prepare("SELECT id, type FROM categories WHERE user_id = ?")
      .bind(userId)
      .all<{ id: string; type: string }>(),
  ]);
  const archivedById = new Map(accounts.map((a) => [a.id, Number(a.is_archived) === 1]));
  const typeById = new Map(categories.map((c) => [c.id, c.type]));

  for (const row of rows) {
    const archived = archivedById.get(row.accountId);
    if (archived === undefined) throw new AppError("Account not found.", 404);
    if (archived) throw new AppError("This account is archived.", 400);
    if (!row.categoryId) continue;
    const categoryType = typeById.get(row.categoryId);
    if (!categoryType) throw new AppError("Category not found.", 404);
    if (categoryType !== row.type) {
      throw new AppError("The category does not match the transaction type.", 400);
    }
  }
}

/**
 * Row ids come from the browser, so a retry after a lost response finds its own rows.
 * Returns false when none exist, and refuses when the stored rows differ from the request.
 */
async function isAlreadySaved(d1: D1Database, userId: string, rows: BatchRow[]): Promise<boolean> {
  const { results } = await d1
    .prepare(
      `SELECT id, user_id, type, amount, date, account_id, category_id, note
       FROM transactions WHERE id IN (SELECT value FROM json_each(?))`
    )
    .bind(JSON.stringify(rows.map((r) => r.id)))
    .all<{
      id: string;
      user_id: string;
      type: string;
      amount: number;
      date: string;
      account_id: string;
      category_id: string | null;
      note: string;
    }>();
  if (results.length === 0) return false;

  const stored = new Map(results.map((r) => [r.id, r]));
  const identical = rows.every((row) => {
    const match = stored.get(row.id);
    return (
      match !== undefined &&
      match.user_id === userId &&
      match.type === row.type &&
      Number(match.amount) === row.amount &&
      match.date === row.date &&
      match.account_id === row.accountId &&
      match.category_id === row.categoryId &&
      match.note === row.note
    );
  });
  if (!identical) {
    throw new AppError(
      "Some of these transactions were already saved. Check your transaction list.",
      409
    );
  }
  return true;
}

/** Saves every row and its balance change together, or nothing at all. */
export async function saveTransactionsBatch(
  d1: D1Database,
  userId: string,
  rows: BatchRow[]
): Promise<{ savedCount: number; alreadySaved: boolean }> {
  if (rows.length === 0) return { savedCount: 0, alreadySaved: false };
  await assertOwnedReferences(d1, userId, rows);
  if (await isAlreadySaved(d1, userId, rows)) {
    return { savedCount: rows.length, alreadySaved: true };
  }

  const nowIso = new Date().toISOString();
  const balanceDeltas = new Map<string, number>();
  for (const row of rows) {
    const delta = row.type === "income" ? row.amount : -row.amount;
    balanceDeltas.set(row.accountId, (balanceDeltas.get(row.accountId) ?? 0) + delta);
  }

  // One INSERT for all rows keeps large imports inside D1's query count per request.
  const statements = [
    d1
      .prepare(
        `INSERT INTO transactions (
           id, user_id, type, amount, admin_fee, interest_amount, date,
           account_id, category_id, note, tags_json, created_at, updated_at
         )
         SELECT json_extract(value, '$.id'), ?, json_extract(value, '$.type'),
                json_extract(value, '$.amount'), 0, 0, json_extract(value, '$.date'),
                json_extract(value, '$.accountId'), json_extract(value, '$.categoryId'),
                json_extract(value, '$.note'), '[]', ?, ?
         FROM json_each(?)`
      )
      .bind(userId, nowIso, nowIso, JSON.stringify(rows)),
    ...Array.from(balanceDeltas, ([accountId, delta]) =>
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(delta, nowIso, accountId, userId)
    ),
  ];

  try {
    await runAtomicBatch(d1, statements);
  } catch (error) {
    // Two identical requests can race past the first check; the loser finds the winner's rows.
    if (await isAlreadySaved(d1, userId, rows)) {
      return { savedCount: rows.length, alreadySaved: true };
    }
    throw error;
  }
  return { savedCount: rows.length, alreadySaved: false };
}

export async function findDuplicateIds(
  d1: D1Database,
  userId: string,
  input: z.infer<typeof duplicateCheckSchema>
): Promise<string[]> {
  if (input.rows.length === 0) return [];
  const { results } = await d1
    .prepare(
      `SELECT json_extract(j.value, '$.id') AS id
       FROM json_each(?) j
       WHERE EXISTS (
         SELECT 1 FROM transactions t
         WHERE t.user_id = ? AND t.account_id = ?
           AND t.date = json_extract(j.value, '$.date')
           AND t.amount = json_extract(j.value, '$.amount')
           AND t.type = json_extract(j.value, '$.type')
       )`
    )
    .bind(JSON.stringify(input.rows), userId, input.accountId)
    .all<{ id: string }>();
  return results.map((r) => r.id);
}
