import { sortDebtsByStrategy } from "./debt-engine";
import type { DebtOrder } from "./debt-plan";

export interface SmartSplitGoalInput {
  id: string;
  name: string;
  goalType: "emergency" | "general";
  accountId: string;
  bankName: string;
  accountNumber: string;
  currentAmount: number;
  targetAmount: number;
  priority: "high" | "medium" | "low";
  allocationMode: "percentage" | "fixed" | "target_based";
  allocationValue: number;
}

export interface SmartSplitDebtInput {
  id: string;
  name: string;
  remainingAmount: number;
  annualInterestRate: number;
  minimumPayment: number;
  customPriority: number;
  paymentBankName: string;
  paymentAccountNumber: string;
}

export interface SmartSplitOverride {
  emergencyPercent: number;
  extraDebtPercent: number;
  goalsPercent: number;
}

export interface SmartSplitAllocationItem {
  itemType: "debt_payment" | "saving_contribution";
  category: "debt_minimum" | "debt_extra" | "emergency_fund" | "savings_goal";
  title: string;
  bankName: string;
  accountNumber: string;
  amount: number;
  debtId?: string;
  savingsGoalId?: string;
  destinationAccountId?: string;
}

/** Everything the split needs besides the two amounts and the choices of the user. */
export interface SmartSplitBasis {
  emergencyTargetAmount: number;
  currentEmergencyAmount: number;
  debts: readonly SmartSplitDebtInput[];
  goals: readonly SmartSplitGoalInput[];
}

export interface SmartSplitInput extends SmartSplitBasis {
  incomeAmount: number;
  essentialExpenseAmount: number;
  debtStrategy: DebtOrder;
  override?: SmartSplitOverride;
}

/** Where the paycheck goes. Together these are the paycheck, or more when it falls short. */
export interface SmartSplitGroups {
  essentials: number;
  /** Minimum payments and the extra on top of them. */
  debts: number;
  emergency: number;
  goals: number;
  /** Has nowhere to go yet, so no transfer carries it. */
  unassigned: number;
}

export interface SmartSplitResult {
  phase: 1 | 2 | 3;
  reason: string;
  incomeAmount: number;
  essentialBudgetAmount: number;
  minimumDebtTotal: number;
  surplusAmount: number;
  /** What the paycheck lacks to cover the essentials and the minimum payments. */
  shortfallAmount: number;
  ratios: {
    emergencyPercent: number;
    extraDebtPercent: number;
    goalsPercent: number;
  };
  amounts: {
    emergencyAmount: number;
    extraDebtAmount: number;
    goalsAmount: number;
  };
  groups: SmartSplitGroups;
  /** The savings goal that would take in the unassigned amount, if one would. */
  missingGoal: "emergency" | "general" | null;
  checklistItems: SmartSplitAllocationItem[];
}

const HIGH_INTEREST_THRESHOLD = 12;

const PRIORITY_WEIGHT: Record<"high" | "medium" | "low", number> = {
  high: 3,
  medium: 2,
  low: 1,
};

function distributeByWeights(total: number, weights: number[]): number[] {
  if (total <= 0 || weights.length === 0) {
    return weights.map(() => 0);
  }
  const sumWeights = weights.reduce((s, w) => s + w, 0);
  if (sumWeights <= 0) {
    return weights.map(() => 0);
  }
  const allocations = weights.map((w) => Math.floor((total * w) / sumWeights));
  let remainder = total - allocations.reduce((s, a) => s + a, 0);
  for (let i = 0; remainder > 0 && i < allocations.length; i++) {
    allocations[i] += 1;
    remainder -= 1;
  }
  return allocations;
}

