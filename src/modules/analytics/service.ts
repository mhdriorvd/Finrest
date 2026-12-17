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

export async function getAnalyticsOverview(
  d1: D1Database,
  userId: string,
  options: { month?: string; monthsRange?: 6 | 12 } = {}
): Promise<AnalyticsOverview> {
  await ensureCategoryColumns(d1);
  const month = options.month ?? getCurrentMonthISO();
  const monthsRange: 6 | 12 = options.monthsRange === 12 ? 12 : 6;
  const seriesMonths = buildMonthSeries(month, monthsRange);
  const oldestMonth = seriesMonths[0];

  const [
    accounts,
    debts,
    savingsGoals,
    budgetData,
    reminders,
    emergencySummary,
    recentTxRes,
    monthlyRawRows,
  ] = await Promise.all([
    listAccounts(d1, userId, false),
    listDebts(d1, userId),
    listSavingsGoals(d1, userId),
    listBudgetsForMonth(d1, userId, month),
    listDueReminders(d1, userId, getTodayISO()),
    getEmergencyFundSummary(d1, userId),
    listTransactions(d1, userId, { limit: 8, rowsOnly: true }),
    d1
      .prepare(
        `SELECT
           substr(date, 1, 7) AS ym,
           type,
           SUM(amount) AS total_amount,
           SUM(admin_fee) AS total_fee
         FROM transactions
         WHERE user_id = ? AND date >= ? AND date <= ?
         GROUP BY substr(date, 1, 7), type`
      )
      .bind(userId, `${oldestMonth}-01`, `${month}-31`)
      .all<{ ym: string; type: string; total_amount: number; total_fee: number }>(),
  ]);

  const monthMap = new Map<string, { income: number; expense: number; debtPayment: number }>();
  for (const ym of seriesMonths) {
    monthMap.set(ym, { income: 0, expense: 0, debtPayment: 0 });
  }

  for (const row of monthlyRawRows.results) {
    const bucket = monthMap.get(row.ym);
    if (!bucket) continue;
    const amt = Number(row.total_amount);
    const fee = Number(row.total_fee);
    if (row.type === "income") {
      bucket.income += amt;
    } else if (row.type === "expense") {
      bucket.expense += amt + fee;
    } else if (row.type === "debt_payment") {
      bucket.expense += amt + fee;
      bucket.debtPayment += amt;
    } else if (row.type === "transfer" || row.type === "saving_contribution") {
      bucket.expense += fee;
    }
  }

  const months = Array.from(monthMap, ([ym, totals]) => ({ month: ym, ...totals }));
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

  // A month that is still running, or lies ahead, is not a full one.
  const fullMonths = month < getCurrentMonthISO() ? months.slice(-3) : months.slice(-4, -1);
  const scoreBasis = pickScoreMonths(fullMonths, chosenMonth);
  const average = (key: "income" | "expense" | "debtPayment") =>
    scoreBasis.reduce((sum, m) => sum + m[key], 0) / scoreBasis.length;

  const withinBudgetCount = budgetData.items.filter((i) => i.status !== "overbudget").length;
  const healthScore = calculateFinancialHealthScore({
    monthlyIncome: average("income"),
    monthlyExpense: average("expense"),
    monthlyDebtPayments: Math.max(average("debtPayment"), scheduledMonthlyDebt),
    currentEmergencyBalance: emergencySummary.emergencyGoal?.currentAmount ?? 0,
    emergencyTargetAmount:
      emergencySummary.emergencyGoal?.targetAmount ??
      emergencySummary.calculation.recommendedTarget,
    totalBudgetCategories: budgetData.items.length,
    withinBudgetCategories: withinBudgetCount,
  });

  const burnRate = calculateBurnRate({
    monthlyExpenses: (fullMonths.some((m) => m.expense > 0) ? fullMonths : [chosenMonth]).map(
      (m) => m.expense
    ),
    liquidAssets: totalAssets,
  });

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
