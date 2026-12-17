import {
  calculateBurnRate,
  calculateFinancialHealthScore,
  pickScoreMonths,
  type BurnRateResult,
  type FinancialHealthScoreResult,
} from "@/src/lib/finance/health-score";
import { getCurrentMonthISO, getTodayISO } from "@/src/lib/format/currency";
import { listAccounts, type AccountRecord } from "@/src/modules/accounts/repository";
import { listBudgetsForMonth, type BudgetItem } from "@/src/modules/budgets/repository";
import { listDebts, type DebtRecord } from "@/src/modules/debts/repository";
import { listDueReminders, type BillRecord } from "@/src/modules/recurring/service";
import {
  getEmergencyFundSummary,
  listSavingsGoals,
  type SavingsGoalRecord,
} from "@/src/modules/savings/repository";
import {
  ensureCategoryColumns,
  listTransactions,
  type TransactionRecord,
} from "@/src/modules/transactions/repository";

export interface MonthlyTrendPoint {
  month: string;
  label: string;
  income: number;
  expense: number;
  surplus: number;
}

export interface AnalyticsOverview {
  month: string;
  monthsRange: 6 | 12;
  /** Of the month itself. The score looks further back, see `scoreMonths`. */
  kpi: {
    netWorth: number;
    totalAssets: number;
    totalSavings: number;
    totalDebt: number;
    monthlyIncome: number;
    monthlyExpense: number;
    monthlySurplus: number;
    savingsRatePercent: number;
    dtiPercent: number;
  };
  healthScore: FinancialHealthScoreResult;
  /** The months its savings rate and debt load come from, the oldest first. None without income. */
  scoreMonths: string[];
  burnRate: BurnRateResult;
  trends: MonthlyTrendPoint[];
  budgetAlerts: BudgetItem[];
  reminders: BillRecord[];
  accounts: AccountRecord[];
  activeDebts: DebtRecord[];
  savingsGoals: SavingsGoalRecord[];
  recentTransactions: TransactionRecord[];
}

