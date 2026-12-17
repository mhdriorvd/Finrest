import { z } from "zod";
import { AppError } from "@/src/lib/api/http";
import { getAccountById } from "@/src/modules/accounts/repository";
import { DEFAULT_USER_CATEGORIES } from "@/src/modules/auth/defaults";
import { dueAgainAfterDeleting } from "@/src/modules/recurring/service";

export const TRANSACTION_TYPES = [
  "income",
  "expense",
  "transfer",
  "debt_payment",
  "saving_contribution",
] as const;

export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters.").max(60),
  type: z.enum(["income", "expense"]),
  isEssential: z.boolean().default(false),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).default("#023E8A"),
  parentId: z.string().trim().min(1).nullable().optional(),
  groupName: z.string().trim().min(1).max(40).optional(),
  icon: z.string().trim().max(16).default(""),
  isFavorite: z.boolean().default(false),
});

export const updateCategorySchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters.").max(60).optional(),
  isEssential: z.boolean().optional(),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  parentId: z.string().trim().min(1).nullable().optional(),
  groupName: z.string().trim().min(1).max(40).optional(),
  icon: z.string().trim().max(16).optional(),
  isFavorite: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const createTransactionSchema = z.object({
  type: z.enum(TRANSACTION_TYPES),
  amount: z.number().int().positive("The amount must be above 0."),
  adminFee: z.number().int().min(0).default(0),
  interestAmount: z.number().int().min(0).default(0),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "The date must look like YYYY-MM-DD."),
  accountId: z.string().min(1, "Choose an account."),
  destinationAccountId: z.string().nullable().optional(),
  categoryId: z.string().nullable().optional(),
  debtId: z.string().nullable().optional(),
  savingsGoalId: z.string().nullable().optional(),
  recurringId: z.string().nullable().optional(),
  note: z.string().trim().max(240).default(""),
  tags: z.array(z.string().trim().max(30)).max(5).default([]),
});

export const updateTransactionSchema = z.object({
  amount: z.number().int().positive("The amount must be above 0.").optional(),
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
  parentId: string | null;
  groupName: string;
  icon: string;
  isFavorite: boolean;
  sortOrder: number;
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
  categoryIcon: string | null;
  debtId: string | null;
  savingsGoalId: string | null;
  note: string;
  tags: string[];
  createdAt: string;
}

export interface TransactionListResult {
  transactions: TransactionRecord[];
  /** How many match, which is more than `transactions` holds once the limit cuts it off. */
  matchCount: number;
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
  category_icon?: string | null;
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
    categoryIcon: row.category_icon ?? null,
    debtId: row.debt_id,
    savingsGoalId: row.savings_goal_id,
    note: row.note,
    tags,
    createdAt: row.created_at,
  };
}

const categoryColumnsChecked = new WeakSet<object>();

export async function ensureCategoryColumns(d1: D1Database): Promise<void> {
  if (categoryColumnsChecked.has(d1)) return;
  try {
    const info = await d1.prepare("PRAGMA table_info(categories)").all<{ name: string }>();
    const cols = new Set((info.results ?? []).map((c) => c.name));
    if (!cols.has("parent_id")) {
      await d1.prepare("ALTER TABLE categories ADD COLUMN parent_id TEXT").run();
    }
    if (!cols.has("group_name")) {
      await d1.prepare("ALTER TABLE categories ADD COLUMN group_name TEXT NOT NULL DEFAULT 'OTHERS'").run();
    }
    if (!cols.has("icon")) {
      await d1.prepare("ALTER TABLE categories ADD COLUMN icon TEXT NOT NULL DEFAULT ''").run();
    }
    if (!cols.has("is_favorite")) {
      await d1.prepare("ALTER TABLE categories ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0").run();
    }
    if (!cols.has("sort_order")) {
      await d1.prepare("ALTER TABLE categories ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0").run();
    }
    categoryColumnsChecked.add(d1);
  } catch {
    categoryColumnsChecked.add(d1);
  }
}

interface RawCategoryRow {
  id: string;
  user_id: string;
  name: string;
  type: string;
  is_essential: number;
  color: string;
  is_default: number;
  parent_id: string | null;
  group_name: string;
  icon: string;
  is_favorite: number;
  sort_order: number;
}

