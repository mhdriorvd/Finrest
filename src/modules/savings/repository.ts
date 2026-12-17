import { z } from "zod";
import { AppError } from "@/src/lib/api/http";
import {
  calculateEmergencyFund,
  calculateSavingsGoalProgress,
  type DependentStatus,
  type EmergencyFundCalculation,
  type SavingsGoalProgress,
} from "@/src/lib/finance/savings-planner";
import { getTodayISO } from "@/src/lib/format/currency";
import { getAccountById } from "@/src/modules/accounts/repository";

const inlineNewAccountSchema = z.object({
  name: z.string().trim().min(2, "The new account name needs at least 2 characters.").max(80),
  bankName: z.string().trim().min(2, "Enter the bank name.").max(60),
  accountNumber: z
    .string()
    .trim()
    .min(4, "A savings goal needs an account number of at least 4 digits.")
    .max(40),
  accountHolder: z.string().trim().max(80).default(""),
  initialBalance: z.number().int().min(0).default(0),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).default("#023E8A"),
});

export const createSavingsGoalSchema = z
  .object({
    name: z.string().trim().min(2, "The goal name needs at least 2 characters.").max(80),
    goalType: z.enum(["emergency", "general"]).default("general"),
    accountId: z.string().optional(),
    newAccount: inlineNewAccountSchema.optional(),
    targetAmount: z.number().int().positive("The target must be above 0."),
    targetDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable()
      .optional(),
    allocationMode: z.enum(["percentage", "fixed", "target_based"]).default("fixed"),
    allocationValue: z.number().int().min(0).default(0),
    priority: z.enum(["high", "medium", "low"]).default("medium"),
  })
  .superRefine((data, ctx) => {
    if (!data.accountId && !data.newAccount) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["accountId"],
        message:
          "Each savings goal needs an account of its own. Choose a free one or create a new account.",
      });
    }
  });

export const updateSavingsGoalSchema = z.object({
  name: z.string().trim().min(2, "The goal name needs at least 2 characters.").max(80).optional(),
  goalType: z.enum(["emergency", "general"]).optional(),
  targetAmount: z.number().int().positive("The target must be above 0.").optional(),
  targetDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  allocationMode: z.enum(["percentage", "fixed", "target_based"]).optional(),
  allocationValue: z.number().int().min(0).optional(),
  priority: z.enum(["high", "medium", "low"]).optional(),
  status: z.enum(["active", "completed", "archived"]).optional(),
});

export const contributeSavingsSchema = z.object({
  sourceAccountId: z.string().min(1, "Choose the account to deposit from."),
  amount: z.number().int().positive("The deposit must be above 0."),
  adminFee: z.number().int().min(0).default(0),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().trim().max(200).default(""),
});

export interface SavingsGoalRecord {
  id: string;
  userId: string;
  name: string;
  goalType: "emergency" | "general";
  accountId: string;
  accountName: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  currentAmount: number;
  targetAmount: number;
  targetDate: string | null;
  allocationMode: "percentage" | "fixed" | "target_based";
  allocationValue: number;
  priority: "high" | "medium" | "low";
  status: "active" | "completed" | "archived";
  progress: SavingsGoalProgress;
  createdAt: string;
}

interface GoalRow {
  id: string;
  user_id: string;
  name: string;
  goal_type: string;
  account_id: string;
  account_name: string;
  bank_name: string;
  account_number: string;
  account_holder: string;
  current_balance: number;
  target_amount: number;
  target_date: string | null;
  allocation_mode: string;
  allocation_value: number;
  priority: string;
  status: string;
  created_at: string;
}

function mapGoalRow(row: GoalRow, todayISO: string): SavingsGoalRecord {
  const currentAmount = Number(row.current_balance);
  const targetAmount = Number(row.target_amount);
  const allocationMode = row.allocation_mode as SavingsGoalRecord["allocationMode"];
  const allocationValue = Number(row.allocation_value);
  const plannedMonthly = allocationMode === "fixed" ? allocationValue : 0;

  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    goalType: row.goal_type as "emergency" | "general",
    accountId: row.account_id,
    accountName: row.account_name,
    bankName: row.bank_name,
    accountNumber: row.account_number,
    accountHolder: row.account_holder,
    currentAmount,
    targetAmount,
    targetDate: row.target_date,
    allocationMode,
    allocationValue,
    priority: row.priority as "high" | "medium" | "low",
    status: row.status as "active" | "completed" | "archived",
    progress: calculateSavingsGoalProgress({
      currentAmount,
      targetAmount,
      targetDate: row.target_date,
      plannedMonthlyContribution: plannedMonthly,
      todayISO,
    }),
    createdAt: row.created_at,
  };
}

