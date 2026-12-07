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
  let budgetMetric = "Belum diatur";
  let budgetStatus: HealthPillarScore["status"] = "not_configured";
  let effectiveMaxScore = 100;

  if (input.totalBudgetCategories > 0) {
    const adherenceRatio = Math.min(
      1,
      Math.max(0, input.withinBudgetCategories / input.totalBudgetCategories)
    );
    const adherencePct = Math.round(adherenceRatio * 100);
    budgetScore = Math.round(adherenceRatio * 25);
    budgetMetric = `${input.withinBudgetCategories}/${input.totalBudgetCategories} kategori (${adherencePct}%)`;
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
      label: "Rasio Tabungan",
      score: savingsScore,
      maxScore: 25,
      metricText: income > 0 ? `${savingsRatePct}% dari pemasukan` : "Belum ada pemasukan bulan ini",
      status: savingsStatus,
    },
    {
      key: "dti_ratio",
      label: "Beban Hutang (DTI)",
      score: dtiScore,
      maxScore: 25,
      metricText: `${dtiPct}% terhadap pemasukan`,
      status: dtiStatus,
    },
    {
      key: "emergency_fund",
      label: "Kecukupan Dana Darurat",
      score: emergencyScore,
      maxScore: 25,
      metricText:
        input.emergencyTargetAmount > 0 ? `${emergencyPct}% dari target` : "Target belum diatur",
      status: emergencyStatus,
    },
    {
      key: "budget_adherence",
      label: "Kepatuhan Anggaran",
      score: budgetScore,
      maxScore: 25,
      metricText: budgetMetric,
      status: budgetStatus,
    },
  ];

  const recommendations: string[] = [];
  if (dtiPct > 30) {
    recommendations.push(
      `Porsi cicilan kamu sudah ${dtiPct}% dari pemasukan (aman di bawah 30%). Coba strategi Avalanche di halaman Cicilan buat tekan beban bunga.`
    );
  }
  if (input.emergencyTargetAmount <= 0) {
    recommendations.push(
      "Atur target Dana Darurat pakai rekening terpisah di halaman Tabungan biar dana cadangan kamu lebih aman."
    );
  } else if (emergencyPct < 100) {
    recommendations.push(
      `Dana Darurat kamu baru terisi ${emergencyPct}%. Prioritaskan transfer rutin ke rekening Dana Darurat lewat Payday Checklist.`
    );
  }
  if (income > 0 && savingsRatePct < 20) {
    recommendations.push(
      `Rasio tabungan bulan ini ${savingsRatePct}% (target sehat minimal 20%). Cek lagi pengeluaran non-wajib di halaman Budget.`
    );
  }
  if (input.totalBudgetCategories === 0) {
    recommendations.push(
      "Pasang batas budget bulanan per kategori biar ada pengingat otomatis pas pemakaian menyentuh 80%."
    );
  } else if (input.withinBudgetCategories < input.totalBudgetCategories) {
    const overCount = input.totalBudgetCategories - input.withinBudgetCategories;
    recommendations.push(
      `Ada ${overCount} kategori budget yang lewat batas bulan ini. Cek lagi pos pengeluaran itu sebelum akhir bulan.`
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
