import { getCurrentMonthISO, maskAccountNumber } from "@/src/lib/format/currency";
import {
  burnRateOf,
  listMonthTotals,
  pickFullMonths,
  scoreOf,
} from "@/src/modules/analytics/service";
import { getMonthSpending, type CategorySpending } from "@/src/modules/analytics/spending";
import { listBudgetsForMonth } from "@/src/modules/budgets/repository";
import { listDebts } from "@/src/modules/debts/repository";
import { getEmergencyFundSummary, listSavingsGoals } from "@/src/modules/savings/repository";
import { ensureCategoryColumns } from "@/src/modules/transactions/repository";

/** One month as it ended. Of the running month: as it stands today. */
export interface MonthlyReport {
  month: string;
  /** Without entries there is nothing to report. */
  entries: number;
  income: number;
  expense: number;
  /** Out of 100. */
  healthScore: number;
  spending: CategorySpending[];
  budgets: { name: string; limit: number; spent: number }[];
  accountsTotal: number;
  debtsTotal: number;
  averageMonthlyExpense: number;
  runwayMonths: number;
  /** The bank with the last digits of the account number; the full number stays out. */
  savingsGoals: { name: string; account: string; target: number; saved: number }[];
  debts: {
    name: string;
    interestRate: number;
    dueDay: number;
    minimumPayment: number;
    remaining: number;
  }[];
}

interface Balances {
  /** By account. An account that was not there yet, or already archived, is missing. */
  accounts: Map<string, number>;
  /** By debt, with the ones paid off since. */
  debts: Map<string, number>;
  wasThere: (createdAt: string, id: string) => boolean;
}

/**
 * The balances at the end of a month: those of today without what was entered for later
 * dates. A correction is no entry, so it counts for every month.
 */
async function getBalancesAfter(
  d1: D1Database,
  userId: string,
  month: string,
  debts: readonly { id: string; remainingAmount: number }[]
): Promise<Balances> {
  const isOver = month < getCurrentMonthISO();
  const lastDay = `${month}-31`;
  const [accounts, entries] = await Promise.all([
    d1
      .prepare(
        "SELECT id, current_balance, is_archived, created_at, updated_at FROM accounts WHERE user_id = ?"
      )
      .bind(userId)
      .all<{
        id: string;
        current_balance: number;
        is_archived: number;
        created_at: string;
        updated_at: string;
      }>(),
    d1
      .prepare(
        `SELECT type, account_id, destination_account_id, debt_id, date > ? AS is_later,
                SUM(amount) AS amount, SUM(admin_fee) AS fee,
                SUM(MAX(0, amount - interest_amount)) AS principal
         FROM transactions
         WHERE user_id = ?
         GROUP BY type, account_id, destination_account_id, debt_id, is_later`
      )
      .bind(lastDay, userId)
      .all<{
        type: string;
        account_id: string;
        destination_account_id: string | null;
        debt_id: string | null;
        is_later: number;
        amount: number;
        fee: number;
        principal: number;
      }>(),
  ]);

  const usedBefore = new Set<string>();
  const changes = new Map<string, number>();
  const add = (id: string, amount: number) => changes.set(id, (changes.get(id) ?? 0) + amount);
  for (const row of entries.results) {
    const { type, account_id: from, destination_account_id: to, debt_id: debt } = row;
    if (!row.is_later) {
      for (const id of [from, to, debt]) if (id) usedBefore.add(id);
      continue;
    }
    if (type === "income") add(from, Number(row.amount));
    else add(from, -Number(row.amount) - Number(row.fee));
    if (to) add(to, Number(row.amount));
    if (type === "debt_payment" && debt) add(debt, -Number(row.principal));
  }

  // What was set up in the first month of use was there before Finrest was.
  const firstMonth = accounts.results.reduce<string>(
    (first, a) => (a.created_at.slice(0, 7) < first ? a.created_at.slice(0, 7) : first),
    "9999-12"
  );
  const wasThere = (createdAt: string, id: string) =>
    !isOver ||
    createdAt.slice(0, 10) <= lastDay ||
    createdAt.slice(0, 7) === firstMonth ||
    usedBefore.has(id);
  const before = (id: string, today: number) => (isOver ? today - (changes.get(id) ?? 0) : today);

  return {
    accounts: new Map(
      accounts.results
        .filter(
          (a) =>
            wasThere(a.created_at, a.id) &&
            (!a.is_archived || (isOver && a.updated_at.slice(0, 10) > lastDay))
        )
        .map((a) => [a.id, before(a.id, Number(a.current_balance))])
    ),
    debts: new Map(debts.map((d) => [d.id, before(d.id, d.remainingAmount)])),
    wasThere,
  };
}

export async function getMonthlyReport(
  d1: D1Database,
  userId: string,
  month: string
): Promise<MonthlyReport> {
  await ensureCategoryColumns(d1);
  const allDebts = await listDebts(d1, userId);
  const [months, spending, budgets, goals, emergency, balances] = await Promise.all([
    listMonthTotals(d1, userId, month, 6),
    getMonthSpending(d1, userId, month),
    listBudgetsForMonth(d1, userId, month),
    listSavingsGoals(d1, userId),
    getEmergencyFundSummary(d1, userId),
    getBalancesAfter(d1, userId, month, allDebts),
  ]);

  const chosen = months[months.length - 1];
  const { fullMonths, scoreBasis } = pickFullMonths(months);

  const savingsGoals = goals.flatMap((goal) => {
    const saved = balances.accounts.get(goal.accountId);
    return saved === undefined || !balances.wasThere(goal.createdAt, goal.id)
      ? []
      : [{ ...goal, saved }];
  });
  const emergencyGoal = savingsGoals.find(
    (g) => g.goalType === "emergency" && g.status === "active"
  );
  const debts = allDebts
    .filter((debt) => balances.wasThere(debt.createdAt, debt.id))
    .map((debt) => ({ ...debt, remaining: balances.debts.get(debt.id) ?? 0 }))
    .filter((debt) => debt.remaining > 0);

  const accountsTotal = [...balances.accounts.values()].reduce((sum, b) => sum + b, 0);
  const burnRate = burnRateOf(fullMonths, chosen, accountsTotal);

  return {
    month,
    entries: chosen.entries,
    income: chosen.income,
    expense: chosen.expense,
    healthScore: scoreOf(scoreBasis, {
      minimumDebtPayments: debts.reduce((sum, d) => sum + d.minimumPayment, 0),
      emergencyBalance: emergencyGoal?.saved ?? 0,
      emergencyTarget: emergencyGoal?.targetAmount ?? emergency.calculation.recommendedTarget,
      budgets: budgets.items,
    }).totalScore,
    spending: spending.categories,
    budgets: budgets.items.map((b) => ({
      name: b.categoryName,
      limit: b.limitAmount,
      spent: b.spentAmount,
    })),
    accountsTotal,
    debtsTotal: debts.reduce((sum, d) => sum + d.remaining, 0),
    averageMonthlyExpense: burnRate.averageMonthlyExpense,
    runwayMonths: burnRate.runwayMonths,
    savingsGoals: savingsGoals.map((goal) => ({
      name: goal.name,
      account: goal.accountNumber.trim()
        ? `${goal.bankName} ${maskAccountNumber(goal.accountNumber, true)}`
        : goal.bankName,
      target: goal.targetAmount,
      saved: goal.saved,
    })),
    debts: debts.map((debt) => ({
      name: debt.name,
      interestRate: debt.annualInterestRate,
      dueDay: debt.dueDay,
      minimumPayment: debt.minimumPayment,
      remaining: debt.remaining,
    })),
  };
}