export async function listSavingsGoals(
  d1: D1Database,
  userId: string
): Promise<SavingsGoalRecord[]> {
  const todayISO = getTodayISO();
  const { results } = await d1
    .prepare(
      `SELECT
         sg.*,
         a.name AS account_name,
         a.bank_name,
         a.account_number,
         a.account_holder,
         a.current_balance
       FROM savings_goals sg
       INNER JOIN accounts a ON a.id = sg.account_id AND a.user_id = sg.user_id
       WHERE sg.user_id = ? AND sg.status != 'archived'
       ORDER BY CASE WHEN sg.goal_type = 'emergency' THEN 0 ELSE 1 END,
                CASE sg.priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
                sg.created_at ASC`
    )
    .bind(userId)
    .all<GoalRow>();

  return results.map((r) => mapGoalRow(r, todayISO));
}

export async function getSavingsGoalById(
  d1: D1Database,
  userId: string,
  goalId: string
): Promise<SavingsGoalRecord | null> {
  const row = await d1
    .prepare(
      `SELECT
         sg.*,
         a.name AS account_name,
         a.bank_name,
         a.account_number,
         a.account_holder,
         a.current_balance
       FROM savings_goals sg
       INNER JOIN accounts a ON a.id = sg.account_id AND a.user_id = sg.user_id
       WHERE sg.id = ? AND sg.user_id = ?`
    )
    .bind(goalId, userId)
    .first<GoalRow>();

  return row ? mapGoalRow(row, getTodayISO()) : null;
}

