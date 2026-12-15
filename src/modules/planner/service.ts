import { z } from "zod";
import { AppError } from "@/src/lib/api/http";
import {
  calculateSmartSplit,
  type SmartSplitOverride,
  type SmartSplitResult,
} from "@/src/lib/finance/smart-split";
import { getTodayISO } from "@/src/lib/format/currency";
import { getAccountById } from "@/src/modules/accounts/repository";
import { listDebts } from "@/src/modules/debts/repository";
import { getEmergencyFundSummary, listSavingsGoals } from "@/src/modules/savings/repository";

export const createPaydayChecklistSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  sourceAccountId: z.string().min(1, "Pilih rekening sumber (rekening gaji)."),
  incomeAmount: z.number().int().positive("Nominal pemasukan harus lebih dari 0."),
  essentialExpenseAmount: z.number().int().min(0),
  debtStrategy: z.enum(["avalanche", "snowball", "custom"]).default("avalanche"),
  override: z
    .object({
      emergencyPercent: z.number().int().min(0).max(100),
      extraDebtPercent: z.number().int().min(0).max(100),
      goalsPercent: z.number().int().min(0).max(100),
    })
    .optional(),
});

export interface PaydayChecklistItemRecord {
  id: string;
  checklistId: string;
  itemType: "debt_payment" | "saving_contribution";
  title: string;
  bankName: string;
  accountNumber: string;
  amount: number;
  debtId: string | null;
  savingsGoalId: string | null;
  destinationAccountId: string | null;
  status: "pending" | "completed";
  transactionId: string | null;
  completedAt: string | null;
  sortOrder: number;
}

export interface PaydayChecklistRecord {
  id: string;
  month: string;
  sourceAccountId: string;
  sourceAccountName: string;
  sourceBankName: string;
  incomeAmount: number;
  surplusAmount: number;
  phase: number;
  completedCount: number;
  totalCount: number;
  items: PaydayChecklistItemRecord[];
  createdAt: string;
}

export async function previewSmartSplitForUser(
  d1: D1Database,
  userId: string,
  input: {
    incomeAmount: number;
    essentialExpenseAmount?: number;
    debtStrategy?: "avalanche" | "snowball" | "custom";
    override?: SmartSplitOverride;
  }
): Promise<SmartSplitResult> {
  const [debts, goals, emergency] = await Promise.all([
    listDebts(d1, userId),
    listSavingsGoals(d1, userId),
    getEmergencyFundSummary(d1, userId),
  ]);

  const activeDebts = debts
    .filter((d) => d.status === "active" && d.remainingAmount > 0)
    .map((d) => ({
      id: d.id,
      name: d.name,
      remainingAmount: d.remainingAmount,
      annualInterestRate: d.annualInterestRate,
      minimumPayment: d.minimumPayment,
      paymentBankName: d.paymentBankName,
      paymentAccountNumber: d.paymentAccountNumber,
    }));

  const activeGoals = goals
    .filter((g) => g.status === "active")
    .map((g) => ({
      id: g.id,
      name: g.name,
      goalType: g.goalType,
      accountId: g.accountId,
      bankName: g.bankName,
      accountNumber: g.accountNumber,
      currentAmount: g.currentAmount,
      targetAmount: g.targetAmount,
      priority: g.priority,
      allocationMode: g.allocationMode,
      allocationValue: g.allocationValue,
    }));

  const essentialExpense =
    input.essentialExpenseAmount !== undefined
      ? input.essentialExpenseAmount
      : emergency.estimatedFromHistory;

  return calculateSmartSplit({
    incomeAmount: input.incomeAmount,
    essentialExpenseAmount: essentialExpense,
    emergencyTargetAmount:
      emergency.emergencyGoal?.targetAmount ?? emergency.calculation.recommendedTarget,
    currentEmergencyAmount: emergency.emergencyGoal?.currentAmount ?? 0,
    debts: activeDebts,
    goals: activeGoals,
    debtStrategy: input.debtStrategy ?? "avalanche",
    override: input.override,
  });
}

