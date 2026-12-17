import { z } from "zod";
import { AppError } from "@/src/lib/api/http";
import {
  classifyUrgency,
  countDueBy,
  dayInMonth,
  daysBetween,
  dueTags,
  nextDueDate,
  settledDueDate,
  type Frequency,
  type Urgency,
} from "@/src/lib/finance/due-dates";
import { getTodayISO } from "@/src/lib/format/currency";
import { getAccountById } from "@/src/modules/accounts/repository";

export const createRecurringSchema = z.object({
  title: z.string().trim().min(2, "The title needs at least 2 characters.").max(100),
  type: z.enum(["income", "expense"]),
  amount: z.number().int().positive("The amount must be above 0."),
  accountId: z.string().min(1, "Choose an account."),
  categoryId: z.string().nullable().optional(),
  frequency: z.enum(["weekly", "monthly", "yearly"]).default("monthly"),
  nextRunDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "The date must look like YYYY-MM-DD."),
  autoPost: z.boolean().default(false),
  note: z.string().trim().max(200).default(""),
});

export const updateRecurringSchema = createRecurringSchema.partial().extend({
  isActive: z.boolean().optional(),
});

/** One bill or income with its nearest due date. Debts are bills too, with their monthly payment. */
export interface BillRecord {
  id: string;
  source: "recurring" | "debt";
  sourceId: string;
  title: string;
  type: "income" | "expense" | "debt_payment";
  amount: number;
  dueDate: string;
  daysUntilDue: number;
  urgency: Urgency;
  urgencyLabel: string;
  /** How many times it is still due this month, missed ones included. */
  dueThisMonth: number;
  frequency: Frequency;
  accountId: string | null;
  accountName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryIcon: string | null;
  creditor: string;
  paymentBankName: string;
  paymentAccountNumber: string;
}

export interface BillsOverview {
  month: string;
  /** By due date. */
  bills: BillRecord[];
  income: BillRecord[];
  /** Payments made this month, for bills and debts together. */
  paidCount: number;
}