function mapCategoryRow(r: RawCategoryRow): CategoryRecord {
  return {
    id: r.id,
    userId: r.user_id,
    name: r.name,
    type: r.type as "income" | "expense",
    isEssential: Boolean(r.is_essential),
    color: r.color,
    isDefault: Boolean(r.is_default),
    parentId: r.parent_id ?? null,
    groupName: r.group_name || (r.type === "income" ? "INCOME CATEGORIES" : "OTHERS"),
    icon: r.icon || "",
    isFavorite: Boolean(r.is_favorite),
    sortOrder: Number(r.sort_order ?? 0),
  };
}

/**
 * Losslessly upgrades legacy single-level user categories into the 2-level
 * grouped hierarchy while keeping every existing category ID intact so
 * existing transactions, budgets, and recurring rules stay 100% linked.
 */
async function upgradeUserCategoriesIfNeeded(
  d1: D1Database,
  userId: string,
  rows: RawCategoryRow[]
): Promise<boolean> {
  if (rows.length === 0) return false;
  const hasUpgradedExpense = rows.some(
    (r) => r.type === "expense" && (r.parent_id !== null || r.group_name === "DAILY NEEDS")
  );
  const incomeRows = rows.filter((r) => r.type === "income");
  const hasUpgradedIncome = incomeRows.some((r) => r.group_name === "INCOME CATEGORIES");

  if (hasUpgradedExpense && (incomeRows.length === 0 || hasUpgradedIncome)) {
    return false;
  }

  const targetTypes = new Set<"income" | "expense">();
  if (!hasUpgradedExpense) targetTypes.add("expense");
  if (!hasUpgradedIncome) targetTypes.add("income");

  const nowIso = new Date().toISOString();
  const byTypeAndLower = new Map<string, RawCategoryRow>();
  for (const r of rows) {
    if (targetTypes.has(r.type as "income" | "expense")) {
      byTypeAndLower.set(`${r.type}:${r.name.trim().toLowerCase()}`, r);
    }
  }

  const findExisting = (
    type: "income" | "expense",
    canonicalName: string,
    legacyNames?: readonly string[]
  ): RawCategoryRow | undefined => {
    const direct = byTypeAndLower.get(`${type}:${canonicalName.trim().toLowerCase()}`);
    if (direct) return direct;
    if (legacyNames) {
      for (const leg of legacyNames) {
        const hit = byTypeAndLower.get(`${type}:${leg.trim().toLowerCase()}`);
        if (hit) return hit;
      }
    }
    return undefined;
  };

  const parentStatements: D1PreparedStatement[] = [];
  const childStatements: D1PreparedStatement[] = [];
  const usedIds = new Set<string>();
  let sortIdx = 0;

  for (const seed of DEFAULT_USER_CATEGORIES) {
    sortIdx += 10;
    if (!targetTypes.has(seed.type)) continue;
    const existingParent = findExisting(seed.type, seed.name, seed.legacyNames);
    let parentId: string;

    if (existingParent && !usedIds.has(existingParent.id)) {
      parentId = existingParent.id;
      usedIds.add(parentId);
      parentStatements.push(
        d1
          .prepare(
            `UPDATE categories
             SET name = ?, is_essential = ?, color = ?, is_default = 1,
                 parent_id = NULL, group_name = ?, icon = ?, is_favorite = ?, sort_order = ?
             WHERE id = ? AND user_id = ?`
          )
          .bind(
            seed.name,
            seed.isEssential,
            seed.color,
            seed.groupName,
            seed.icon,
            seed.isFavorite ?? 0,
            sortIdx,
            parentId,
            userId
          )
      );
    } else {
      parentId = crypto.randomUUID();
      parentStatements.push(
        d1
          .prepare(
            `INSERT INTO categories (
               id, user_id, name, type, is_essential, color, is_default,
               parent_id, group_name, icon, is_favorite, sort_order, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, 1, NULL, ?, ?, ?, ?, ?)`
          )
          .bind(
            parentId,
            userId,
            seed.name,
            seed.type,
            seed.isEssential,
            seed.color,
            seed.groupName,
            seed.icon,
            seed.isFavorite ?? 0,
            sortIdx,
            nowIso
          )
      );
    }

    if (seed.children && seed.children.length > 0) {
      let childIdx = 0;
      for (const child of seed.children) {
        childIdx += 1;
        const existingChild = findExisting(seed.type, child.name, child.legacyNames);
        if (existingChild && !usedIds.has(existingChild.id)) {
          usedIds.add(existingChild.id);
          childStatements.push(
            d1
              .prepare(
                `UPDATE categories
                 SET name = ?, is_essential = ?, color = ?, is_default = 1,
                     parent_id = ?, group_name = ?, icon = ?, is_favorite = ?, sort_order = ?
                 WHERE id = ? AND user_id = ?`
              )
              .bind(
                child.name,
                seed.isEssential,
                seed.color,
                parentId,
                seed.groupName,
                child.icon,
                child.isFavorite ?? 0,
                childIdx,
                existingChild.id,
                userId
              )
          );
        } else {
          childStatements.push(
            d1
              .prepare(
                `INSERT INTO categories (
                   id, user_id, name, type, is_essential, color, is_default,
                   parent_id, group_name, icon, is_favorite, sort_order, created_at
                 ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`
              )
              .bind(
                crypto.randomUUID(),
                userId,
                child.name,
                seed.type,
                seed.isEssential,
                seed.color,
                parentId,
                seed.groupName,
                child.icon,
                child.isFavorite ?? 0,
                childIdx,
                nowIso
              )
          );
        }
      }
    }
  }

  // Handle leftover categories in upgraded types:
  // - Unused legacy default income categories (e.g. old Trading/Rental/Refunds/Commission) are removed cleanly.
  // - Any category referenced by transactions/recurring rules or custom user categories stays intact.
  const leftoverRows = rows.filter(
    (r) => targetTypes.has(r.type as "income" | "expense") && !usedIds.has(r.id)
  );
  const referencedIds = new Set<string>();
  if (leftoverRows.some((r) => r.type === "income" && r.is_default === 1)) {
    const [txRefs, recRefs] = await Promise.all([
      d1
        .prepare("SELECT DISTINCT category_id AS cid FROM transactions WHERE user_id = ? AND category_id IS NOT NULL")
        .bind(userId)
        .all<{ cid: string }>(),
      d1
        .prepare("SELECT DISTINCT category_id AS cid FROM recurring_rules WHERE user_id = ? AND category_id IS NOT NULL")
        .bind(userId)
        .all<{ cid: string }>(),
    ]);
    for (const ref of txRefs.results ?? []) referencedIds.add(ref.cid);
    for (const ref of recRefs.results ?? []) referencedIds.add(ref.cid);
  }

  for (const r of leftoverRows) {
    if (r.type === "income" && r.is_default === 1 && !referencedIds.has(r.id)) {
      childStatements.push(
        d1
          .prepare("DELETE FROM categories WHERE id = ? AND user_id = ?")
          .bind(r.id, userId)
      );
    } else {
      const fallbackGroup = r.type === "income" ? "INCOME CATEGORIES" : "OTHERS";
      parentStatements.push(
        d1
          .prepare(
            `UPDATE categories SET group_name = ?, sort_order = 999 WHERE id = ? AND user_id = ?`
          )
          .bind(fallbackGroup, r.id, userId)
      );
    }
  }

  const CHUNK_SIZE = 50;
  for (let i = 0; i < parentStatements.length; i += CHUNK_SIZE) {
    await d1.batch(parentStatements.slice(i, i + CHUNK_SIZE));
  }
  for (let i = 0; i < childStatements.length; i += CHUNK_SIZE) {
    await d1.batch(childStatements.slice(i, i + CHUNK_SIZE));
  }

  return true;
}