export async function createSavingsGoal(
  d1: D1Database,
  userId: string,
  input: z.infer<typeof createSavingsGoalSchema>
): Promise<SavingsGoalRecord> {
  const nowIso = new Date().toISOString();
  const goalId = crypto.randomUUID();
  const statements: D1PreparedStatement[] = [];
  let targetAccountId = input.accountId;

  if (input.newAccount) {
    targetAccountId = crypto.randomUUID();
    const role = input.goalType === "emergency" ? "emergency" : "savings";
    statements.push(
      d1
        .prepare(
          `INSERT INTO accounts (
             id, user_id, name, bank_name, account_number, account_holder,
             role, initial_balance, current_balance, color, is_archived, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
        )
        .bind(
          targetAccountId,
          userId,
          input.newAccount.name,
          input.newAccount.bankName,
          input.newAccount.accountNumber,
          input.newAccount.accountHolder,
          role,
          input.newAccount.initialBalance,
          input.newAccount.initialBalance,
          input.newAccount.color,
          nowIso,
          nowIso
        )
    );
  } else if (targetAccountId) {
    const account = await getAccountById(d1, userId, targetAccountId);
    if (!account) {
      throw new AppError("The savings account was not found.", 404);
    }
    if (account.isArchived) {
      throw new AppError("This account is archived and cannot be used for a new goal.", 400);
    }
    if (!account.accountNumber || account.accountNumber.trim().length < 4) {
      throw new AppError(
        "A savings goal needs an account that has an account number.",
        400
      );
    }
    if (account.linkedSavingsGoalId) {
      throw new AppError(
        `The savings goal "${account.linkedSavingsGoalName}" already uses "${account.name}". Choose another account or create a new one.`,
        409
      );
    }
  }

  statements.push(
    d1
      .prepare(
        `INSERT INTO savings_goals (
           id, user_id, name, goal_type, account_id, target_amount, target_date,
           allocation_mode, allocation_value, priority, status, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`
      )
      .bind(
        goalId,
        userId,
        input.name,
        input.goalType,
        targetAccountId!,
        input.targetAmount,
        input.targetDate ?? null,
        input.allocationMode,
        input.allocationValue,
        input.priority,
        nowIso,
        nowIso
      )
  );

  await d1.batch(statements);

  const created = await getSavingsGoalById(d1, userId, goalId);
  if (!created) {
    throw new AppError("Could not create the savings goal.", 500);
  }
  return created;
}

export async function updateSavingsGoal(
  d1: D1Database,
  userId: string,
  goalId: string,
  input: z.infer<typeof updateSavingsGoalSchema>
): Promise<SavingsGoalRecord> {
  const existing = await getSavingsGoalById(d1, userId, goalId);
  if (!existing) {
    throw new AppError("Savings goal not found.", 404);
  }

  const nowIso = new Date().toISOString();
  await d1
    .prepare(
      `UPDATE savings_goals
       SET name = ?, goal_type = ?, target_amount = ?, target_date = ?,
           allocation_mode = ?, allocation_value = ?, priority = ?, status = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`
    )
    .bind(
      input.name ?? existing.name,
      input.goalType ?? existing.goalType,
      input.targetAmount ?? existing.targetAmount,
      input.targetDate !== undefined ? input.targetDate : existing.targetDate,
      input.allocationMode ?? existing.allocationMode,
      input.allocationValue ?? existing.allocationValue,
      input.priority ?? existing.priority,
      input.status ?? existing.status,
      nowIso,
      goalId,
      userId
    )
    .run();

  const updated = await getSavingsGoalById(d1, userId, goalId);
  if (!updated) {
    throw new AppError("Savings goal not found.", 404);
  }
  return updated;
}

/** Removes the goal only: its account, the money in it and past deposits stay. */
export async function deleteSavingsGoal(
  d1: D1Database,
  userId: string,
  goalId: string
): Promise<void> {
  const res = await d1
    .prepare("DELETE FROM savings_goals WHERE id = ? AND user_id = ?")
    .bind(goalId, userId)
    .run();

  if (Number(res.meta.changes ?? 0) === 0) {
    throw new AppError("Savings goal not found.", 404);
  }
}

export async function contributeToSavingsGoal(
  d1: D1Database,
  userId: string,
  goalId: string,
  input: z.infer<typeof contributeSavingsSchema>
): Promise<{ transactionId: string; newGoalBalance: number }> {
  const [goal, sourceAccount] = await Promise.all([
    getSavingsGoalById(d1, userId, goalId),
    getAccountById(d1, userId, input.sourceAccountId),
  ]);

  if (!goal) {
    throw new AppError("Savings goal not found.", 404);
  }
  if (!sourceAccount) {
    throw new AppError("The account to deposit from was not found.", 404);
  }
  if (sourceAccount.id === goal.accountId) {
    throw new AppError(
      "Deposit from a different account than the goal's own.",
      400
    );
  }

  const txId = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  await d1.batch([
    d1
      .prepare(
        `INSERT INTO transactions (
           id, user_id, type, amount, admin_fee, interest_amount, date,
           account_id, destination_account_id, category_id, debt_id, savings_goal_id,
           recurring_id, note, tags_json, created_at, updated_at
         ) VALUES (?, ?, 'saving_contribution', ?, ?, 0, ?, ?, ?, NULL, NULL, ?, NULL, ?, '[]', ?, ?)`
      )
      .bind(
        txId,
        userId,
        input.amount,
        input.adminFee,
        input.date,
        sourceAccount.id,
        goal.accountId,
        goal.id,
        input.note || `Deposit to ${goal.name}`,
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
        "UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ? AND user_id = ?"
      )
      .bind(input.amount, nowIso, goal.accountId, userId),
  ]);

  return {
    transactionId: txId,
    newGoalBalance: goal.currentAmount + input.amount,
  };
}

export async function getEmergencyFundSummary(
  d1: D1Database,
  userId: string
): Promise<{
  dependentStatus: DependentStatus;
  estimatedFromHistory: number;
  historyMonthsCount: number;
  emergencyGoal: SavingsGoalRecord | null;
  calculation: EmergencyFundCalculation;
}> {
  const userRow = await d1
    .prepare("SELECT dependent_status, emergency_months_target FROM users WHERE id = ?")
    .bind(userId)
    .first<{ dependent_status: string; emergency_months_target: number }>();

  const dependentStatus = (userRow?.dependent_status ??
    "single_no_dependents") as DependentStatus;
  const savedMonthsTarget = Number(userRow?.emergency_months_target ?? 6);

  const { results: monthlyEssentialRows } = await d1
    .prepare(
      `SELECT substr(t.date, 1, 7) AS ym, SUM(t.amount + t.admin_fee) AS total
       FROM transactions t
       INNER JOIN categories c ON c.id = t.category_id AND c.user_id = t.user_id
       WHERE t.user_id = ? AND t.type = 'expense' AND c.is_essential = 1
       GROUP BY substr(t.date, 1, 7)
       ORDER BY ym DESC
       LIMIT 3`
    )
    .bind(userId)
    .all<{ ym: string; total: number }>();

  const historyMonthsCount = monthlyEssentialRows.length;
  const estimatedFromHistory =
    historyMonthsCount > 0
      ? Math.round(
          monthlyEssentialRows.reduce((s, r) => s + Number(r.total), 0) / historyMonthsCount
        )
      : 0;

  const goals = await listSavingsGoals(d1, userId);
  const emergencyGoal = goals.find((g) => g.goalType === "emergency" && g.status === "active") ?? null;

  const calculation = calculateEmergencyFund({
    monthlyEssentialExpense: estimatedFromHistory,
    dependentStatus,
    customMonths: savedMonthsTarget,
    currentEmergencyBalance: emergencyGoal?.currentAmount ?? 0,
  });

  return {
    dependentStatus,
    estimatedFromHistory,
    historyMonthsCount,
    emergencyGoal,
    calculation,
  };
}
