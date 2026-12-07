export type DependentStatus =
  | "single_no_dependents"
  | "single_with_dependents"
  | "married_no_children"
  | "married_with_children"
  | "irregular_income";

export interface EmergencyFundProfile {
  status: DependentStatus;
  label: string;
  minMonths: number;
  recommendedMonths: number;
  maxMonths: number;
}

export const EMERGENCY_FUND_PROFILES: Record<DependentStatus, EmergencyFundProfile> = {
  single_no_dependents: {
    status: "single_no_dependents",
    label: "Lajang tanpa tanggungan",
    minMonths: 3,
    recommendedMonths: 6,
    maxMonths: 6,
  },
  single_with_dependents: {
    status: "single_with_dependents",
    label: "Lajang dengan tanggungan",
    minMonths: 6,
    recommendedMonths: 6,
    maxMonths: 9,
  },
  married_no_children: {
    status: "married_no_children",
    label: "Menikah tanpa anak",
    minMonths: 6,
    recommendedMonths: 6,
    maxMonths: 9,
  },
  married_with_children: {
    status: "married_with_children",
    label: "Menikah dengan anak",
    minMonths: 9,
    recommendedMonths: 12,
    maxMonths: 12,
  },
  irregular_income: {
    status: "irregular_income",
    label: "Pendapatan tidak tetap / freelancer",
    minMonths: 9,
    recommendedMonths: 12,
    maxMonths: 12,
  },
};

export interface EmergencyFundCalculation {
  monthlyEssentialExpense: number;
  targetMonths: number;
  recommendedTarget: number;
  currentEmergencyBalance: number;
  shortfall: number;
  coverageMonths: number;
  progressPercent: number;
}

export function calculateEmergencyFund(input: {
  monthlyEssentialExpense: number;
  dependentStatus: DependentStatus;
  customMonths?: number;
  currentEmergencyBalance: number;
}): EmergencyFundCalculation {
  const profile =
    EMERGENCY_FUND_PROFILES[input.dependentStatus] ??
    EMERGENCY_FUND_PROFILES.single_no_dependents;
  const targetMonths = Math.max(
    1,
    Math.min(24, Math.round(input.customMonths ?? profile.recommendedMonths))
  );
  const monthlyEssential = Math.max(0, Math.round(input.monthlyEssentialExpense));
  const currentBalance = Math.max(0, Math.round(input.currentEmergencyBalance));
  const recommendedTarget = monthlyEssential * targetMonths;
  const shortfall = Math.max(0, recommendedTarget - currentBalance);
  const coverageMonths =
    monthlyEssential > 0 ? Number((currentBalance / monthlyEssential).toFixed(1)) : 0;
  const progressPercent =
    recommendedTarget > 0
      ? Math.min(100, Math.round((currentBalance / recommendedTarget) * 100))
      : 0;

  return {
    monthlyEssentialExpense: monthlyEssential,
    targetMonths,
    recommendedTarget,
    currentEmergencyBalance: currentBalance,
    shortfall,
    coverageMonths,
    progressPercent,
  };
}

export interface SavingsGoalProgress {
  progressPercent: number;
  remainingAmount: number;
  monthsRemainingToTarget: number | null;
  requiredMonthlyContribution: number | null;
  estimatedMonthsAtCurrentRate: number | null;
  isOnTrack: boolean | null;
}

function monthsBetweenISO(fromDateISO: string, toDateISO: string): number {
  const [fy, fm] = fromDateISO.slice(0, 7).split("-").map(Number);
  const [ty, tm] = toDateISO.slice(0, 7).split("-").map(Number);
  if (!fy || !fm || !ty || !tm) return 0;
  return (ty - fy) * 12 + (tm - fm);
}

export function calculateSavingsGoalProgress(input: {
  currentAmount: number;
  targetAmount: number;
  targetDate: string | null;
  plannedMonthlyContribution: number;
  todayISO: string;
}): SavingsGoalProgress {
  const target = Math.max(1, Math.round(input.targetAmount));
  const current = Math.max(0, Math.round(input.currentAmount));
  const remainingAmount = Math.max(0, target - current);
  const progressPercent = Math.min(100, Math.round((current / target) * 100));

  let monthsRemainingToTarget: number | null = null;
  let requiredMonthlyContribution: number | null = null;

  if (input.targetDate) {
    const rawMonths = monthsBetweenISO(input.todayISO, input.targetDate);
    monthsRemainingToTarget = Math.max(1, rawMonths);
    requiredMonthlyContribution =
      remainingAmount === 0 ? 0 : Math.ceil(remainingAmount / monthsRemainingToTarget);
  }

  const planned = Math.max(0, Math.round(input.plannedMonthlyContribution));
  const estimatedMonthsAtCurrentRate =
    remainingAmount === 0
      ? 0
      : planned > 0
        ? Math.ceil(remainingAmount / planned)
        : null;

  let isOnTrack: boolean | null = null;
  if (remainingAmount === 0) {
    isOnTrack = true;
  } else if (requiredMonthlyContribution !== null && planned > 0) {
    isOnTrack = planned >= requiredMonthlyContribution;
  }

  return {
    progressPercent,
    remainingAmount,
    monthsRemainingToTarget,
    requiredMonthlyContribution,
    estimatedMonthsAtCurrentRate,
    isOnTrack,
  };
}

export function calculateRule503020(monthlyIncome: number): {
  needs: number;
  wants: number;
  savingsAndDebt: number;
} {
  const income = Math.max(0, Math.round(monthlyIncome));
  const needs = Math.round(income * 0.5);
  const wants = Math.round(income * 0.3);
  const savingsAndDebt = Math.max(0, income - needs - wants);
  return { needs, wants, savingsAndDebt };
}
