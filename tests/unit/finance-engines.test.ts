import { describe, expect, it } from "vitest";
import {
  constantTimeEqual,
  generateRandomToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from "@/src/lib/security/crypto";
import { formatIDR, maskAccountNumber } from "@/src/lib/format/currency";
import { formatQrisNote, parseQrisNote } from "@/src/lib/format/qris";
import { compareDebtStrategies, simulateDebtPayoff } from "@/src/lib/finance/debt-engine";
import {
  calculateEmergencyFund,
  calculateSavingsGoalProgress,
} from "@/src/lib/finance/savings-planner";
import { calculateSmartSplit } from "@/src/lib/finance/smart-split";
import {
  calculateBurnRate,
  calculateFinancialHealthScore,
  describeWeakestPillar,
} from "@/src/lib/finance/health-score";

describe("Web Crypto security helpers", () => {
  it("hashes passwords with unique salts and verifies accurately", async () => {
    const a = await hashPassword("RahasiaFinrest2026!");
    const b = await hashPassword("RahasiaFinrest2026!");
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
    expect(await verifyPassword("RahasiaFinrest2026!", a.hash, a.salt)).toBe(true);
    expect(await verifyPassword("SalahPassword!", a.hash, a.salt)).toBe(false);
  });

  it("generates unique random tokens and SHA-256 hashes", async () => {
    const t1 = generateRandomToken(32);
    const t2 = generateRandomToken(32);
    expect(t1).toHaveLength(64);
    expect(t1).not.toBe(t2);
    expect(await sha256Hex(t1)).toHaveLength(64);
    expect(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3]))).toBe(true);
    expect(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4]))).toBe(false);
  });
});

describe("Currency and privacy formatters", () => {
  it("masks Rupiah amounts and account numbers when privacy mode is enabled", () => {
    expect(formatIDR(1500000, false)).toContain("1.500.000");
    expect(formatIDR(1500000, true)).toBe("Rp ••••••");
    expect(maskAccountNumber("8820123456", false)).toBe("8820123456");
    expect(maskAccountNumber("8820123456", true)).toBe("•••• 3456");
  });

  it("parses and formats QRIS transaction note tags cleanly without duplicating prefixes", () => {
    expect(formatQrisNote("Kopi Kenangan", true)).toBe("[QRIS] Kopi Kenangan");
    expect(formatQrisNote("[QRIS] Kopi Kenangan", true)).toBe("[QRIS] Kopi Kenangan");
    expect(formatQrisNote("[QRIS] Kopi Kenangan", false)).toBe("Kopi Kenangan");
    expect(parseQrisNote("[QRIS] Kopi Kenangan")).toEqual({
      isQris: true,
      cleanNote: "Kopi Kenangan",
    });
    expect(parseQrisNote("Belanja dapur")).toEqual({
      isQris: false,
      cleanNote: "Belanja dapur",
    });
  });
});

