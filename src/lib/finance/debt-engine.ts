export type DebtStrategy = "avalanche" | "snowball" | "custom" | "minimum_only";
export type InterestType = "effective" | "flat" | "zero";

export interface DebtInput {
  id: string;
  name: string;
  principalAmount: number;
  remainingAmount: number;
  annualInterestRate: number;
  interestType: InterestType;
  minimumPayment: number;
  customPriority: number;
}

export interface DebtMonthlyBreakdown {
  debtId: string;
  debtName: string;
  startingBalance: number;
  interestCharged: number;
  principalPaid: number;
  totalPayment: number;
  endingBalance: number;
  paidOffThisMonth: boolean;
}

export interface DebtScheduleMonth {
  monthIndex: number;
  monthLabel: string;
  totalPayment: number;
  totalInterest: number;
  totalPrincipal: number;
  totalRemaining: number;
  debts: DebtMonthlyBreakdown[];
}

export interface DebtSimulationResult {
  strategy: DebtStrategy;
  monthsToPayoff: number;
  debtFreeMonth: string | null;
  totalInterestPaid: number;
  totalPaid: number;
  hasNegativeAmortization: boolean;
  warningMessage: string | null;
  payoffOrder: { debtId: string; debtName: string; paidOffMonth: number }[];
  schedule: DebtScheduleMonth[];
}

export interface DebtStrategyComparison {
  minimumOnly: DebtSimulationResult;
  avalanche: DebtSimulationResult;
  snowball: DebtSimulationResult;
  custom: DebtSimulationResult;
  avalancheSavingsVsMinimum: {
    interestSaved: number;
    monthsSaved: number;
  };
  snowballSavingsVsMinimum: {
    interestSaved: number;
    monthsSaved: number;
  };
}

const MAX_SIMULATION_MONTHS = 600;

function addMonthsToISO(startMonth: string, offset: number): string {
  const [y, m] = startMonth.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + offset, 1));
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function computeMonthlyInterest(debt: DebtInput, currentBalance: number): number {
  if (currentBalance <= 0 || debt.interestType === "zero" || debt.annualInterestRate <= 0) {
    return 0;
  }
  const monthlyRate = debt.annualInterestRate / 100 / 12;
  if (debt.interestType === "flat") {
    return Math.round(debt.principalAmount * monthlyRate);
  }
  return Math.round(currentBalance * monthlyRate);
}

export function sortDebtsByStrategy<
  T extends Pick<DebtInput, "name" | "remainingAmount" | "annualInterestRate" | "customPriority">,
>(debts: readonly T[], strategy: DebtStrategy): T[] {
  return [...debts].sort((a, b) => {
    if (strategy === "avalanche") {
      return (
        b.annualInterestRate - a.annualInterestRate ||
        a.remainingAmount - b.remainingAmount ||
        a.name.localeCompare(b.name)
      );
    }
    if (strategy === "snowball") {
      return (
        a.remainingAmount - b.remainingAmount ||
        b.annualInterestRate - a.annualInterestRate ||
        a.name.localeCompare(b.name)
      );
    }
    if (strategy === "custom") {
      return (
        a.customPriority - b.customPriority ||
        b.annualInterestRate - a.annualInterestRate ||
        a.name.localeCompare(b.name)
      );
    }
    return a.name.localeCompare(b.name);
  });
}

