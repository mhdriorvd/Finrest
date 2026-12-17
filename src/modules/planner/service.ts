import { z } from "zod";
import { AppError } from "@/src/lib/api/http";
import {
  calculateSmartSplit,
  type SmartSplitBasis,
  type SmartSplitResult,
} from "@/src/lib/finance/smart-split";
import { formatMonthLabelID } from "@/src/lib/format/currency";
import { getAccountById } from "@/src/modules/accounts/repository";
import { getDebtById, listDebts } from "@/src/modules/debts/repository";
import { getEmergencyFundSummary, listSavingsGoals } from "@/src/modules/savings/repository";
import { deleteTransaction } from "@/src/modules/transactions/repository";

export const createPaydayChecklistSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  sourceAccountId: z.string().min(1, "Choose the account your salary goes to."),
  incomeAmount: z.number().int().positive("The paycheck must be above 0."),
  essentialExpenseAmount: z.number().int().min(0),
  debtStrategy: z.enum(["avalanche", "snowball", "custom"]).default("avalanche"),
  override: z
    .object({
      emergencyPercent: z.number().int().min(0).max(100),
      extraDebtPercent: z.number().int().min(0).max(100),
      goalsPercent: z.number().int().min(0).max(100),
    })
    .refine((o) => o.emergencyPercent + o.extraDebtPercent + o.goalsPercent <= 100, {
      message: "Your percentages add up to more than 100%.",
    })
    .optional(),
});

/** What the page needs to work out a split on its own while the user types. */
export interface PaydaySetup {
  /** The salary already recorded this month, and the account it last arrived in. */
  paycheck: { amount: number; accountId: string } | null;
  /** Average essential spending a month, or null without any history. */
  essentials: { amount: number; monthsCount: number } | null;
  basis: SmartSplitBasis;
}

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
  /** Sent means its transaction exists: deleting that in Cashflow takes the transfer back. */
  sent: boolean;
  sentAt: string | null;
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
  sentCount: number;
  items: PaydayChecklistItemRecord[];
  createdAt: string;
}

async function loadSplitBasis(
  d1: D1Database,
  userId: string
): Promise<Pick<PaydaySetup, "basis" | "essentials">> {
  const [debts, goals, emergency] = await Promise.all([
    listDebts(d1, userId),
    listSavingsGoals(d1, userId),
    getEmergencyFundSummary(d1, userId),
  ]);

  return {
    essentials:
      emergency.historyMonthsCount > 0
        ? { amount: emergency.estimatedFromHistory, monthsCount: emergency.historyMonthsCount }
        : null,
    basis: {
      emergencyTargetAmount:
        emergency.emergencyGoal?.targetAmount ?? emergency.calculation.recommendedTarget,
      currentEmergencyAmount: emergency.emergencyGoal?.currentAmount ?? 0,
      debts: debts
        .filter((d) => d.status === "active" && d.remainingAmount > 0)
        .map((d) => ({
          id: d.id,
          name: d.name,
          remainingAmount: d.remainingAmount,
          annualInterestRate: d.annualInterestRate,
          minimumPayment: d.minimumPayment,
          customPriority: d.customPriority,
          paymentBankName: d.paymentBankName,
          paymentAccountNumber: d.paymentAccountNumber,
        })),
      goals: goals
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
        })),
    },
  };
}

export async function getPaydaySetup(
  d1: D1Database,
  userId: string,
  month: string
): Promise<PaydaySetup> {
  const [{ basis, essentials }, { results: salaries }] = await Promise.all([
    loadSplitBasis(d1, userId),
    d1
      .prepare(
        `SELECT t.amount, t.account_id
         FROM transactions t
         INNER JOIN categories c ON c.id = t.category_id AND c.user_id = t.user_id
         WHERE t.user_id = ? AND t.type = 'income' AND substr(t.date, 1, 7) = ?
           AND c.name IN ('Salary', 'Gaji')
         ORDER BY t.date DESC, t.created_at DESC`
      )
      .bind(userId, month)
      .all<{ amount: number; account_id: string }>(),
  ]);

  return {
    paycheck:
      salaries.length > 0
        ? {
            amount: salaries.reduce((sum, s) => sum + Number(s.amount), 0),
            accountId: salaries[0].account_id,
          }
        : null,
    essentials,
    basis,
  };
}

