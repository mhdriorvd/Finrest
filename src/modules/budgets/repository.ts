import { z } from "zod";
import { AppError } from "@/src/lib/api/http";
import { ensureCategoryColumns } from "@/src/modules/transactions/repository";

export const upsertBudgetSchema = z.object({
  categoryId: z.string().min(1, "Choose an expense category."),
  month: z.string().regex(/^\d{4}-\d{2}$/, "The month must look like YYYY-MM."),
  limitAmount: z.number().int().positive("The limit must be above 0."),
});

export interface BudgetItem {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon?: string;
  isEssential: boolean;
  month: string;
  limitAmount: number;
  spentAmount: number;
  remainingAmount: number;
  usagePercent: number;
  status: "safe" | "warning" | "overbudget";
}

export function getPreviousMonthISO(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const prev = new Date(Date.UTC(y, m - 2, 1));
  return `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function listBudgetsForMonth(
  d1: D1Database,
  userId: string,
  month: string
): Promise<{
  month: string;
  totalLimit: number;
  totalSpent: number;
  warningCount: number;
  overbudgetCount: number;
  items: BudgetItem[];
}> {
  await ensureCategoryColumns(d1);
  const startDate = `${month}-01`;
  const endDate = `${month}-31`;

  const { results } = await d1
    .prepare(
      `SELECT
         b.id,
         b.category_id,
         c.name AS category_name,
         c.color AS category_color,
         c.icon AS category_icon,
         c.is_essential,
         b.month,
         b.limit_amount,
         COALESCE((
           SELECT SUM(t.amount + t.admin_fee)
           FROM transactions t
           LEFT JOIN categories tc ON tc.id = t.category_id AND tc.user_id = b.user_id
           WHERE t.user_id = b.user_id
             AND t.type = 'expense'
             AND t.date >= ?
             AND t.date <= ?
             AND (t.category_id = b.category_id OR tc.parent_id = b.category_id)
         ), 0) AS spent_amount
       FROM budgets b
       INNER JOIN categories c ON c.id = b.category_id AND c.user_id = b.user_id
       WHERE b.user_id = ? AND b.month = ?
       ORDER BY (CAST(spent_amount AS REAL) / b.limit_amount) DESC, c.name ASC`
    )
    .bind(startDate, endDate, userId, month)
    .all<{
      id: string;
      category_id: string;
      category_name: string;
      category_color: string;
      category_icon?: string;
      is_essential: number;
      month: string;
      limit_amount: number;
      spent_amount: number;
    }>();

  let totalLimit = 0;
  let totalSpent = 0;
  let warningCount = 0;
  let overbudgetCount = 0;

  const items: BudgetItem[] = results.map((row) => {
    const limitAmount = Number(row.limit_amount);
    const spentAmount = Number(row.spent_amount);
    const remainingAmount = limitAmount - spentAmount;
    const usagePercent = limitAmount > 0 ? Math.round((spentAmount / limitAmount) * 100) : 0;
    // A limit used to the last rupiah is not over it yet, and neither is 99.6% rounded up.
    const status: BudgetItem["status"] =
      remainingAmount < 0 ? "overbudget" : usagePercent >= 80 ? "warning" : "safe";

    totalLimit += limitAmount;
    totalSpent += spentAmount;
    if (status === "warning") warningCount += 1;
    if (status === "overbudget") overbudgetCount += 1;

    return {
      id: row.id,
      categoryId: row.category_id,
      categoryName: row.category_name,
      categoryColor: row.category_color,
      categoryIcon: row.category_icon || undefined,
      isEssential: Boolean(row.is_essential),
      month: row.month,
      limitAmount,
      spentAmount,
      remainingAmount,
      usagePercent,
      status,
    };
  });

  return {
    month,
    totalLimit,
    totalSpent,
    warningCount,
    overbudgetCount,
    items,
  };
}

export async function upsertBudget(
  d1: D1Database,
  userId: string,
  input: z.infer<typeof upsertBudgetSchema>
): Promise<{ id: string }> {
  const cat = await d1
    .prepare("SELECT id, type FROM categories WHERE id = ? AND user_id = ?")
    .bind(input.categoryId, userId)
    .first<{ id: string; type: string }>();

  if (!cat) {
    throw new AppError("Category not found.", 404);
  }
  if (cat.type !== "expense") {
    throw new AppError("A budget can only be set for an expense category.", 400);
  }

  const nowIso = new Date().toISOString();
  const id = crypto.randomUUID();
  await d1
    .prepare(
      `INSERT INTO budgets (id, user_id, category_id, month, limit_amount, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, category_id, month) DO UPDATE SET
         limit_amount = excluded.limit_amount,
         updated_at = excluded.updated_at`
    )
    .bind(id, userId, input.categoryId, input.month, input.limitAmount, nowIso, nowIso)
    .run();

  const saved = await d1
    .prepare("SELECT id FROM budgets WHERE user_id = ? AND category_id = ? AND month = ?")
    .bind(userId, input.categoryId, input.month)
    .first<{ id: string }>();

  return { id: saved?.id ?? id };
}

export async function deleteBudget(
  d1: D1Database,
  userId: string,
  budgetId: string
): Promise<void> {
  const res = await d1
    .prepare("DELETE FROM budgets WHERE id = ? AND user_id = ?")
    .bind(budgetId, userId)
    .run();

  if (Number(res.meta.changes ?? 0) === 0) {
    throw new AppError("Budget not found.", 404);
  }
}

export async function copyBudgetsFromPreviousMonth(
  d1: D1Database,
  userId: string,
  targetMonth: string
): Promise<{ copiedCount: number }> {
  const prevMonth = getPreviousMonthISO(targetMonth);
  const { results: prevBudgets } = await d1
    .prepare("SELECT category_id, limit_amount FROM budgets WHERE user_id = ? AND month = ?")
    .bind(userId, prevMonth)
    .all<{ category_id: string; limit_amount: number }>();

  if (prevBudgets.length === 0) {
    return { copiedCount: 0 };
  }

  const nowIso = new Date().toISOString();
  const statements = prevBudgets.map((b) =>
    d1
      .prepare(
        `INSERT OR IGNORE INTO budgets (id, user_id, category_id, month, limit_amount, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(crypto.randomUUID(), userId, b.category_id, targetMonth, b.limit_amount, nowIso, nowIso)
  );

  const results = await d1.batch(statements);
  const copiedCount = results.reduce((sum, r) => sum + Number(r.meta.changes ?? 0), 0);
  return { copiedCount };
}