export async function listCategories(d1: D1Database, userId: string): Promise<CategoryRecord[]> {
  await ensureCategoryColumns(d1);

  const query = `SELECT id, user_id, name, type, is_essential, color, is_default,
                        parent_id, group_name, icon, is_favorite, sort_order
                 FROM categories
                 WHERE user_id = ?
                 ORDER BY type ASC, sort_order ASC, name ASC`;

  const firstPass = await d1.prepare(query).bind(userId).all<RawCategoryRow>();
  const upgraded = await upgradeUserCategoriesIfNeeded(d1, userId, firstPass.results);
  if (upgraded) {
    const refreshed = await d1.prepare(query).bind(userId).all<RawCategoryRow>();
    return refreshed.results.map(mapCategoryRow);
  }
  return firstPass.results.map(mapCategoryRow);
}

/**
 * The categories picked most often, for incomes and for expenses, most used first.
 * Only the category itself counts: an entry under a subcategory is not one for its parent.
 */
export async function listTopCategoryIds(
  d1: D1Database,
  userId: string,
  perType = 4
): Promise<string[]> {
  const { results } = await d1
    .prepare(
      `SELECT c.id, c.type
       FROM transactions t
       INNER JOIN categories c ON c.id = t.category_id AND c.user_id = t.user_id
       WHERE t.user_id = ? AND t.type = c.type
       GROUP BY c.id, c.type
       ORDER BY COUNT(*) DESC, MAX(t.date) DESC, c.name ASC`
    )
    .bind(userId)
    .all<{ id: string; type: "income" | "expense" }>();

  const taken = { income: 0, expense: 0 };
  return results.filter((row) => ++taken[row.type] <= perType).map((row) => row.id);
}