function buildMonthSeries(endMonth: string, count: number): string[] {
  const [y, m] = endMonth.split("-").map(Number);
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const dt = new Date(Date.UTC(y, m - 1 - i, 1));
    out.push(`${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

function shortMonthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(dt);
}

export interface MonthTotals {
  month: string;
  income: number;
  /** With debt payments and every fee. Of a transfer or a savings deposit only the fee is spent. */
  expense: number;
  debtPayment: number;
  entries: number;
}

/** What came in and went out in each month up to the given one, the oldest first. */
export async function listMonthTotals(
  d1: D1Database,
  userId: string,
  endMonth: string,
  count: number
): Promise<MonthTotals[]> {
  const series = buildMonthSeries(endMonth, count);
  const { results } = await d1
    .prepare(
      `SELECT
         substr(date, 1, 7) AS ym,
         type,
         SUM(amount) AS total_amount,
         SUM(admin_fee) AS total_fee,
         COUNT(*) AS entries
       FROM transactions
       WHERE user_id = ? AND date >= ? AND date <= ?
       GROUP BY substr(date, 1, 7), type`
    )
    .bind(userId, `${series[0]}-01`, `${endMonth}-31`)
    .all<{ ym: string; type: string; total_amount: number; total_fee: number; entries: number }>();

  return series.map((month) => {
    const totals: MonthTotals = { month, income: 0, expense: 0, debtPayment: 0, entries: 0 };
    for (const row of results) {
      if (row.ym !== month) continue;
      const amount = Number(row.total_amount);
      totals.entries += Number(row.entries);
      if (row.type === "income") {
        totals.income += amount;
        continue;
      }
      totals.expense += Number(row.total_fee);
      if (row.type === "expense" || row.type === "debt_payment") totals.expense += amount;
      if (row.type === "debt_payment") totals.debtPayment += amount;
    }
    return totals;
  });
}

/**
 * The full months before or up to the last one given, and those the score is based on. A
 * month that is still running, or lies ahead, is not a full one. `months` has at least four.
 */
export function pickFullMonths(months: readonly MonthTotals[]): {
  fullMonths: MonthTotals[];
  scoreBasis: MonthTotals[];
} {
  const chosen = months[months.length - 1];
  const fullMonths =
    chosen.month < getCurrentMonthISO() ? months.slice(-3) : months.slice(-4, -1);
  return { fullMonths, scoreBasis: pickScoreMonths(fullMonths, chosen) };
}

/** The score of the months given, with the debts, emergency fund and budgets that go with them. */
export function scoreOf(
  basis: readonly MonthTotals[],
  state: {
    minimumDebtPayments: number;
    emergencyBalance: number;
    emergencyTarget: number;
    budgets: readonly BudgetItem[];
  }
): FinancialHealthScoreResult {
  const average = (key: "income" | "expense" | "debtPayment") =>
    basis.reduce((sum, m) => sum + m[key], 0) / basis.length;
  return calculateFinancialHealthScore({
    monthlyIncome: average("income"),
    monthlyExpense: average("expense"),
    monthlyDebtPayments: Math.max(average("debtPayment"), state.minimumDebtPayments),
    currentEmergencyBalance: state.emergencyBalance,
    emergencyTargetAmount: state.emergencyTarget,
    totalBudgetCategories: state.budgets.length,
    withinBudgetCategories: state.budgets.filter((b) => b.status !== "overbudget").length,
  });
}

/** What an average month costs, and how long this money would last. */
export function burnRateOf(
  fullMonths: readonly MonthTotals[],
  chosen: MonthTotals,
  money: number
): BurnRateResult {
  const basis = fullMonths.some((m) => m.expense > 0) ? fullMonths : [chosen];
  return calculateBurnRate({ monthlyExpenses: basis.map((m) => m.expense), liquidAssets: money });
}

export async function getAnalyticsOverview(
  d1: D1Database,
  userId: string,
  options: { month?: string; monthsRange?: 6 | 12 } = {}
): Promise<AnalyticsOverview> {
  await ensureCategoryColumns(d1);
  const month = options.month ?? getCurrentMonthISO();
  const monthsRange: 6 | 12 = options.monthsRange === 12 ? 12 : 6;

  const [
    accounts,
    debts,
    savingsGoals,
    budgetData,
    reminders,
    emergencySummary,
    recentTxRes,
    months,
  ] = await Promise.all([
    listAccounts(d1, userId, false),
    listDebts(d1, userId),
    listSavingsGoals(d1, userId),
    listBudgetsForMonth(d1, userId, month),
    listDueReminders(d1, userId, getTodayISO()),
    getEmergencyFundSummary(d1, userId),
    listTransactions(d1, userId, { limit: 8, rowsOnly: true }),
    listMonthTotals(d1, userId, month, monthsRange),
  ]);

  const trends: MonthlyTrendPoint[] = months.map(({ month: ym, income, expense }) => ({
    month: ym,
    label: shortMonthLabel(ym),
    income,
    expense,
    surplus: income - expense,
  }));

  const chosenMonth = months[months.length - 1];
  const activeDebts = debts.filter((d) => d.status === "active" && d.remainingAmount > 0);
  const totalAssets = accounts.reduce((sum, a) => sum + a.currentBalance, 0);
  const totalSavings = savingsGoals
    .filter((g) => g.status === "active")
    .reduce((sum, g) => sum + g.currentAmount, 0);
  const totalDebt = activeDebts.reduce((sum, d) => sum + d.remainingAmount, 0);
  const netWorth = totalAssets - totalDebt;

  const monthlyIncome = chosenMonth.income;
  const monthlyExpense = chosenMonth.expense;
  const monthlySurplus = monthlyIncome - monthlyExpense;
  const savingsRatePercent =
    monthlyIncome > 0 ? Math.round((monthlySurplus / monthlyIncome) * 100) : 0;

  const scheduledMonthlyDebt = activeDebts.reduce((sum, d) => sum + d.minimumPayment, 0);
  const monthlyDebtBurden = Math.max(chosenMonth.debtPayment, scheduledMonthlyDebt);
  const dtiPercent =
    monthlyIncome > 0
      ? Math.round((monthlyDebtBurden / monthlyIncome) * 100)
      : monthlyDebtBurden > 0
        ? 100
        : 0;

  const { fullMonths, scoreBasis } = pickFullMonths(months);
  const healthScore = scoreOf(scoreBasis, {
    minimumDebtPayments: scheduledMonthlyDebt,
    emergencyBalance: emergencySummary.emergencyGoal?.currentAmount ?? 0,
    emergencyTarget:
      emergencySummary.emergencyGoal?.targetAmount ??
      emergencySummary.calculation.recommendedTarget,
    budgets: budgetData.items,
  });

  const burnRate = burnRateOf(fullMonths, chosenMonth, totalAssets);

  const budgetAlerts = budgetData.items.filter(
    (b) => b.status === "warning" || b.status === "overbudget"
  );

  return {
    month,
    monthsRange,
    kpi: {
      netWorth,
      totalAssets,
      totalSavings,
      totalDebt,
      monthlyIncome,
      monthlyExpense,
      monthlySurplus,
      savingsRatePercent,
      dtiPercent,
    },
    healthScore,
    scoreMonths: scoreBasis[0].income > 0 ? scoreBasis.map((m) => m.month) : [],
    burnRate,
    trends,
    budgetAlerts,
    reminders,
    accounts,
    activeDebts,
    savingsGoals,
    recentTransactions: recentTxRes.transactions,
  };
}