describe("Debt strategy engine (Avalanche, Snowball, Custom, Rollover)", () => {
  const sampleDebts = [
    {
      id: "cc",
      name: "Kartu Kredit",
      principalAmount: 10_000_000,
      remainingAmount: 10_000_000,
      annualInterestRate: 24,
      interestType: "effective" as const,
      minimumPayment: 500_000,
      customPriority: 2,
    },
    {
      id: "paylater",
      name: "PayLater",
      principalAmount: 3_000_000,
      remainingAmount: 3_000_000,
      annualInterestRate: 12,
      interestType: "effective" as const,
      minimumPayment: 400_000,
      customPriority: 1,
    },
    {
      id: "family",
      name: "Pinjaman Keluarga",
      principalAmount: 4_000_000,
      remainingAmount: 4_000_000,
      annualInterestRate: 0,
      interestType: "zero" as const,
      minimumPayment: 400_000,
      customPriority: 3,
    },
  ];

  it("saves more interest with Avalanche than Snowball and minimum-only", () => {
    const cmp = compareDebtStrategies(sampleDebts, 1_200_000, "2026-12");
    expect(cmp.avalanche.hasNegativeAmortization).toBe(false);
    expect(cmp.snowball.hasNegativeAmortization).toBe(false);
    expect(cmp.avalanche.totalInterestPaid).toBeLessThanOrEqual(cmp.snowball.totalInterestPaid);
    expect(cmp.avalanche.totalInterestPaid).toBeLessThan(cmp.minimumOnly.totalInterestPaid);
    expect(cmp.avalanche.monthsToPayoff).toBeLessThan(cmp.minimumOnly.monthsToPayoff);
    expect(cmp.snowball.payoffOrder[0]?.debtId).toBe("paylater");
    expect(cmp.avalanche.payoffOrder[0]?.debtId).toBe("cc");
    expect(cmp.custom.payoffOrder[0]?.debtId).toBe("paylater");
  });

  it("flags negative amortization cleanly without infinite looping", () => {
    const res = simulateDebtPayoff(
      [
        {
          id: "bad",
          name: "Pinjaman Mahal",
          principalAmount: 10_000_000,
          remainingAmount: 10_000_000,
          annualInterestRate: 36,
          interestType: "effective",
          minimumPayment: 200_000,
          customPriority: 1,
        },
      ],
      "minimum_only",
      0,
      "2026-12"
    );
    expect(res.hasNegativeAmortization).toBe(true);
    expect(res.warningMessage).toBeTruthy();
    expect(res.debtFreeMonth).toBeNull();
  });

  it("handles flat interest and 0% debts deterministically", () => {
    const res = simulateDebtPayoff(
      [
        {
          id: "motor",
          name: "Cicilan Motor",
          principalAmount: 12_000_000,
          remainingAmount: 6_000_000,
          annualInterestRate: 10,
          interestType: "flat",
          minimumPayment: 1_100_000,
          customPriority: 1,
        },
      ],
      "avalanche",
      500_000,
      "2026-12"
    );
    expect(res.monthsToPayoff).toBe(4);
    expect(res.totalInterestPaid).toBe(400_000);
    expect(res.debtFreeMonth).toBe("2027-03");
  });
});

describe("Emergency fund and savings planner", () => {
  it("calculates target months by dependent profile and the progress of a goal", () => {
    const ef = calculateEmergencyFund({
      monthlyEssentialExpense: 4_000_000,
      dependentStatus: "married_with_children",
      currentEmergencyBalance: 12_000_000,
    });
    expect(ef.targetMonths).toBe(12);
    expect(ef.recommendedTarget).toBe(48_000_000);
    expect(ef.coverageMonths).toBe(3);
    expect(ef.progressPercent).toBe(25);

    const goalProgress = calculateSavingsGoalProgress({
      currentAmount: 5_000_000,
      targetAmount: 17_000_000,
      targetDate: "2027-12-01",
      plannedMonthlyContribution: 1_200_000,
      todayISO: "2026-12-07",
    });
    expect(goalProgress.monthsRemainingToTarget).toBe(12);
    expect(goalProgress.requiredMonthlyContribution).toBe(1_000_000);
    expect(goalProgress.isOnTrack).toBe(true);
  });
});