export async function createCategory(
  d1: D1Database,
  userId: string,
  input: z.infer<typeof createCategorySchema>
): Promise<CategoryRecord> {
  await ensureCategoryColumns(d1);

  let parentId: string | null = input.parentId ?? null;
  let type = input.type;
  let groupName =
    input.groupName?.trim().toUpperCase() ||
    (input.type === "income" ? "INCOME CATEGORIES" : "OTHERS");
  let isEssential = input.isEssential;
  let color = input.color;

  if (parentId) {
    const parent = await d1
      .prepare(
        `SELECT id, type, group_name, is_essential, color, parent_id
         FROM categories WHERE id = ? AND user_id = ?`
      )
      .bind(parentId, userId)
      .first<{
        id: string;
        type: string;
        group_name: string;
        is_essential: number;
        color: string;
        parent_id: string | null;
      }>();
    if (!parent) {
      throw new AppError("Parent category not found.", 404);
    }
    if (parent.parent_id) {
      throw new AppError("Subcategories can only be nested one level under a parent category.", 400);
    }
    type = parent.type as "income" | "expense";
    groupName = parent.group_name;
    isEssential = Boolean(parent.is_essential);
    color = parent.color;
  }

  const maxSortRow = await d1
    .prepare(
      `SELECT COALESCE(MAX(sort_order), 0) AS max_sort
       FROM categories
       WHERE user_id = ? AND type = ? AND (parent_id IS ? OR parent_id = ?)`
    )
    .bind(userId, type, parentId, parentId)
    .first<{ max_sort: number }>();

  const sortOrder = Number(maxSortRow?.max_sort ?? 0) + 10;
  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const icon = input.icon?.trim() || (type === "income" ? "💰" : "🏷️");

  await d1
    .prepare(
      `INSERT INTO categories (
         id, user_id, name, type, is_essential, color, is_default,
         parent_id, group_name, icon, is_favorite, sort_order, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      userId,
      input.name,
      type,
      isEssential ? 1 : 0,
      color,
      parentId,
      groupName,
      icon,
      input.isFavorite ? 1 : 0,
      sortOrder,
      nowIso
    )
    .run();

  return {
    id,
    userId,
    name: input.name,
    type,
    isEssential,
    color,
    isDefault: false,
    parentId,
    groupName,
    icon,
    isFavorite: input.isFavorite,
    sortOrder,
  };
}

export async function updateCategory(
  d1: D1Database,
  userId: string,
  categoryId: string,
  input: z.infer<typeof updateCategorySchema>
): Promise<CategoryRecord> {
  await ensureCategoryColumns(d1);

  const existing = await d1
    .prepare(
      `SELECT id, user_id, name, type, is_essential, color, is_default,
              parent_id, group_name, icon, is_favorite, sort_order
       FROM categories WHERE id = ? AND user_id = ?`
    )
    .bind(categoryId, userId)
    .first<RawCategoryRow>();

  if (!existing) {
    throw new AppError("Category not found.", 404);
  }

  const nextName = input.name ?? existing.name;
  let nextEssential =
    input.isEssential !== undefined ? (input.isEssential ? 1 : 0) : existing.is_essential;
  const nextColor = input.color ?? existing.color;
  const nextIcon = input.icon !== undefined ? input.icon.trim() : existing.icon;
  const nextFavorite =
    input.isFavorite !== undefined ? (input.isFavorite ? 1 : 0) : existing.is_favorite;
  const nextSortOrder = input.sortOrder ?? existing.sort_order;

  let nextParentId = existing.parent_id;
  let nextGroupName = input.groupName
    ? input.groupName.trim().toUpperCase()
    : existing.group_name;

  if (input.parentId !== undefined) {
    if (input.parentId === null) {
      nextParentId = null;
    } else {
      if (input.parentId === categoryId) {
        throw new AppError("A category cannot be its own parent.", 400);
      }
      const parent = await d1
        .prepare(
          `SELECT id, type, group_name, is_essential, parent_id
           FROM categories WHERE id = ? AND user_id = ?`
        )
        .bind(input.parentId, userId)
        .first<{
          id: string;
          type: string;
          group_name: string;
          is_essential: number;
          parent_id: string | null;
        }>();
      if (!parent || parent.type !== existing.type) {
        throw new AppError("Invalid parent category.", 400);
      }
      if (parent.parent_id) {
        throw new AppError("Subcategories can only be nested one level.", 400);
      }
      nextParentId = parent.id;
      nextGroupName = parent.group_name;
      nextEssential = parent.is_essential;
    }
  }

  const statements: D1PreparedStatement[] = [
    d1
      .prepare(
        `UPDATE categories
         SET name = ?, is_essential = ?, color = ?, parent_id = ?,
             group_name = ?, icon = ?, is_favorite = ?, sort_order = ?
         WHERE id = ? AND user_id = ?`
      )
      .bind(
        nextName,
        nextEssential,
        nextColor,
        nextParentId,
        nextGroupName,
        nextIcon,
        nextFavorite,
        nextSortOrder,
        categoryId,
        userId
      ),
  ];

  // Subcategories follow their parent: spending is mostly recorded on them, so without this
  // the emergency fund would not notice that the parent became essential.
  if (
    nextParentId === null &&
    (nextGroupName !== existing.group_name || nextEssential !== existing.is_essential)
  ) {
    statements.push(
      d1
        .prepare(
          `UPDATE categories SET group_name = ?, is_essential = ? WHERE parent_id = ? AND user_id = ?`
        )
        .bind(nextGroupName, nextEssential, categoryId, userId)
    );
  }

  await d1.batch(statements);

  return {
    id: existing.id,
    userId: existing.user_id,
    name: nextName,
    type: existing.type as "income" | "expense",
    isEssential: Boolean(nextEssential),
    color: nextColor,
    isDefault: Boolean(existing.is_default),
    parentId: nextParentId,
    groupName: nextGroupName,
    icon: nextIcon,
    isFavorite: Boolean(nextFavorite),
    sortOrder: nextSortOrder,
  };
}

export async function deleteCategory(
  d1: D1Database,
  userId: string,
  categoryId: string
): Promise<void> {
  await ensureCategoryColumns(d1);
  const existing = await d1
    .prepare("SELECT id FROM categories WHERE id = ? AND user_id = ?")
    .bind(categoryId, userId)
    .first<{ id: string }>();

  if (!existing) {
    throw new AppError("Category not found.", 404);
  }
  await d1.batch([
    d1
      .prepare("DELETE FROM categories WHERE parent_id = ? AND user_id = ?")
      .bind(categoryId, userId),
    d1
      .prepare("DELETE FROM categories WHERE id = ? AND user_id = ?")
      .bind(categoryId, userId),
  ]);
}

export async function listTransactions(
  d1: D1Database,
  userId: string,
  filters: {
    fromDate?: string;
    toDate?: string;
    accountId?: string;
    type?: TransactionType;
    /** A parent category brings its subcategories along, as in budgets and reports. */
    categoryId?: string;
    search?: string;
    limit?: number;
    /** For callers that show a few rows: the totals then cover those rows alone. */
    rowsOnly?: boolean;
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
    where.push("(t.category_id = ? OR c.parent_id = ?)");
    params.push(filters.categoryId, filters.categoryId);
  }
  if (filters.search && filters.search.trim().length > 0) {
    // Rows without a note or category show the name of their type, so that is searched too.
    where.push(
      `(LOWER(t.note) LIKE ?
        OR LOWER(COALESCE(c.name, '')) LIKE ?
        OR CASE t.type
             WHEN 'transfer' THEN 'transfers'
             WHEN 'saving_contribution' THEN 'savings'
             WHEN 'debt_payment' THEN 'debts'
             ELSE ''
           END LIKE ?)`
    );
    const term = `%${filters.search.trim().toLowerCase()}%`;
    params.push(term, term, term);
  }

  const limit = Math.min(500, Math.max(1, filters.limit ?? 200));

  await ensureCategoryColumns(d1);

  const { results } = await d1
    .prepare(
      `SELECT
         t.*,
         a.name AS account_name,
         a.bank_name AS account_bank_name,
         da.name AS destination_account_name,
         da.bank_name AS destination_bank_name,
         c.name AS category_name,
         c.color AS category_color,
         c.icon AS category_icon
       FROM transactions t
       INNER JOIN accounts a ON a.id = t.account_id
       LEFT JOIN accounts da ON da.id = t.destination_account_id
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE ${where.join(" AND ")}
       ORDER BY t.date DESC, t.created_at DESC
       LIMIT ?`
    )
    .bind(...params, limit)
    .all<RawTxRow>();

  const transactions = results.map(mapTxRow);
  let matchCount = transactions.length;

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

  // Rows past the limit still count: totals of a cut-off list would look right and be wrong.
  if (transactions.length === limit && !filters.rowsOnly) {
    const all = await d1
      .prepare(
        `SELECT
           COUNT(*) AS match_count,
           SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END) AS total_income,
           SUM(CASE
             WHEN t.type IN ('expense', 'debt_payment') THEN t.amount + t.admin_fee
             WHEN t.type IN ('transfer', 'saving_contribution') THEN t.admin_fee
             ELSE 0
           END) AS total_expense
         FROM transactions t
         INNER JOIN accounts a ON a.id = t.account_id
         LEFT JOIN categories c ON c.id = t.category_id
         WHERE ${where.join(" AND ")}`
      )
      .bind(...params)
      .first<{ match_count: number; total_income: number; total_expense: number }>();
    if (all) {
      matchCount = Number(all.match_count);
      totalIncome = Number(all.total_income);
      totalExpense = Number(all.total_expense);
    }
  }

  const netCashflow = totalIncome - totalExpense;
  const savingsRatePercent =
    totalIncome > 0 ? Math.round((netCashflow / totalIncome) * 100) : 0;

  return {
    transactions,
    matchCount,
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
    throw new AppError("Account not found.", 404);
  }
  if (account.isArchived) {
    throw new AppError("This account is archived.", 400);
  }

  if (input.categoryId) {
    const cat = await d1
      .prepare("SELECT id FROM categories WHERE id = ? AND user_id = ?")
      .bind(input.categoryId, userId)
      .first<{ id: string }>();
    if (!cat) {
      throw new AppError("Category not found.", 404);
    }
  }

  let destinationAccountId = input.destinationAccountId ?? null;
  if (input.type === "transfer" || input.type === "saving_contribution") {
    if (!destinationAccountId) {
      throw new AppError("Choose the account to transfer to.", 400);
    }
    if (destinationAccountId === input.accountId) {
      throw new AppError("Choose two different accounts.", 400);
    }
    const dest = await getAccountById(d1, userId, destinationAccountId);
    if (!dest) {
      throw new AppError("The account to transfer to was not found.", 404);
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
      throw new AppError("Debt not found.", 404);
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
    throw new AppError("Transaction not found.", 404);
  }

  const nextAccountId = input.accountId ?? existing.account_id;
  if (nextAccountId !== existing.account_id) {
    const targetAcc = await getAccountById(d1, userId, nextAccountId);
    if (!targetAcc) {
      throw new AppError("The new account was not found.", 404);
    }
  }

  if (input.categoryId) {
    const cat = await d1
      .prepare("SELECT id FROM categories WHERE id = ? AND user_id = ?")
      .bind(input.categoryId, userId)
      .first<{ id: string }>();
    if (!cat) {
      throw new AppError("Category not found.", 404);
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
      recurring_id: string | null;
    }>();

  if (!existing) {
    throw new AppError("Transaction not found.", 404);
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

  // Without its payment the bill is due again, instead of only next month.
  const dueAgain = existing.recurring_id
    ? await dueAgainAfterDeleting(d1, userId, existing.recurring_id, txId)
    : null;
  if (dueAgain) {
    statements.push(
      d1
        .prepare(
          `UPDATE recurring_rules SET next_run_date = ?, updated_at = ?
           WHERE id = ? AND user_id = ? AND next_run_date = ?`
        )
        .bind(dueAgain.due, nowIso, existing.recurring_id, userId, dueAgain.movedTo)
    );
  }

  statements.push(
    d1.prepare("DELETE FROM transactions WHERE id = ? AND user_id = ?").bind(txId, userId)
  );

  await d1.batch(statements);
}
