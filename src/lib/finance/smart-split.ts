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

export interface SmartSplitResult {
  phase: 1 | 2 | 3;
  phaseTitle: string;
  phaseReason: string;
  incomeAmount: number;
  essentialBudgetAmount: number;
  minimumDebtTotal: number;
  surplusAmount: number;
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

export function calculateSmartSplit(input: {
  incomeAmount: number;
  essentialExpenseAmount: number;
  emergencyTargetAmount: number;
  currentEmergencyAmount: number;
  debts: readonly SmartSplitDebtInput[];
  goals: readonly SmartSplitGoalInput[];
  debtStrategy: "avalanche" | "snowball" | "custom";
  override?: SmartSplitOverride;
}): SmartSplitResult {
  const incomeAmount = Math.max(0, Math.round(input.incomeAmount));
  const essentialBudgetAmount = Math.max(0, Math.round(input.essentialExpenseAmount));
  const activeDebts = input.debts.filter((d) => d.remainingAmount > 0);
  const minimumDebtTotal = activeDebts.reduce(
    (sum, d) => sum + Math.min(Math.round(d.minimumPayment), Math.round(d.remainingAmount)),
    0
  );
  const surplusAmount = Math.max(0, incomeAmount - essentialBudgetAmount - minimumDebtTotal);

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
  let phaseTitle = "Fase 3: Stabil & Ngebut Nabung";
  let phaseReason =
    "Dana darurat awal sudah aman dan gak ada cicilan berbunga tinggi (>12%/tahun). Fokus penuhin Dana Darurat dulu, lalu gas ke target tabungan kamu.";
  let ratios = { emergencyPercent: 50, extraDebtPercent: 0, goalsPercent: 50 };

  if (!hasInitialEmergencyBuffer) {
    phase = 1;
    phaseTitle = "Fase 1: Amankan Dana Darurat Awal";
    phaseReason =
      "Dana darurat kamu masih di bawah 1 bulan pengeluaran wajib. Arahkan 70% surplus ke sini dulu biar gak perlu ambil cicilan baru pas ada kejadian mendadak.";
    ratios = hasAnyDebt
      ? { emergencyPercent: 70, extraDebtPercent: 20, goalsPercent: 10 }
      : { emergencyPercent: 70, extraDebtPercent: 0, goalsPercent: 30 };
  } else if (hasHighInterestDebt) {
    phase = 2;
    phaseTitle = "Fase 2: Beresin Cicilan Bunga Tinggi";
    phaseReason =
      "Ada cicilan aktif dengan bunga di atas 12% per tahun. Arahkan 65% surplus sebagai bayar ekstra biar bunga gak terus bengkak.";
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
    const ePct = Math.max(0, Math.round(input.override.emergencyPercent));
    const dPct = Math.max(0, Math.round(input.override.extraDebtPercent));
    const gPct = Math.max(0, Math.round(input.override.goalsPercent));
    const totalPct = ePct + dPct + gPct;
    if (totalPct > 0 && totalPct <= 100) {
      ratios = {
        emergencyPercent: ePct,
        extraDebtPercent: dPct,
        goalsPercent: gPct,
      };
    }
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

  const totalRatio = ratios.emergencyPercent + ratios.extraDebtPercent + ratios.goalsPercent;
  const [emergencyAmount, extraDebtAmount, goalsAmount] =
    totalRatio > 0
      ? distributeByWeights(Math.round((surplusAmount * totalRatio) / 100), [
          ratios.emergencyPercent,
          ratios.extraDebtPercent,
          ratios.goalsPercent,
        ])
      : [0, 0, 0];

  const checklistItems: SmartSplitAllocationItem[] = [];

  const sortedDebts = [...activeDebts].sort((a, b) => {
    if (input.debtStrategy === "snowball") {
      return a.remainingAmount - b.remainingAmount || b.annualInterestRate - a.annualInterestRate;
    }
    return b.annualInterestRate - a.annualInterestRate || a.remainingAmount - b.remainingAmount;
  });

  let remainingExtraDebt = extraDebtAmount;
  for (const debt of sortedDebts) {
    const minPay = Math.min(Math.round(debt.minimumPayment), Math.round(debt.remainingAmount));
    const roomForExtra = Math.max(0, Math.round(debt.remainingAmount) - minPay);
    const extraForThis = Math.min(roomForExtra, remainingExtraDebt);
    remainingExtraDebt -= extraForThis;
    const totalForDebt = minPay + extraForThis;

    if (totalForDebt > 0) {
      checklistItems.push({
        itemType: "debt_payment",
        category: extraForThis > 0 ? "debt_extra" : "debt_minimum",
        title:
          extraForThis > 0
            ? `Cicilan + Ekstra: ${debt.name}`
            : `Cicilan Minimum: ${debt.name}`,
        bankName: debt.paymentBankName || "Rekening Pembayaran Hutang",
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
      title: `Setor ${emergencyGoal.name}`,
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
          title: `Setor ${goal.name}`,
          bankName: goal.bankName,
          accountNumber: goal.accountNumber,
          amount,
          savingsGoalId: goal.id,
          destinationAccountId: goal.accountId,
        });
      }
    });
  }

  return {
    phase,
    phaseTitle,
    phaseReason,
    incomeAmount,
    essentialBudgetAmount,
    minimumDebtTotal,
    surplusAmount,
    ratios,
    amounts: {
      emergencyAmount,
      extraDebtAmount,
      goalsAmount,
    },
    checklistItems,
  };
}