export async function createPaydayChecklist(
  d1: D1Database,
  userId: string,
  input: z.infer<typeof createPaydayChecklistSchema>
): Promise<{ id: string; split: SmartSplitResult }> {
  const sourceAcc = await getAccountById(d1, userId, input.sourceAccountId);
  if (!sourceAcc) {
    throw new AppError("Rekening sumber tidak ditemukan.", 404);
  }

  const split = await previewSmartSplitForUser(d1, userId, {
    incomeAmount: input.incomeAmount,
    essentialExpenseAmount: input.essentialExpenseAmount,
    debtStrategy: input.debtStrategy,
    override: input.override,
  });

  if (split.checklistItems.length === 0) {
    throw new AppError(
      "Belum ada cicilan hutang atau pos tabungan aktif yang dapat dijadwalkan pada Payday Checklist.",
      400
    );
  }

  const checklistId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const statements: D1PreparedStatement[] = [
    d1
      .prepare(
        `INSERT INTO payday_checklists (
           id, user_id, month, source_account_id, income_amount, surplus_amount,
           phase, strategy_snapshot_json, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        checklistId,
        userId,
        input.month,
        sourceAcc.id,
        split.incomeAmount,
        split.surplusAmount,
        split.phase,
        JSON.stringify({
          phaseTitle: split.phaseTitle,
          ratios: split.ratios,
          amounts: split.amounts,
          debtStrategy: input.debtStrategy,
        }),
        nowIso,
        nowIso
      ),
  ];

  split.checklistItems.forEach((item, index) => {
    statements.push(
      d1
        .prepare(
          `INSERT INTO payday_checklist_items (
             id, checklist_id, user_id, item_type, title, bank_name, account_number,
             amount, debt_id, savings_goal_id, destination_account_id,
             status, transaction_id, completed_at, sort_order
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, NULL, ?)`
        )
        .bind(
          crypto.randomUUID(),
          checklistId,
          userId,
          item.itemType,
          item.title,
          item.bankName,
          item.accountNumber,
          item.amount,
          item.debtId ?? null,
          item.savingsGoalId ?? null,
          item.destinationAccountId ?? null,
          index
        )
    );
  });

  await d1.batch(statements);
  return { id: checklistId, split };
}

export async function listPaydayChecklists(
  d1: D1Database,
  userId: string
): Promise<PaydayChecklistRecord[]> {
  const { results: checklists } = await d1
    .prepare(
      `SELECT pc.*, a.name AS source_account_name, a.bank_name AS source_bank_name
       FROM payday_checklists pc
       INNER JOIN accounts a ON a.id = pc.source_account_id AND a.user_id = pc.user_id
       WHERE pc.user_id = ?
       ORDER BY pc.created_at DESC
       LIMIT 12`
    )
    .bind(userId)
    .all<{
      id: string;
      month: string;
      source_account_id: string;
      source_account_name: string;
      source_bank_name: string;
      income_amount: number;
      surplus_amount: number;
      phase: number;
      created_at: string;
    }>();

  if (checklists.length === 0) {
    return [];
  }

  const { results: allItems } = await d1
    .prepare(
      `SELECT * FROM payday_checklist_items
       WHERE user_id = ?
       ORDER BY sort_order ASC`
    )
    .bind(userId)
    .all<{
      id: string;
      checklist_id: string;
      item_type: string;
      title: string;
      bank_name: string;
      account_number: string;
      amount: number;
      debt_id: string | null;
      savings_goal_id: string | null;
      destination_account_id: string | null;
      status: string;
      transaction_id: string | null;
      completed_at: string | null;
      sort_order: number;
    }>();

  const itemsByChecklist = new Map<string, PaydayChecklistItemRecord[]>();
  for (const row of allItems) {
    const list = itemsByChecklist.get(row.checklist_id) ?? [];
    list.push({
      id: row.id,
      checklistId: row.checklist_id,
      itemType: row.item_type as "debt_payment" | "saving_contribution",
      title: row.title,
      bankName: row.bank_name,
      accountNumber: row.account_number,
      amount: Number(row.amount),
      debtId: row.debt_id,
      savingsGoalId: row.savings_goal_id,
      destinationAccountId: row.destination_account_id,
      status: row.status as "pending" | "completed",
      transactionId: row.transaction_id,
      completedAt: row.completed_at,
      sortOrder: Number(row.sort_order),
    });
    itemsByChecklist.set(row.checklist_id, list);
  }

  return checklists.map((c) => {
    const items = itemsByChecklist.get(c.id) ?? [];
    const completedCount = items.filter((i) => i.status === "completed").length;
    return {
      id: c.id,
      month: c.month,
      sourceAccountId: c.source_account_id,
      sourceAccountName: c.source_account_name,
      sourceBankName: c.source_bank_name,
      incomeAmount: Number(c.income_amount),
      surplusAmount: Number(c.surplus_amount),
      phase: Number(c.phase),
      completedCount,
      totalCount: items.length,
      items,
      createdAt: c.created_at,
    };
  });
}

export async function executePaydayChecklistItem(
  d1: D1Database,
  userId: string,
  itemId: string,
  date = getTodayISO()
): Promise<{ transactionId: string }> {
  const row = await d1
    .prepare(
      `SELECT
         i.*,
         pc.source_account_id
       FROM payday_checklist_items i
       INNER JOIN payday_checklists pc ON pc.id = i.checklist_id AND pc.user_id = i.user_id
       WHERE i.id = ? AND i.user_id = ?`
    )
    .bind(itemId, userId)
    .first<{
      id: string;
      item_type: "debt_payment" | "saving_contribution";
      title: string;
      amount: number;
      debt_id: string | null;
      savings_goal_id: string | null;
      destination_account_id: string | null;
      status: string;
      source_account_id: string;
    }>();

  if (!row) {
    throw new AppError("Item Payday Checklist tidak ditemukan.", 404);
  }
  if (row.status === "completed") {
    throw new AppError("Item transfer ini sudah ditandai selesai sebelumnya.", 409);
  }

  const nowIso = new Date().toISOString();
  const txId = crypto.randomUUID();
  const amount = Number(row.amount);
  const statements: D1PreparedStatement[] = [];

  if (row.item_type === "saving_contribution") {
    if (!row.destination_account_id) {
      throw new AppError("Rekening tujuan tabungan tidak valid.", 400);
    }
    statements.push(
      d1
        .prepare(
          `INSERT INTO transactions (
             id, user_id, type, amount, admin_fee, interest_amount, date,
             account_id, destination_account_id, category_id, debt_id, savings_goal_id,
             recurring_id, note, tags_json, created_at, updated_at
           ) VALUES (?, ?, 'saving_contribution', ?, 0, 0, ?, ?, ?, NULL, NULL, ?, NULL, ?, '[]', ?, ?)`
        )
        .bind(
          txId,
          userId,
          amount,
          date,
          row.source_account_id,
          row.destination_account_id,
          row.savings_goal_id,
          `Payday: ${row.title}`,
          nowIso,
          nowIso
        ),
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(amount, nowIso, row.source_account_id, userId),
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(amount, nowIso, row.destination_account_id, userId)
    );
  } else {
    const debtCat = await d1
      .prepare(
        "SELECT id FROM categories WHERE user_id = ? AND type = 'expense' AND name IN ('Loans', 'Cicilan Hutang') LIMIT 1"
      )
      .bind(userId)
      .first<{ id: string }>();

    statements.push(
      d1
        .prepare(
          `INSERT INTO transactions (
             id, user_id, type, amount, admin_fee, interest_amount, date,
             account_id, destination_account_id, category_id, debt_id, savings_goal_id,
             recurring_id, note, tags_json, created_at, updated_at
           ) VALUES (?, ?, 'debt_payment', ?, 0, 0, ?, ?, NULL, ?, ?, NULL, NULL, ?, '[]', ?, ?)`
        )
        .bind(
          txId,
          userId,
          amount,
          date,
          row.source_account_id,
          debtCat?.id ?? null,
          row.debt_id,
          `Payday: ${row.title}`,
          nowIso,
          nowIso
        ),
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(amount, nowIso, row.source_account_id, userId)
    );

    if (row.debt_id) {
      const debt = await d1
        .prepare("SELECT id, remaining_amount FROM debts WHERE id = ? AND user_id = ?")
        .bind(row.debt_id, userId)
        .first<{ id: string; remaining_amount: number }>();
      if (debt) {
        const nextRemaining = Math.max(0, Number(debt.remaining_amount) - amount);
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
  }

  statements.push(
    d1
      .prepare(
        `UPDATE payday_checklist_items
         SET status = 'completed', transaction_id = ?, completed_at = ?
         WHERE id = ? AND user_id = ? AND status = 'pending'`
      )
      .bind(txId, nowIso, row.id, userId)
  );

  await d1.batch(statements);
  return { transactionId: txId };
}