export async function createPaydayChecklist(
  d1: D1Database,
  userId: string,
  input: z.infer<typeof createPaydayChecklistSchema>
): Promise<{ id: string; split: SmartSplitResult }> {
  const sourceAcc = await getAccountById(d1, userId, input.sourceAccountId);
  if (!sourceAcc) {
    throw new AppError("The source account was not found.", 404);
  }

  const { basis } = await loadSplitBasis(d1, userId);
  const split = calculateSmartSplit({
    ...basis,
    incomeAmount: input.incomeAmount,
    essentialExpenseAmount: input.essentialExpenseAmount,
    debtStrategy: input.debtStrategy,
    override: input.override,
  });

  if (split.checklistItems.length === 0) {
    throw new AppError(
      "There is nothing to transfer yet. Add a savings goal or a debt first.",
      400
    );
  }

  const checklistId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  // One checklist a month, also after a double tap: the check and the insert are one statement,
  // and the items only follow a checklist that was really added.
  const statements: D1PreparedStatement[] = [
    d1
      .prepare(
        `INSERT INTO payday_checklists (
           id, user_id, month, source_account_id, income_amount, surplus_amount,
           phase, strategy_snapshot_json, created_at, updated_at
         )
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
         WHERE NOT EXISTS (SELECT 1 FROM payday_checklists WHERE user_id = ? AND month = ?)`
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
          ratios: split.ratios,
          amounts: split.amounts,
          debtStrategy: input.debtStrategy,
        }),
        nowIso,
        nowIso,
        userId,
        input.month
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
           )
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, NULL, ?
           WHERE EXISTS (SELECT 1 FROM payday_checklists WHERE id = ?)`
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
          index,
          checklistId
        )
    );
  });

  const [added] = await d1.batch(statements);
  if (added.meta.changes === 0) {
    throw new AppError(
      `${formatMonthLabelID(input.month)} already has a checklist. Delete it first to split again.`,
      409
    );
  }
  return { id: checklistId, split };
}

/** Transfers already sent stay in Cashflow: only the list of them goes. */
export async function deletePaydayChecklist(
  d1: D1Database,
  userId: string,
  checklistId: string
): Promise<void> {
  const { meta } = await d1
    .prepare("DELETE FROM payday_checklists WHERE id = ? AND user_id = ?")
    .bind(checklistId, userId)
    .run();
  if (meta.changes === 0) {
    throw new AppError("This checklist was not found.", 404);
  }
}

/** Older checklists name the kind of transfer in the title, before the name that matters. */
function plainTitle(title: string): string {
  return title.replace(/^(Payment \+ extra: |Minimum payment: |Transfer to )/, "");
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
       ORDER BY pc.month DESC, pc.created_at DESC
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
      title: plainTitle(row.title),
      bankName: row.bank_name,
      accountNumber: row.account_number,
      amount: Number(row.amount),
      debtId: row.debt_id,
      savingsGoalId: row.savings_goal_id,
      destinationAccountId: row.destination_account_id,
      sent: row.transaction_id !== null,
      sentAt: row.transaction_id !== null ? row.completed_at : null,
      sortOrder: Number(row.sort_order),
    });
    itemsByChecklist.set(row.checklist_id, list);
  }

  return checklists.map((c) => {
    const items = itemsByChecklist.get(c.id) ?? [];
    return {
      id: c.id,
      month: c.month,
      sourceAccountId: c.source_account_id,
      sourceAccountName: c.source_account_name,
      sourceBankName: c.source_bank_name,
      incomeAmount: Number(c.income_amount),
      surplusAmount: Number(c.surplus_amount),
      phase: Number(c.phase),
      sentCount: items.filter((i) => i.sent).length,
      items,
      createdAt: c.created_at,
    };
  });
}

export async function markPaydayTransferSent(
  d1: D1Database,
  userId: string,
  itemId: string,
  date: string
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
      transaction_id: string | null;
      source_account_id: string;
    }>();

  if (!row) {
    throw new AppError("This transfer was not found.", 404);
  }
  if (row.transaction_id) {
    throw new AppError("This transfer is already marked as sent.", 409);
  }

  const nowIso = new Date().toISOString();
  const txId = crypto.randomUUID();
  const amount = Number(row.amount);
  const statements: D1PreparedStatement[] = [];

  if (row.item_type === "saving_contribution") {
    if (!row.destination_account_id) {
      throw new AppError("The savings account is not valid.", 400);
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
          `Payday: ${plainTitle(row.title)}`,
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
    const debt = row.debt_id ? await getDebtById(d1, userId, row.debt_id) : null;
    if (debt && debt.remainingAmount <= 0) {
      throw new AppError(`${debt.name} is already paid off.`, 409);
    }
    // More than is still owed cannot lower the debt, so undoing it must not raise it either.
    const beyondDebt = debt ? Math.max(0, amount - debt.remainingAmount) : 0;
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
           ) VALUES (?, ?, 'debt_payment', ?, 0, ?, ?, ?, NULL, ?, ?, NULL, NULL, ?, '[]', ?, ?)`
        )
        .bind(
          txId,
          userId,
          amount,
          beyondDebt,
          date,
          row.source_account_id,
          debtCat?.id ?? null,
          row.debt_id,
          `Payday: ${plainTitle(row.title)}`,
          nowIso,
          nowIso
        ),
      d1
        .prepare(
          "UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ? AND user_id = ?"
        )
        .bind(amount, nowIso, row.source_account_id, userId)
    );

    if (debt) {
      const nextRemaining = Math.max(0, debt.remainingAmount - amount);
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
        `UPDATE payday_checklist_items
         SET status = 'completed', transaction_id = ?, completed_at = ?
         WHERE id = ? AND user_id = ?`
      )
      .bind(txId, nowIso, row.id, userId)
  );

  await d1.batch(statements);
  return { transactionId: txId };
}

/** Deletes the transaction, which puts every balance back and clears the mark with it. */
export async function undoPaydayTransferSent(
  d1: D1Database,
  userId: string,
  itemId: string
): Promise<void> {
  const row = await d1
    .prepare("SELECT transaction_id FROM payday_checklist_items WHERE id = ? AND user_id = ?")
    .bind(itemId, userId)
    .first<{ transaction_id: string | null }>();
  if (!row) {
    throw new AppError("This transfer was not found.", 404);
  }
  if (!row.transaction_id) {
    throw new AppError("This transfer is not marked as sent.", 409);
  }
  await deleteTransaction(d1, userId, row.transaction_id);
}