describe("Smart Split 3-phase optimizer", () => {
  const baseGoals = [
    {
      id: "g-ef",
      name: "Dana Darurat",
      goalType: "emergency" as const,
      accountId: "acc-ef",
      bankName: "Bank Jago",
      accountNumber: "1029000111",
      currentAmount: 1_000_000,
      targetAmount: 24_000_000,
      priority: "high" as const,
      allocationMode: "fixed" as const,
      allocationValue: 1_000_000,
    },
    {
      id: "g-house",
      name: "DP Rumah",
      goalType: "general" as const,
      accountId: "acc-house",
      bankName: "BCA",
      accountNumber: "8820111222",
      currentAmount: 5_000_000,
      targetAmount: 100_000_000,
      priority: "high" as const,
      allocationMode: "fixed" as const,
      allocationValue: 1_500_000,
    },
  ];

  it("triggers Phase 1 when emergency fund is below 1 month of essential expense", () => {
    const res = calculateSmartSplit({
      incomeAmount: 12_000_000,
      essentialExpenseAmount: 4_000_000,
      emergencyTargetAmount: 24_000_000,
      currentEmergencyAmount: 1_000_000,
      debts: [],
      goals: baseGoals,
      debtStrategy: "avalanche",
    });
    expect(res.phase).toBe(1);
    expect(res.surplusAmount).toBe(8_000_000);
    expect(res.amounts.emergencyAmount + res.amounts.extraDebtAmount + res.amounts.goalsAmount).toBe(
      res.surplusAmount
    );
    expect(res.ratios.emergencyPercent).toBe(70);
  });

  it("triggers Phase 2 when initial emergency buffer exists and high-interest debt > 12%", () => {
    const res = calculateSmartSplit({
      incomeAmount: 12_000_000,
      essentialExpenseAmount: 4_000_000,
      emergencyTargetAmount: 24_000_000,
      currentEmergencyAmount: 5_000_000,
      debts: [
        {
          id: "cc",
          name: "Kartu Kredit",
          remainingAmount: 10_000_000,
          annualInterestRate: 24,
          minimumPayment: 1_000_000,
          customPriority: 1,
          paymentBankName: "BCA",
          paymentAccountNumber: "0001234567",
        },
      ],
      goals: baseGoals,
      debtStrategy: "avalanche",
    });
    expect(res.phase).toBe(2);
    expect(res.ratios.extraDebtPercent).toBe(65);
    expect(res.surplusAmount).toBe(7_000_000);
    expect(res.checklistItems.some((i) => i.debtId === "cc" && i.amount > 1_000_000)).toBe(true);
  });

  it("triggers Phase 3 when no high-interest debt exists and respects exact manual override", () => {
    const res = calculateSmartSplit({
      incomeAmount: 10_000_000,
      essentialExpenseAmount: 3_000_000,
      emergencyTargetAmount: 18_000_000,
      currentEmergencyAmount: 6_000_000,
      debts: [],
      goals: baseGoals,
      debtStrategy: "avalanche",
      override: { emergencyPercent: 33, extraDebtPercent: 0, goalsPercent: 67 },
    });
    expect(res.phase).toBe(3);
    expect(res.amounts.emergencyAmount + res.amounts.goalsAmount).toBe(7_000_000);
  });

  const debt = (id: string, remainingAmount: number, rate: number, customPriority: number) => ({
    id,
    name: id,
    remainingAmount,
    annualInterestRate: rate,
    minimumPayment: 500_000,
    customPriority,
    paymentBankName: "BCA",
    paymentAccountNumber: "0001234567",
  });
  const split = (changes: Partial<Parameters<typeof calculateSmartSplit>[0]> = {}) =>
    calculateSmartSplit({
      incomeAmount: 12_000_000,
      essentialExpenseAmount: 4_000_000,
      emergencyTargetAmount: 24_000_000,
      currentEmergencyAmount: 5_000_000,
      debts: [debt("card", 10_000_000, 24, 2), debt("family", 8_000_000, 0, 1)],
      goals: baseGoals,
      debtStrategy: "avalanche",
      ...changes,
    });
  const sum = (groups: object) => Object.values(groups).reduce((total, v) => total + v, 0);

  it("accounts for the whole paycheck, minimum payments counted as debt", () => {
    const res = split();
    expect(res.groups.debts).toBe(1_000_000 + res.amounts.extraDebtAmount);
    expect(res.groups.unassigned).toBe(0);
    expect(sum(res.groups)).toBe(12_000_000);
    expect(res.checklistItems.reduce((total, i) => total + i.amount, 0)).toBe(8_000_000);
  });

  it("sends the extra to the first debt of the chosen order, the user's own included", () => {
    const extraFor = (debtStrategy: "avalanche" | "snowball" | "custom") =>
      split({ debtStrategy }).checklistItems.find((i) => i.category === "debt_extra")?.debtId;
    expect(extraFor("avalanche")).toBe("card");
    expect(extraFor("snowball")).toBe("family");
    expect(extraFor("custom")).toBe("family");
  });

  it("names money without a destination instead of dropping it", () => {
    const noGoals = split({ goals: [], debts: [], currentEmergencyAmount: 0 });
    expect(noGoals.checklistItems).toEqual([]);
    expect(noGoals.groups.unassigned).toBe(8_000_000);
    expect(noGoals.missingGoal).toBe("emergency");

    const funded = { emergencyTargetAmount: 24_000_000, currentEmergencyAmount: 24_000_000 };
    const onlyEmergency = split({ ...funded, goals: [baseGoals[0]!], debts: [] });
    expect(onlyEmergency.groups.unassigned).toBe(8_000_000);
    expect(onlyEmergency.missingGoal).toBe("general");

    // What is left once every debt is gone stays visible too.
    const smallDebt = split({ ...funded, goals: [baseGoals[0]!], debts: [debt("card", 900_000, 24, 1)] });
    expect(smallDebt.groups.debts).toBe(900_000);
    expect(smallDebt.groups.unassigned).toBe(7_100_000);
    expect(sum(smallDebt.groups)).toBe(12_000_000);

    const ownShares = split({
      override: { emergencyPercent: 20, extraDebtPercent: 20, goalsPercent: 10 },
    });
    expect(ownShares.groups.unassigned).toBe(3_500_000);
    expect(ownShares.missingGoal).toBeNull();
  });

  it("says by how much a paycheck falls short", () => {
    const res = split({ incomeAmount: 4_200_000 });
    expect(res.surplusAmount).toBe(0);
    expect(res.shortfallAmount).toBe(800_000);
    expect(res.groups.debts).toBe(1_000_000);
    expect(res.groups.unassigned).toBe(0);
  });
});

