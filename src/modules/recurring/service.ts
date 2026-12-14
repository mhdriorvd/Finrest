import { z } from "zod";
import { AppError } from "@/src/lib/api/http";
import { getTodayISO } from "@/src/lib/format/currency";
import { getAccountById } from "@/src/modules/accounts/repository";

export const createRecurringSchema = z.object({
  title: z.string().trim().min(2, "Judul jadwal minimal 2 karakter.").max(100),
  type: z.enum(["income", "expense"]),
  amount: z.number().int().positive("Nominal harus lebih dari 0."),
  accountId: z.string().min(1, "Pilih rekening."),
  categoryId: z.string().nullable().optional(),
  frequency: z.enum(["weekly", "monthly", "yearly"]).default("monthly"),
  nextRunDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD."),
  autoPost: z.boolean().default(false),
  note: z.string().trim().max(200).default(""),
});

export const updateRecurringSchema = createRecurringSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export interface RecurringRuleRecord {
  id: string;
  userId: string;
  title: string;
  type: "income" | "expense";
  amount: number;
  accountId: string;
  accountName: string;
  accountBankName: string;
  categoryId: string | null;
  categoryName: string | null;
  frequency: "weekly" | "monthly" | "yearly";
  nextRunDate: string;
  autoPost: boolean;
  isActive: boolean;
  note: string;
}

export interface DueReminderItem {
  id: string;
  source: "recurring" | "debt";
  sourceId: string;
  title: string;
  type: "income" | "expense" | "debt_payment";
  amount: number;
  dueDate: string;
  daysUntilDue: number;
  urgency: "overdue" | "today" | "h1" | "h3" | "upcoming";
  urgencyLabel: string;
  accountId: string | null;
  paymentBankName: string;
  paymentAccountNumber: string;
}

export function advanceDateByFrequency(
  isoDate: string,
  frequency: "weekly" | "monthly" | "yearly"
): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (frequency === "weekly") {
    dt.setUTCDate(dt.getUTCDate() + 7);
  } else if (frequency === "monthly") {
    const targetMonth = dt.getUTCMonth() + 1;
    dt.setUTCDate(1);
    dt.setUTCMonth(targetMonth);
    const maxDay = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
    dt.setUTCDate(Math.min(d, maxDay));
  } else {
    dt.setUTCFullYear(dt.getUTCFullYear() + 1);
  }
  const ny = dt.getUTCFullYear();
  const nm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const nd = String(dt.getUTCDate()).padStart(2, "0");
  return `${ny}-${nm}-${nd}`;
}

function diffDaysISO(fromISO: string, toISO: string): number {
  const [fy, fm, fd] = fromISO.split("-").map(Number);
  const [ty, tm, td] = toISO.split("-").map(Number);
  const a = Date.UTC(fy, fm - 1, fd);
  const b = Date.UTC(ty, tm - 1, td);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

function classifyUrgency(days: number): {
  urgency: DueReminderItem["urgency"];
  urgencyLabel: string;
} {
  if (days < 0) {
    const overdue = Math.abs(days);
    return { urgency: "overdue", urgencyLabel: `Overdue by ${overdue} ${overdue === 1 ? "day" : "days"}` };
  }
  if (days === 0) return { urgency: "today", urgencyLabel: "Due today" };
  if (days === 1) return { urgency: "h1", urgencyLabel: "Due tomorrow" };
  if (days <= 3) return { urgency: "h3", urgencyLabel: `In ${days} days` };
  return { urgency: "upcoming", urgencyLabel: `In ${days} days` };
}

export async function listRecurringRules(
  d1: D1Database,
  userId: string
): Promise<RecurringRuleRecord[]> {
  const { results } = await d1
    .prepare(
      `SELECT
         r.*,
         a.name AS account_name,
         a.bank_name AS account_bank_name,
         c.name AS category_name
       FROM recurring_rules r
       INNER JOIN accounts a ON a.id = r.account_id AND a.user_id = r.user_id
       LEFT JOIN categories c ON c.id = r.category_id AND c.user_id = r.user_id
       WHERE r.user_id = ?
       ORDER BY r.is_active DESC, r.next_run_date ASC`
    )
    .bind(userId)
    .all<{
      id: string;
      user_id: string;
      title: string;
      type: string;
      amount: number;
      account_id: string;
      account_name: string;
      account_bank_name: string;
      category_id: string | null;
      category_name: string | null;
      frequency: string;
      next_run_date: string;
      auto_post: number;
      is_active: number;
      note: string;
    }>();

  return results.map((r) => ({
    id: r.id,
    userId: r.user_id,
    title: r.title,
    type: r.type as "income" | "expense",
    amount: Number(r.amount),
    accountId: r.account_id,
    accountName: r.account_name,
    accountBankName: r.account_bank_name,
    categoryId: r.category_id,
    categoryName: r.category_name,
    frequency: r.frequency as "weekly" | "monthly" | "yearly",
    nextRunDate: r.next_run_date,
    autoPost: Boolean(r.auto_post),
    isActive: Boolean(r.is_active),
    note: r.note,
  }));
}

export async function createRecurringRule(
  d1: D1Database,
  userId: string,
  input: z.infer<typeof createRecurringSchema>
): Promise<{ id: string }> {
  const acc = await getAccountById(d1, userId, input.accountId);
  if (!acc) {
    throw new AppError("Rekening tidak ditemukan.", 404);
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
    throw new AppError("Jadwal berulang tidak ditemukan.", 404);
  }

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
    throw new AppError("Jadwal berulang tidak ditemukan.", 404);
  }
}