/** A schedule only points at things of its own user. */
async function checkOwnership(
  d1: D1Database,
  userId: string,
  input: { accountId?: string; categoryId?: string | null }
): Promise<void> {
  if (input.accountId && !(await getAccountById(d1, userId, input.accountId))) {
    throw new AppError("Account not found.", 404);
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
}

export async function createRecurringRule(
  d1: D1Database,
  userId: string,
  input: z.infer<typeof createRecurringSchema>
): Promise<{ id: string }> {
  await checkOwnership(d1, userId, input);

  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  await d1
    .prepare(
      `INSERT INTO recurring_rules (
         id, user_id, title, type, amount, account_id, category_id,
         frequency, next_run_date, auto_post, is_active, note, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
    )
    .bind(
      id,
      userId,
      input.title,
      input.type,
      input.amount,
      input.accountId,
      input.categoryId ?? null,
      input.frequency,
      input.nextRunDate,
      input.autoPost ? 1 : 0,
      input.note,
      nowIso,
      nowIso
    )
    .run();

  return { id };
}

export async function updateRecurringRule(
  d1: D1Database,
  userId: string,
  ruleId: string,
  input: z.infer<typeof updateRecurringSchema>
): Promise<void> {
  const existing = await d1
    .prepare("SELECT * FROM recurring_rules WHERE id = ? AND user_id = ?")
    .bind(ruleId, userId)
    .first<{
      id: string;
      title: string;
      type: string;
      amount: number;
      account_id: string;
      category_id: string | null;
      frequency: string;
      next_run_date: string;
      auto_post: number;
      is_active: number;
      note: string;
    }>();

  if (!existing) {
    throw new AppError("Schedule not found.", 404);
  }
  await checkOwnership(d1, userId, input);

  const nowIso = new Date().toISOString();
  await d1
    .prepare(
      `UPDATE recurring_rules
       SET title = ?, type = ?, amount = ?, account_id = ?, category_id = ?,
           frequency = ?, next_run_date = ?, auto_post = ?, is_active = ?, note = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`
    )
    .bind(
      input.title ?? existing.title,
      input.type ?? existing.type,
      input.amount ?? existing.amount,
      input.accountId ?? existing.account_id,
      input.categoryId !== undefined ? input.categoryId : existing.category_id,
      input.frequency ?? existing.frequency,
      input.nextRunDate ?? existing.next_run_date,
      input.autoPost !== undefined ? (input.autoPost ? 1 : 0) : existing.auto_post,
      input.isActive !== undefined ? (input.isActive ? 1 : 0) : existing.is_active,
      input.note ?? existing.note,
      nowIso,
      ruleId,
      userId
    )
    .run();
}

export async function deleteRecurringRule(
  d1: D1Database,
  userId: string,
  ruleId: string
): Promise<void> {
  const res = await d1
    .prepare("DELETE FROM recurring_rules WHERE id = ? AND user_id = ?")
    .bind(ruleId, userId)
    .run();
  if (Number(res.meta.changes ?? 0) === 0) {
    throw new AppError("Schedule not found.", 404);
  }
}

async function listSettledDueDates(
  d1: D1Database,
  userId: string,
  ruleId: string
): Promise<{ id: string; due: string }[]> {
  const { results } = await d1
    .prepare("SELECT id, date, tags_json FROM transactions WHERE recurring_id = ? AND user_id = ?")
    .bind(ruleId, userId)
    .all<{ id: string; date: string; tags_json: string }>();
  return results.map((r) => ({ id: r.id, due: settledDueDate(r) }));
}

function latestBefore(settled: readonly { due: string }[], due: string): string | undefined {
  return settled
    .map((s) => s.due)
    .filter((d) => d < due)
    .sort()
    .at(-1);
}

/** Records the payment that is due and moves the schedule on. Each due date is recorded once. */
export async function executeRecurringRule(
  d1: D1Database,
  userId: string,
  ruleId: string,
  input: { amount?: number; date?: string; dueDate?: string } = {}
): Promise<{ transactionId: string; nextRunDate: string }> {
  const rule = await d1
    .prepare("SELECT * FROM recurring_rules WHERE id = ? AND user_id = ?")
    .bind(ruleId, userId)
    .first<{
      id: string;
      title: string;
      type: "income" | "expense";
      amount: number;
      account_id: string;
      category_id: string | null;
      frequency: Frequency;
      next_run_date: string;
      note: string;
    }>();

  if (!rule) {
    throw new AppError("Schedule not found.", 404);
  }

  if ((await getAccountById(d1, userId, rule.account_id))?.isArchived) {
    throw new AppError(
      `The account of ${rule.title} is archived. Choose another one under Edit.`,
      400
    );
  }

  const due = input.dueDate ?? rule.next_run_date;
  const amount = input.amount ?? Number(rule.amount);
  const previousDue = latestBefore(await listSettledDueDates(d1, userId, ruleId), due);
  const nextRunDate = nextDueDate(due, rule.frequency, previousDue);
  const txId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const delta = rule.type === "income" ? amount : -amount;
  // The schedule moves on in the same batch, so a second tap finds nothing that is still due.
  const stillDue =
    "EXISTS (SELECT 1 FROM recurring_rules WHERE id = ? AND user_id = ? AND next_run_date = ?)";

  const [inserted] = await d1.batch([
    d1
      .prepare(
        `INSERT INTO transactions (
           id, user_id, type, amount, admin_fee, interest_amount, date,
           account_id, destination_account_id, category_id, debt_id, savings_goal_id,
           recurring_id, note, tags_json, created_at, updated_at
         ) SELECT ?, ?, ?, ?, 0, 0, ?, ?, NULL, ?, NULL, NULL, ?, ?, ?, ?, ? WHERE ${stillDue}`
      )
      .bind(
        txId,
        userId,
        rule.type,
        amount,
        input.date ?? getTodayISO(),
        rule.account_id,
        rule.category_id,
        rule.id,
        rule.note || rule.title,
        dueTags(due),
        nowIso,
        nowIso,
        rule.id,
        userId,
        due
      ),
    d1
      .prepare(
        `UPDATE accounts SET current_balance = current_balance + ?, updated_at = ?
         WHERE id = ? AND user_id = ? AND ${stillDue}`
      )
      .bind(delta, nowIso, rule.account_id, userId, rule.id, userId, due),
    d1
      .prepare(
        `UPDATE recurring_rules SET next_run_date = ?, updated_at = ?
         WHERE id = ? AND user_id = ? AND next_run_date = ?`
      )
      .bind(nextRunDate, nowIso, rule.id, userId, due),
  ]);

  if (Number(inserted.meta.changes ?? 0) === 0) {
    throw new AppError(`${rule.title} is already recorded for this date.`, 409);
  }
  return { transactionId: txId, nextRunDate };
}

/**
 * Where a schedule goes back to when one of its payments is deleted: the due date it settled, but
 * only for the last one, and not when the schedule was changed or paid twice since.
 */
export async function dueAgainAfterDeleting(
  d1: D1Database,
  userId: string,
  ruleId: string,
  transactionId: string
): Promise<{ due: string; movedTo: string } | null> {
  const [rule, settled] = await Promise.all([
    d1
      .prepare("SELECT frequency, next_run_date FROM recurring_rules WHERE id = ? AND user_id = ?")
      .bind(ruleId, userId)
      .first<{ frequency: Frequency; next_run_date: string }>(),
    listSettledDueDates(d1, userId, ruleId),
  ]);
  const own = settled.find((s) => s.id === transactionId);
  if (!rule || !own || settled.some((s) => s !== own && s.due === own.due)) return null;
  const movedTo = nextDueDate(own.due, rule.frequency, latestBefore(settled, own.due));
  return movedTo === rule.next_run_date ? { due: own.due, movedTo } : null;
}

export async function getBillsOverview(
  d1: D1Database,
  userId: string,
  todayISO: string
): Promise<BillsOverview> {
  const month = todayISO.slice(0, 7);
  const nextMonth = nextDueDate(`${month}-01`, "monthly").slice(0, 7);

  const [{ results: rules }, { results: debts }, { results: paid }] = await Promise.all([
    d1
      .prepare(
        `SELECT r.*, a.name AS account_name, c.name AS category_name, c.icon AS category_icon
         FROM recurring_rules r
         INNER JOIN accounts a ON a.id = r.account_id AND a.user_id = r.user_id
         LEFT JOIN categories c ON c.id = r.category_id AND c.user_id = r.user_id
         WHERE r.user_id = ? AND r.is_active = 1`
      )
      .bind(userId)
      .all<{
        id: string;
        title: string;
        type: "income" | "expense";
        amount: number;
        account_id: string;
        account_name: string;
        category_id: string | null;
        category_name: string | null;
        category_icon: string | null;
        frequency: Frequency;
        next_run_date: string;
      }>(),
    d1
      .prepare("SELECT * FROM debts WHERE user_id = ? AND status = 'active' AND remaining_amount > 0")
      .bind(userId)
      .all<{
        id: string;
        name: string;
        creditor: string;
        minimum_payment: number;
        remaining_amount: number;
        due_day: number;
        default_source_account_id: string | null;
        payment_bank_name: string;
        payment_account_number: string;
      }>(),
    d1
      .prepare(
        `SELECT debt_id, COUNT(*) AS payments FROM transactions
         WHERE user_id = ? AND date >= ? AND date <= ?
           AND ((type = 'debt_payment' AND debt_id IS NOT NULL)
             OR (type = 'expense' AND recurring_id IS NOT NULL))
         GROUP BY debt_id`
      )
      .bind(userId, `${month}-01`, `${month}-31`)
      .all<{ debt_id: string | null; payments: number }>(),
  ]);

  function withDue(dueDate: string, frequency: Frequency) {
    const daysUntilDue = daysBetween(todayISO, dueDate);
    return {
      dueDate,
      daysUntilDue,
      ...classifyUrgency(daysUntilDue),
      dueThisMonth: countDueBy(month, dueDate, frequency),
      frequency,
    };
  }

  const scheduled = rules.map(
    (r): BillRecord => ({
      id: `rec:${r.id}`,
      source: "recurring",
      sourceId: r.id,
      title: r.title,
      type: r.type,
      amount: Number(r.amount),
      ...withDue(r.next_run_date, r.frequency),
      accountId: r.account_id,
      accountName: r.account_name,
      categoryId: r.category_id,
      categoryName: r.category_name,
      categoryIcon: r.category_icon,
      creditor: "",
      paymentBankName: "",
      paymentAccountNumber: "",
    })
  );

  // Any payment in a month settles the debt for that month.
  const paidDebts = new Set(paid.map((p) => p.debt_id));
  const payments = debts.map(
    (d): BillRecord => ({
      id: `debt:${d.id}`,
      source: "debt",
      sourceId: d.id,
      title: d.name,
      type: "debt_payment",
      amount: Math.min(Number(d.minimum_payment), Number(d.remaining_amount)),
      ...withDue(
        dayInMonth(paidDebts.has(d.id) ? nextMonth : month, Number(d.due_day)),
        "monthly"
      ),
      accountId: d.default_source_account_id,
      accountName: null,
      categoryId: null,
      categoryName: null,
      categoryIcon: null,
      creditor: d.creditor,
      paymentBankName: d.payment_bank_name,
      paymentAccountNumber: d.payment_account_number,
    })
  );

  const byDue = (a: BillRecord, b: BillRecord) =>
    a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title);
  return {
    month,
    bills: [...scheduled.filter((b) => b.type === "expense"), ...payments].sort(byDue),
    income: scheduled.filter((b) => b.type === "income").sort(byDue),
    // Several payments to one debt still settle one bill.
    paidCount: paid.reduce((sum, p) => sum + (p.debt_id === null ? Number(p.payments) : 1), 0),
  };
}

/** What is overdue or due in the next 7 days, for Home. */
export async function listDueReminders(
  d1: D1Database,
  userId: string,
  todayISO = getTodayISO()
): Promise<BillRecord[]> {
  const { bills, income } = await getBillsOverview(d1, userId, todayISO);
  return [...bills, ...income]
    .filter((b) => b.daysUntilDue <= 7)
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue);
}
