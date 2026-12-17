export interface HealthPillarScore {
  key: "savings_rate" | "dti_ratio" | "emergency_fund" | "budget_adherence";
  label: string;
  score: number;
  maxScore: number;
  metricText: string;
  status: "good" | "warning" | "critical" | "not_configured";
}

export interface FinancialHealthScoreResult {
  totalScore: number;
  gradeLabel: "Perlu Perhatian" | "Cukup Sehat" | "Sehat" | "Sangat Sehat";
  pillars: HealthPillarScore[];
  recommendations: string[];
}

export function formatHealthGradeLabel(grade: FinancialHealthScoreResult["gradeLabel"]): string {
  switch (grade) {
    case "Sangat Sehat":
      return "Excellent";
    case "Sehat":
      return "Healthy";
    case "Cukup Sehat":
      return "Fair";
    case "Perlu Perhatian":
      return "Needs attention";
  }
}

const NO_INCOME = "No income recorded this month";

const PILLAR_PROBLEMS: Record<HealthPillarScore["key"], string> = {
  savings_rate: "Savings rate is low",
  dti_ratio: "Debt payments are high",
  emergency_fund: "Emergency fund is low",
  budget_adherence: "Some budgets are over their limit",
};

/** The one thing to fix first, in a few words. What is not set up yet comes after real problems. */
export function describeWeakestPillar(pillars: readonly HealthPillarScore[]): string {
  for (const status of ["critical", "warning", "not_configured"] as const) {
    const [weakest] = pillars
      .filter((p) => p.status === status)
      .sort((a, b) => a.score / a.maxScore - b.score / b.maxScore);
    if (!weakest) continue;
    if (weakest.metricText === NO_INCOME) return NO_INCOME;
    if (status !== "not_configured") return PILLAR_PROBLEMS[weakest.key];
    return weakest.key === "emergency_fund"
      ? "No emergency fund target yet"
      : "No monthly budgets yet";
  }
  return "Everything looks good";
}

export interface BurnRateResult {
  averageMonthlyExpense: number;
  liquidAssets: number;
  runwayMonths: number;
}