export async function executeRecurringRule(
  d1: D1Database,
  userId: string,
  ruleId: string,
  override?: { amount?: number; date?: string }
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
      frequency: "weekly" | "monthly" | "yearly";
      next_run_date: string;
      note: string;
    }>();

  if (!rule) {
    throw new AppError("Jadwal berulang tidak ditemukan.", 404);
  }

  const amount = override?.amount ?? Number(rule.amount);
  const date = override?.date ?? rule.next_run_date;
  const nextRunDate = advanceDateByFrequency(rule.next_run_date, rule.frequency);
  const txId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const balanceDeltaSql =
    rule.type === "income"
      ? "UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ? AND user_id = ?"
      : "UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ? AND user_id = ?";

  await d1.batch([
    d1
      .prepare(
        `INSERT INTO transactions (
           id, user_id, type, amount, admin_fee, interest_amount, date,
           account_id, destination_account_id, category_id, debt_id, savings_goal_id,
           recurring_id, note, tags_json, created_at, updated_at
         ) VALUES (?, ?, ?, ?, 0, 0, ?, ?, NULL, ?, NULL, NULL, ?, ?, '[]', ?, ?)`
      )
      .bind(
        txId,
        userId,
        rule.type,
        amount,
        date,
        rule.account_id,
        rule.category_id,
        rule.id,
        rule.note || rule.title,
        nowIso,
        nowIso
      ),
    d1.prepare(balanceDeltaSql).bind(amount, nowIso, rule.account_id, userId),
    d1
      .prepare("UPDATE recurring_rules SET next_run_date = ?, updated_at = ? WHERE id = ? AND user_id = ?")
      .bind(nextRunDate, nowIso, rule.id, userId),
  ]);

  return { transactionId: txId, nextRunDate };
}

export async function listDueReminders(
  d1: D1Database,
  userId: string,
  todayISO = getTodayISO()
): Promise<DueReminderItem[]> {
  const currentMonth = todayISO.slice(0, 7);
  const [yearNum, monthNum] = currentMonth.split("-").map(Number);
  const maxDayThisMonth = new Date(Date.UTC(yearNum, monthNum, 0)).getUTCDate();

  const [{ results: rules }, { results: activeDebts }, { results: paidDebtsThisMonth }] =
    await Promise.all([
      d1
        .prepare("SELECT * FROM recurring_rules WHERE user_id = ? AND is_active = 1")
        .bind(userId)
        .all<{
          id: string;
          title: string;
          type: "income" | "expense";
          amount: number;
          account_id: string;
          next_run_date: string;
        }>(),
      d1
        .prepare("SELECT * FROM debts WHERE user_id = ? AND status = 'active' AND remaining_amount > 0")
        .bind(userId)
        .all<{
          id: string;
          name: string;
          minimum_payment: number;
          remaining_amount: number;
          due_day: number;
          default_source_account_id: string | null;
          payment_bank_name: string;
          payment_account_number: string;
        }>(),
      d1
        .prepare(
          `SELECT DISTINCT debt_id FROM transactions
           WHERE user_id = ? AND type = 'debt_payment' AND debt_id IS NOT NULL
             AND date >= ? AND date <= ?`
        )
        .bind(userId, `${currentMonth}-01`, `${currentMonth}-31`)
        .all<{ debt_id: string }>(),
    ]);

  const paidDebtSet = new Set(paidDebtsThisMonth.map((r) => r.debt_id));
  const reminders: DueReminderItem[] = [];

  for (const r of rules) {
    const days = diffDaysISO(todayISO, r.next_run_date);
    if (days <= 7) {
      const { urgency, urgencyLabel } = classifyUrgency(days);
      reminders.push({
        id: `rec:${r.id}`,
        source: "recurring",
        sourceId: r.id,
        title: r.title,
        type: r.type,
        amount: Number(r.amount),
        dueDate: r.next_run_date,
        daysUntilDue: days,
        urgency,
        urgencyLabel,
        accountId: r.account_id,
        paymentBankName: "",
        paymentAccountNumber: "",
      });
    }
  }

  for (const d of activeDebts) {
    if (paidDebtSet.has(d.id)) {
      continue;
    }
    const clampedDay = Math.min(Math.max(1, Number(d.due_day)), maxDayThisMonth);
    const dueDate = `${currentMonth}-${String(clampedDay).padStart(2, "0")}`;
    const days = diffDaysISO(todayISO, dueDate);
    if (days <= 7) {
      const { urgency, urgencyLabel } = classifyUrgency(days);
      reminders.push({
        id: `debt:${d.id}`,
        source: "debt",
        sourceId: d.id,
        title: `${d.name} payment`,
        type: "debt_payment",
        amount: Math.min(Number(d.minimum_payment), Number(d.remaining_amount)),
        dueDate,
        daysUntilDue: days,
        urgency,
        urgencyLabel,
        accountId: d.default_source_account_id,
        paymentBankName: d.payment_bank_name,
        paymentAccountNumber: d.payment_account_number,
      });
    }
  }

  return reminders.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
}