describe("Financial Health Score & Burn Rate", () => {
  it("scores 100 for healthy metrics and avoids false zero penalty when budgets are unconfigured", () => {
    const healthy = calculateFinancialHealthScore({
      monthlyIncome: 15_000_000,
      monthlyExpense: 9_000_000,
      monthlyDebtPayments: 2_000_000,
      currentEmergencyBalance: 36_000_000,
      emergencyTargetAmount: 36_000_000,
      totalBudgetCategories: 5,
      withinBudgetCategories: 5,
    });
    expect(healthy.totalScore).toBe(100);
    expect(healthy.gradeLabel).toBe("Sangat Sehat");

    const noBudgets = calculateFinancialHealthScore({
      monthlyIncome: 10_000_000,
      monthlyExpense: 7_000_000,
      monthlyDebtPayments: 0,
      currentEmergencyBalance: 24_000_000,
      emergencyTargetAmount: 24_000_000,
      totalBudgetCategories: 0,
      withinBudgetCategories: 0,
    });
    expect(noBudgets.totalScore).toBe(100);
    expect(noBudgets.pillars.find((p) => p.key === "budget_adherence")?.status).toBe(
      "not_configured"
    );

    expect(healthy.savingsRatePercent).toBe(40);
    expect(healthy.dtiPercent).toBe(13);
    expect(healthy.pillars.map((p) => [p.label, p.metricText])).toEqual([
      ["Savings rate", "40% of income"],
      ["Debt payments", "13% of income"],
      ["Emergency fund", "100% of target"],
      ["Budgets", "5 of 5 within limit"],
    ]);
    expect(noBudgets.pillars.map((p) => p.metricText)).toEqual([
      "30% of income",
      "None",
      "100% of target",
      "Not set yet",
    ]);

    const burn = calculateBurnRate({ monthlyExpenses: [4_000_000, 5_000_000, 0], liquidAssets: 27_000_000 });
    expect(burn.averageMonthlyExpense).toBe(4_500_000);
    expect(burn.runwayMonths).toBe(6);
  });

  it("names the one thing to fix first", () => {
    const weakest = (changes: Partial<Parameters<typeof calculateFinancialHealthScore>[0]>) =>
      describeWeakestPillar(
        calculateFinancialHealthScore({
          monthlyIncome: 10_000_000,
          monthlyExpense: 5_000_000,
          monthlyDebtPayments: 0,
          currentEmergencyBalance: 10_000_000,
          emergencyTargetAmount: 10_000_000,
          totalBudgetCategories: 4,
          withinBudgetCategories: 4,
          ...changes,
        }).pillars
      );
    expect(weakest({})).toBe("Everything looks good");
    expect(weakest({ currentEmergencyBalance: 2_500_000 })).toBe("Emergency fund is low");
    expect(weakest({ monthlyDebtPayments: 6_000_000 })).toBe("Debt payments are high");
    expect(weakest({ withinBudgetCategories: 1 })).toBe("Some budgets are over their limit");
    expect(weakest({ monthlyExpense: 11_000_000 })).toBe("Savings rate is low");
    expect(weakest({ monthlyIncome: 0, monthlyExpense: 0 })).toBe("No recent income");
    expect(weakest({ monthlyIncome: 0, monthlyExpense: 0, monthlyDebtPayments: 500_000 })).toBe(
      "No recent income"
    );
    // A real problem comes before something that is only not set up.
    expect(weakest({ emergencyTargetAmount: 0 })).toBe("No emergency fund target yet");
    expect(weakest({ emergencyTargetAmount: 0, withinBudgetCategories: 3 })).toBe(
      "Some budgets are over their limit"
    );
  });
});