export function simulateDebtPayoff(
  debts: readonly DebtInput[],
  strategy: DebtStrategy,
  extraMonthlyBudget: number,
  startMonth: string
): DebtSimulationResult {
  const activeInitial = debts.filter((d) => d.remainingAmount > 0);
  if (activeInitial.length === 0) {
    return {
      strategy,
      monthsToPayoff: 0,
      debtFreeMonth: startMonth,
      totalInterestPaid: 0,
      totalPaid: 0,
      hasNegativeAmortization: false,
      warningMessage: null,
      payoffOrder: [],
      schedule: [],
    };
  }

  const ordered = sortDebtsByStrategy(activeInitial, strategy);
  const balances = new Map<string, number>();
  for (const d of ordered) {
    balances.set(d.id, Math.round(d.remainingAmount));
  }

  const baseMonthlyBudget =
    ordered.reduce((sum, d) => sum + Math.max(0, Math.round(d.minimumPayment)), 0) +
    (strategy === "minimum_only" ? 0 : Math.max(0, Math.round(extraMonthlyBudget)));

  const schedule: DebtScheduleMonth[] = [];
  const payoffOrder: { debtId: string; debtName: string; paidOffMonth: number }[] = [];
  let totalInterestPaid = 0;
  let totalPaid = 0;
  let hasNegativeAmortization = false;
  let warningMessage: string | null = null;

  for (let monthIndex = 1; monthIndex <= MAX_SIMULATION_MONTHS; monthIndex++) {
    const activeDebts = ordered.filter((d) => (balances.get(d.id) ?? 0) > 0);
    if (activeDebts.length === 0) {
      break;
    }

    const monthlyInterestMap = new Map<string, number>();
    for (const d of activeDebts) {
      const bal = balances.get(d.id) ?? 0;
      monthlyInterestMap.set(d.id, computeMonthlyInterest(d, bal));
    }

    const totalMonthlyInterest = Array.from(monthlyInterestMap.values()).reduce(
      (sum, v) => sum + v,
      0
    );

    const effectiveBudget =
      strategy === "minimum_only"
        ? activeDebts.reduce((sum, d) => sum + Math.max(0, Math.round(d.minimumPayment)), 0)
        : baseMonthlyBudget;

    if (effectiveBudget <= totalMonthlyInterest) {
      hasNegativeAmortization = true;
      warningMessage =
        "Your payments do not cover the monthly interest, so this debt keeps growing. Pay more each month.";
    }

    const paymentMap = new Map<string, number>();
    let remainingBudget = effectiveBudget;

    // First pass: satisfy minimum payments on every active debt.
    for (const d of activeDebts) {
      const bal = balances.get(d.id) ?? 0;
      const interest = monthlyInterestMap.get(d.id) ?? 0;
      const maxPayoff = bal + interest;
      const minRequired = Math.min(Math.max(0, Math.round(d.minimumPayment)), maxPayoff);
      const allocated = Math.min(minRequired, remainingBudget);
      paymentMap.set(d.id, allocated);
      remainingBudget -= allocated;
    }

    // Second pass: direct all leftover budget (extra + rollover from paid-off debts) by strategy priority.
    if (strategy !== "minimum_only" && remainingBudget > 0) {
      for (const d of activeDebts) {
        if (remainingBudget <= 0) break;
        const bal = balances.get(d.id) ?? 0;
        const interest = monthlyInterestMap.get(d.id) ?? 0;
        const alreadyPaid = paymentMap.get(d.id) ?? 0;
        const stillNeeded = Math.max(0, bal + interest - alreadyPaid);
        if (stillNeeded <= 0) continue;
        const extra = Math.min(stillNeeded, remainingBudget);
        paymentMap.set(d.id, alreadyPaid + extra);
        remainingBudget -= extra;
      }
    }

    const monthDebts: DebtMonthlyBreakdown[] = [];
    let monthTotalPayment = 0;
    let monthTotalInterest = 0;
    let monthTotalPrincipal = 0;
    let monthTotalRemaining = 0;

    for (const d of activeDebts) {
      const startBal = balances.get(d.id) ?? 0;
      const interest = monthlyInterestMap.get(d.id) ?? 0;
      const payment = paymentMap.get(d.id) ?? 0;
      const rawEnding = startBal + interest - payment;
      const endingBalance = Math.max(0, rawEnding);
      const principalPaid = startBal - endingBalance;

      balances.set(d.id, endingBalance);
      const paidOffThisMonth = endingBalance === 0 && startBal > 0;
      if (paidOffThisMonth) {
        payoffOrder.push({ debtId: d.id, debtName: d.name, paidOffMonth: monthIndex });
      }

      monthTotalPayment += payment;
      monthTotalInterest += interest;
      monthTotalPrincipal += principalPaid;
      monthTotalRemaining += endingBalance;

      monthDebts.push({
        debtId: d.id,
        debtName: d.name,
        startingBalance: startBal,
        interestCharged: interest,
        principalPaid,
        totalPayment: payment,
        endingBalance,
        paidOffThisMonth,
      });
    }

    totalInterestPaid += monthTotalInterest;
    totalPaid += monthTotalPayment;

    schedule.push({
      monthIndex,
      monthLabel: addMonthsToISO(startMonth, monthIndex - 1),
      totalPayment: monthTotalPayment,
      totalInterest: monthTotalInterest,
      totalPrincipal: monthTotalPrincipal,
      totalRemaining: monthTotalRemaining,
      debts: monthDebts,
    });

    if (monthTotalRemaining === 0) {
      break;
    }
    if (hasNegativeAmortization && monthIndex >= 12) {
      break;
    }
  }

  const stillRemaining = Array.from(balances.values()).reduce((sum, v) => sum + v, 0);
  if (stillRemaining > 0 && !warningMessage) {
    hasNegativeAmortization = true;
    warningMessage =
      "At this payment rate, payoff takes more than 50 years. Add an extra monthly payment to shorten the timeline.";
  }

  const monthsToPayoff = schedule.length;
  const debtFreeMonth =
    stillRemaining === 0 && monthsToPayoff > 0
      ? schedule[schedule.length - 1].monthLabel
      : null;

  return {
    strategy,
    monthsToPayoff,
    debtFreeMonth,
    totalInterestPaid,
    totalPaid,
    hasNegativeAmortization,
    warningMessage,
    payoffOrder,
    schedule,
  };
}

export function compareDebtStrategies(
  debts: readonly DebtInput[],
  extraMonthlyBudget: number,
  startMonth: string
): DebtStrategyComparison {
  const minimumOnly = simulateDebtPayoff(debts, "minimum_only", 0, startMonth);
  const avalanche = simulateDebtPayoff(debts, "avalanche", extraMonthlyBudget, startMonth);
  const snowball = simulateDebtPayoff(debts, "snowball", extraMonthlyBudget, startMonth);
  const custom = simulateDebtPayoff(debts, "custom", extraMonthlyBudget, startMonth);

  return {
    minimumOnly,
    avalanche,
    snowball,
    custom,
    avalancheSavingsVsMinimum: {
      interestSaved: Math.max(0, minimumOnly.totalInterestPaid - avalanche.totalInterestPaid),
      monthsSaved: Math.max(0, minimumOnly.monthsToPayoff - avalanche.monthsToPayoff),
    },
    snowballSavingsVsMinimum: {
      interestSaved: Math.max(0, minimumOnly.totalInterestPaid - snowball.totalInterestPaid),
      monthsSaved: Math.max(0, minimumOnly.monthsToPayoff - snowball.monthsToPayoff),
    },
  };
}