export function calculateSmartSplit(input: SmartSplitInput): SmartSplitResult {
  const incomeAmount = Math.max(0, Math.round(input.incomeAmount));
  const essentialBudgetAmount = Math.max(0, Math.round(input.essentialExpenseAmount));
  const activeDebts = input.debts.filter((d) => d.remainingAmount > 0);
  const minimumDebtTotal = activeDebts.reduce(
    (sum, d) => sum + Math.min(Math.round(d.minimumPayment), Math.round(d.remainingAmount)),
    0
  );
  const balance = incomeAmount - essentialBudgetAmount - minimumDebtTotal;
  const surplusAmount = Math.max(0, balance);
  const shortfallAmount = Math.max(0, -balance);

  const hasHighInterestDebt = activeDebts.some(
    (d) => d.annualInterestRate > HIGH_INTEREST_THRESHOLD
  );
  const hasAnyDebt = activeDebts.length > 0;
  const emergencyGap = Math.max(
    0,
    Math.round(input.emergencyTargetAmount) - Math.round(input.currentEmergencyAmount)
  );
  const hasInitialEmergencyBuffer =
    essentialBudgetAmount === 0 || input.currentEmergencyAmount >= essentialBudgetAmount;

  let phase: 1 | 2 | 3 = 3;
  let reason = "Nothing urgent, so each goal gets a part.";
  let ratios = { emergencyPercent: 50, extraDebtPercent: 0, goalsPercent: 50 };

  if (!hasInitialEmergencyBuffer) {
    phase = 1;
    reason = "Emergency fund first, it is under one month.";
    ratios = hasAnyDebt
      ? { emergencyPercent: 70, extraDebtPercent: 20, goalsPercent: 10 }
      : { emergencyPercent: 70, extraDebtPercent: 0, goalsPercent: 30 };
  } else if (hasHighInterestDebt) {
    phase = 2;
    reason = `High-interest debt first, above ${HIGH_INTEREST_THRESHOLD}% a year.`;
    ratios =
      emergencyGap > 0
        ? { emergencyPercent: 25, extraDebtPercent: 65, goalsPercent: 10 }
        : { emergencyPercent: 0, extraDebtPercent: 80, goalsPercent: 20 };
  } else {
    if (emergencyGap <= 0) {
      ratios = hasAnyDebt
        ? { emergencyPercent: 0, extraDebtPercent: 25, goalsPercent: 75 }
        : { emergencyPercent: 0, extraDebtPercent: 0, goalsPercent: 100 };
    } else if (hasAnyDebt) {
      ratios = { emergencyPercent: 45, extraDebtPercent: 15, goalsPercent: 40 };
    } else {
      ratios = { emergencyPercent: 50, extraDebtPercent: 0, goalsPercent: 50 };
    }
  }

  const emergencyGoal = input.goals.find((g) => g.goalType === "emergency");
  const generalGoals = input.goals.filter(
    (g) => g.goalType === "general" && g.targetAmount > g.currentAmount
  );

  if (input.override) {
    ratios = {
      emergencyPercent: Math.max(0, Math.round(input.override.emergencyPercent)),
      extraDebtPercent: Math.max(0, Math.round(input.override.extraDebtPercent)),
      goalsPercent: Math.max(0, Math.round(input.override.goalsPercent)),
    };
  } else {
    // Rebalance unused buckets when user has no general goals or no active debts.
    if (!hasAnyDebt && ratios.extraDebtPercent > 0) {
      ratios.goalsPercent += ratios.extraDebtPercent;
      ratios.extraDebtPercent = 0;
    }
    if (generalGoals.length === 0 && ratios.goalsPercent > 0) {
      if (emergencyGap > 0) {
        ratios.emergencyPercent += ratios.goalsPercent;
      } else if (hasAnyDebt) {
        ratios.extraDebtPercent += ratios.goalsPercent;
      }
      ratios.goalsPercent = 0;
    }
  }

  const totalRatio = Math.min(
    100,
    ratios.emergencyPercent + ratios.extraDebtPercent + ratios.goalsPercent
  );
  const [emergencyAmount, extraDebtAmount, goalsAmount] =
    totalRatio > 0
      ? distributeByWeights(Math.round((surplusAmount * totalRatio) / 100), [
          ratios.emergencyPercent,
          ratios.extraDebtPercent,
          ratios.goalsPercent,
        ])
      : [0, 0, 0];

  const checklistItems: SmartSplitAllocationItem[] = [];

  let remainingExtraDebt = extraDebtAmount;
  for (const debt of sortDebtsByStrategy(activeDebts, input.debtStrategy)) {
    const minPay = Math.min(Math.round(debt.minimumPayment), Math.round(debt.remainingAmount));
    const roomForExtra = Math.max(0, Math.round(debt.remainingAmount) - minPay);
    const extraForThis = Math.min(roomForExtra, remainingExtraDebt);
    remainingExtraDebt -= extraForThis;
    const totalForDebt = minPay + extraForThis;

    if (totalForDebt > 0) {
      checklistItems.push({
        itemType: "debt_payment",
        category: extraForThis > 0 ? "debt_extra" : "debt_minimum",
        title: debt.name,
        bankName: debt.paymentBankName,
        accountNumber: debt.paymentAccountNumber,
        amount: totalForDebt,
        debtId: debt.id,
      });
    }
  }

  if (emergencyAmount > 0 && emergencyGoal) {
    checklistItems.push({
      itemType: "saving_contribution",
      category: "emergency_fund",
      title: emergencyGoal.name,
      bankName: emergencyGoal.bankName,
      accountNumber: emergencyGoal.accountNumber,
      amount: emergencyAmount,
      savingsGoalId: emergencyGoal.id,
      destinationAccountId: emergencyGoal.accountId,
    });
  }

  if (goalsAmount > 0 && generalGoals.length > 0) {
    const weights = generalGoals.map((g) => PRIORITY_WEIGHT[g.priority] ?? 2);
    const splitAmounts = distributeByWeights(goalsAmount, weights);
    generalGoals.forEach((goal, idx) => {
      const amount = splitAmounts[idx] ?? 0;
      if (amount > 0) {
        checklistItems.push({
          itemType: "saving_contribution",
          category: "savings_goal",
          title: goal.name,
          bankName: goal.bankName,
          accountNumber: goal.accountNumber,
          amount,
          savingsGoalId: goal.id,
          destinationAccountId: goal.accountId,
        });
      }
    });
  }

  const extraDebtPaid = extraDebtAmount - remainingExtraDebt;
  const groups: SmartSplitGroups = {
    essentials: essentialBudgetAmount,
    debts: minimumDebtTotal + extraDebtPaid,
    emergency: emergencyGoal ? emergencyAmount : 0,
    goals: generalGoals.length > 0 ? goalsAmount : 0,
    unassigned: 0,
  };
  groups.unassigned = surplusAmount - extraDebtPaid - groups.emergency - groups.goals;

  let missingGoal: SmartSplitResult["missingGoal"] = null;
  if (groups.unassigned > 0) {
    if (!emergencyGoal && emergencyAmount > 0) missingGoal = "emergency";
    else if (generalGoals.length === 0) missingGoal = "general";
  }

  return {
    phase,
    reason,
    incomeAmount,
    essentialBudgetAmount,
    minimumDebtTotal,
    surplusAmount,
    shortfallAmount,
    ratios,
    amounts: {
      emergencyAmount,
      extraDebtAmount,
      goalsAmount,
    },
    groups,
    missingGoal,
    checklistItems,
  };
}