export function calculateFinancialHealthScore(input: {
  monthlyIncome: number;
  monthlyExpense: number;
  monthlyDebtPayments: number;
  currentEmergencyBalance: number;
  emergencyTargetAmount: number;
  totalBudgetCategories: number;
  withinBudgetCategories: number;
}): FinancialHealthScoreResult {
  const income = Math.max(0, Math.round(input.monthlyIncome));
  const expense = Math.max(0, Math.round(input.monthlyExpense));
  const debtPayments = Math.max(0, Math.round(input.monthlyDebtPayments));
  const surplus = income - expense;

  const savingsRatePct = income > 0 ? Math.round((surplus / income) * 100) : 0;
  let savingsScore = 0;
  if (income > 0 && surplus > 0) {
    savingsScore = Math.min(25, Math.round((Math.min(20, (surplus / income) * 100) / 20) * 25));
  }
  const savingsStatus: HealthPillarScore["status"] =
    savingsRatePct >= 20 ? "good" : savingsRatePct >= 10 ? "warning" : "critical";

  const dtiPct = income > 0 ? Math.round((debtPayments / income) * 100) : debtPayments > 0 ? 100 : 0;
  let dtiScore = 25;
  if (dtiPct <= 20) dtiScore = 25;
  else if (dtiPct <= 30) dtiScore = 20;
  else if (dtiPct <= 40) dtiScore = 12;
  else if (dtiPct <= 50) dtiScore = 5;
  else dtiScore = 0;
  const dtiStatus: HealthPillarScore["status"] =
    dtiPct <= 30 ? "good" : dtiPct <= 40 ? "warning" : "critical";

  const emergencyRatio =
    input.emergencyTargetAmount > 0
      ? Math.min(1, Math.max(0, input.currentEmergencyBalance / input.emergencyTargetAmount))
      : 0;
  const emergencyPct = Math.round(emergencyRatio * 100);
  const emergencyScore =
    input.emergencyTargetAmount > 0 ? Math.min(25, Math.round(emergencyRatio * 25)) : 0;
  const emergencyStatus: HealthPillarScore["status"] =
    input.emergencyTargetAmount <= 0
      ? "not_configured"
      : emergencyPct >= 100
        ? "good"
        : emergencyPct >= 40
          ? "warning"
          : "critical";

  let budgetScore = 0;
  let budgetMetric = "Not set";
  let budgetStatus: HealthPillarScore["status"] = "not_configured";
  let effectiveMaxScore = 100;

  if (input.totalBudgetCategories > 0) {
    const adherenceRatio = Math.min(
      1,
      Math.max(0, input.withinBudgetCategories / input.totalBudgetCategories)
    );
    const adherencePct = Math.round(adherenceRatio * 100);
    budgetScore = Math.round(adherenceRatio * 25);
    budgetMetric = `${input.withinBudgetCategories}/${input.totalBudgetCategories} categories (${adherencePct}%)`;
    budgetStatus = adherencePct >= 85 ? "good" : adherencePct >= 60 ? "warning" : "critical";
  } else {
    // Do not assign a false zero penalty when user has not configured monthly budgets yet.
    effectiveMaxScore = 75;
  }

  const rawTotal = savingsScore + dtiScore + emergencyScore + budgetScore;
  const totalScore =
    effectiveMaxScore > 0 ? Math.min(100, Math.round((rawTotal / effectiveMaxScore) * 100)) : 0;

  const gradeLabel: FinancialHealthScoreResult["gradeLabel"] =
    totalScore >= 90
      ? "Sangat Sehat"
      : totalScore >= 75
        ? "Sehat"
        : totalScore >= 50
          ? "Cukup Sehat"
          : "Perlu Perhatian";

  const pillars: HealthPillarScore[] = [
    {
      key: "savings_rate",
      label: "Savings rate",
      score: savingsScore,
      maxScore: 25,
      metricText: income > 0 ? `${savingsRatePct}% of income` : NO_INCOME,
      status: savingsStatus,
    },
    {
      key: "dti_ratio",
      label: "Debt load (DTI)",
      score: dtiScore,
      maxScore: 25,
      metricText: `${dtiPct}% of income`,
      status: dtiStatus,
    },
    {
      key: "emergency_fund",
      label: "Emergency fund",
      score: emergencyScore,
      maxScore: 25,
      metricText:
        input.emergencyTargetAmount > 0 ? `${emergencyPct}% of target` : "Target not set",
      status: emergencyStatus,
    },
    {
      key: "budget_adherence",
      label: "Budget adherence",
      score: budgetScore,
      maxScore: 25,
      metricText: budgetMetric,
      status: budgetStatus,
    },
  ];

  const recommendations: string[] = [];
  if (dtiPct > 30) {
    recommendations.push(
      `Debt payments take ${dtiPct}% of your income (under 30% is safer). Compare Avalanche payoff options on the Debts page to reduce interest.`
    );
  }
  if (input.emergencyTargetAmount <= 0) {
    recommendations.push(
      "Set an emergency fund target in a dedicated account on the Savings page so your reserve stays separate from daily spending."
    );
  } else if (emergencyPct < 100) {
    recommendations.push(
      `Your emergency fund is at ${emergencyPct}% of target. Schedule recurring transfers through the Payday Split checklist.`
    );
  }
  if (income > 0 && savingsRatePct < 20) {
    recommendations.push(
      `Your savings rate this month is ${savingsRatePct}% (20% is a solid target). Review discretionary categories on the Budgets page.`
    );
  }
  if (input.totalBudgetCategories === 0) {
    recommendations.push(
      "Set monthly limits per category on the Budgets page to get an alert once spending hits 80%."
    );
  } else if (input.withinBudgetCategories < input.totalBudgetCategories) {
    const overCount = input.totalBudgetCategories - input.withinBudgetCategories;
    recommendations.push(
      `${overCount} budget ${overCount === 1 ? "category is" : "categories are"} over limit this month. Review those categories before month end.`
    );
  }

  return {
    totalScore,
    gradeLabel,
    pillars,
    recommendations: recommendations.slice(0, 3),
  };
}

export function calculateBurnRate(input: {
  monthlyExpenses: readonly number[];
  liquidAssets: number;
}): BurnRateResult {
  const nonZero = input.monthlyExpenses.filter((v) => v > 0);
  const averageMonthlyExpense =
    nonZero.length > 0
      ? Math.round(nonZero.reduce((sum, v) => sum + v, 0) / nonZero.length)
      : 0;
  const liquidAssets = Math.max(0, Math.round(input.liquidAssets));
  const runwayMonths =
    averageMonthlyExpense > 0 ? Number((liquidAssets / averageMonthlyExpense).toFixed(1)) : 0;

  return {
    averageMonthlyExpense,
    liquidAssets,
    runwayMonths,
  };
}
