import {
  calculateBurnRate,
  calculateFinancialHealthScore,
  type BurnRateResult,
  type FinancialHealthScoreResult,
} from "@/src/lib/finance/health-score";
import { getCurrentMonthISO, getTodayISO } from "@/src/lib/format/currency";
import { listAccounts, type AccountRecord } from "@/src/modules/accounts/repository";
import { listBudgetsForMonth, type BudgetItem } from "@/src/modules/budgets/repository";
import { listDebts, type DebtRecord } from "@/src/modules/debts/repository";
import { listDueReminders, type DueReminderItem } from "@/src/modules/recurring/service";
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

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  color: string;
  amount: number;
  sharePercent: number;
  threeMonthAvg: number;
}

export interface AnalyticsOverview {
  month: string;
  monthsRange: 6 | 12;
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
  burnRate: BurnRateResult;
  trends: MonthlyTrendPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
  budgetAlerts: BudgetItem[];
  reminders: DueReminderItem[];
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
    categoryRows,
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
    // Of a transfer or a savings deposit only the fee is spent, so it gets a line of its own
    // and the categories add up to the month's expenses.
    d1
      .prepare(
        `SELECT
           CASE WHEN t.type IN ('transfer', 'saving_contribution') THEN 'transfer-fees'
             ELSE COALESCE(pc.id, c.id, 'uncategorized') END AS cat_id,
           CASE WHEN t.type IN ('transfer', 'saving_contribution') THEN 'Transfer Fees'
             ELSE COALESCE(pc.name, c.name, 'Others') END AS cat_name,
           COALESCE(pc.color, c.color, '#64748B') AS cat_color,
           substr(t.date, 1, 7) AS ym,
           SUM(CASE WHEN t.type IN ('transfer', 'saving_contribution') THEN t.admin_fee
             ELSE t.amount + t.admin_fee END) AS total
         FROM transactions t
         LEFT JOIN categories c ON c.id = t.category_id AND c.user_id = t.user_id
         LEFT JOIN categories pc ON pc.id = c.parent_id AND pc.user_id = t.user_id
         WHERE t.user_id = ?
           AND t.type <> 'income'
           AND t.date >= ?
           AND t.date <= ?
         GROUP BY cat_id, cat_name, cat_color, ym`
      )
      .bind(userId, `${buildMonthSeries(month, 3)[0]}-01`, `${month}-31`)
      .all<{
        cat_id: string;
        cat_name: string;
        cat_color: string;
        ym: string;
        total: number;
      }>(),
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

  const trends: MonthlyTrendPoint[] = seriesMonths.map((ym) => {
    const b = monthMap.get(ym) ?? { income: 0, expense: 0, debtPayment: 0 };
    return {
      month: ym,
      label: shortMonthLabel(ym),
      income: b.income,
      expense: b.expense,
      surplus: b.income - b.expense,
    };
  });

  const currentBucket = monthMap.get(month) ?? { income: 0, expense: 0, debtPayment: 0 };
  const activeDebts = debts.filter((d) => d.status === "active" && d.remainingAmount > 0);
  const totalAssets = accounts.reduce((sum, a) => sum + a.currentBalance, 0);
  const totalSavings = savingsGoals
    .filter((g) => g.status === "active")
    .reduce((sum, g) => sum + g.currentAmount, 0);
  const totalDebt = activeDebts.reduce((sum, d) => sum + d.remainingAmount, 0);
  const netWorth = totalAssets - totalDebt;

  const monthlyIncome = currentBucket.income;
  const monthlyExpense = currentBucket.expense;
  const monthlySurplus = monthlyIncome - monthlyExpense;
  const savingsRatePercent =
    monthlyIncome > 0 ? Math.round((monthlySurplus / monthlyIncome) * 100) : 0;

  const scheduledMonthlyDebt = activeDebts.reduce((sum, d) => sum + d.minimumPayment, 0);
  const monthlyDebtBurden = Math.max(currentBucket.debtPayment, scheduledMonthlyDebt);
  const dtiPercent =
    monthlyIncome > 0
      ? Math.round((monthlyDebtBurden / monthlyIncome) * 100)
      : monthlyDebtBurden > 0
        ? 100
        : 0;

  const catTotalsCurrent = new Map<string, { name: string; color: string; current: number; threeMonthSum: number }>();
  for (const row of categoryRows.results) {
    const entry = catTotalsCurrent.get(row.cat_id) ?? {
      name: row.cat_name,
      color: row.cat_color,
      current: 0,
      threeMonthSum: 0,
    };
    entry.threeMonthSum += Number(row.total);
    if (row.ym === month) {
      entry.current += Number(row.total);
    }
    catTotalsCurrent.set(row.cat_id, entry);
  }

  const currentCatSum = Array.from(catTotalsCurrent.values()).reduce((s, c) => s + c.current, 0);
  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(catTotalsCurrent.entries())
    .filter(([, v]) => v.current > 0)
    .map(([id, v]) => ({
      categoryId: id,
      categoryName: v.name,
      color: v.color,
      amount: v.current,
      sharePercent: currentCatSum > 0 ? Math.round((v.current / currentCatSum) * 100) : 0,
      threeMonthAvg: Math.round(v.threeMonthSum / 3),
    }))
    .sort((a, b) => b.amount - a.amount);

  const withinBudgetCount = budgetData.items.filter((i) => i.status !== "overbudget").length;
  const healthScore = calculateFinancialHealthScore({
    monthlyIncome,
    monthlyExpense,
    monthlyDebtPayments: monthlyDebtBurden,
    currentEmergencyBalance: emergencySummary.emergencyGoal?.currentAmount ?? 0,
    emergencyTargetAmount:
      emergencySummary.emergencyGoal?.targetAmount ??
      emergencySummary.calculation.recommendedTarget,
    totalBudgetCategories: budgetData.items.length,
    withinBudgetCategories: withinBudgetCount,
  });

  const burnRate = calculateBurnRate({
    monthlyExpenses: trends.slice(-3).map((t) => t.expense),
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
    burnRate,
    trends,
    categoryBreakdown,
    budgetAlerts,
    reminders,
    accounts,
    activeDebts,
    savingsGoals,
    recentTransactions: recentTxRes.transactions,
  };
}
