import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestD1 } from "../helpers/mock-d1";
import { createAccount, transferBetweenAccounts } from "@/src/modules/accounts/repository";
import { getAnalyticsOverview } from "@/src/modules/analytics/service";
import { getMonthSpending } from "@/src/modules/analytics/spending";
import { registerUser } from "@/src/modules/auth/service";
import { createDebt } from "@/src/modules/debts/repository";
import { createTransaction, listCategories } from "@/src/modules/transactions/repository";

async function setUp(email: string, d1 = createTestD1()) {
  const { user } = await registerUser(d1, {
    email,
    password: "PasswordBudi123",
    displayName: "Budi Santoso",
  });
  const open = (name: string) =>
    createAccount(d1, user.id, {
      name,
      bankName: name,
      accountNumber: "8820123456",
      accountHolder: "Budi Santoso",
      role: "operational",
      initialBalance: 50_000_000,
      color: "#065F46",
    });
  const account = await open("BCA");
  const categories = await listCategories(d1, user.id);
  const add = (
    type: "income" | "expense",
    date: string,
    amount: number,
    category: string | null = null,
    adminFee = 0
  ) =>
    createTransaction(d1, user.id, {
      type,
      amount,
      adminFee,
      interestAmount: 0,
      date,
      accountId: account.id,
      categoryId: category ? categories.find((c) => c.name === category)!.id : null,
      note: "",
      tags: [],
    });
  return { d1, user, account, open, categories, add };
}

describe("Spending of a month", () => {
  it("adds up to the month's expenses, per category and per day", async () => {
    const { d1, user, account, open, categories, add } = await setUp("spending@finrest.test");
    const food = categories.find((c) => c.name === "Food & Beverage")!;
    const child = categories.find((c) => c.parentId === food.id)!;

    await add("expense", "2026-12-03", 100_000, "Food & Beverage", 1_000);
    await add("expense", "2026-12-31", 40_000, child.name);
    await add("expense", "2026-12-31", 25_000);
    await add("income", "2026-12-01", 9_000_000);
    await add("expense", "2026-11-30", 70_000, "Food & Beverage");
    await add("expense", "2026-10-31", 5_000_000);
    const other = await open("Mandiri");
    await transferBetweenAccounts(d1, user.id, {
      fromAccountId: account.id,
      toAccountId: other.id,
      amount: 500_000,
      adminFee: 2_500,
      date: "2026-12-04",
      note: "",
    });

    const spending = await getMonthSpending(d1, user.id, "2026-12");
    expect(spending.categories).toEqual([
      { categoryId: food.id, name: "Food & Beverage", amount: 141_000 },
      { categoryId: null, name: "No category", amount: 25_000 },
      { categoryId: null, name: "Transfer Fees", amount: 2_500 },
    ]);
    expect(spending.days).toHaveLength(31);
    expect([spending.days[2], spending.days[3], spending.days[30]]).toEqual([101_000, 2_500, 65_000]);
    expect(spending.previousDays).toHaveLength(30);
    expect(spending.previousDays[29]).toBe(70_000);
    expect(spending.previousDays.reduce((sum, day) => sum + day, 0)).toBe(70_000);

    const { kpi } = await getAnalyticsOverview(d1, user.id, { month: "2026-12" });
    const sum = (amounts: number[]) => amounts.reduce((a, b) => a + b, 0);
    expect(sum(spending.days)).toBe(kpi.monthlyExpense);
    expect(sum(spending.categories.map((c) => c.amount))).toBe(kpi.monthlyExpense);
  });

  it("is empty without entries and never shows another user's", async () => {
    const mine = await setUp("mine@finrest.test");
    const other = await setUp("theirs@finrest.test", mine.d1);
    await other.add("expense", "2026-12-03", 100_000, "Food & Beverage");

    const spending = await getMonthSpending(mine.d1, mine.user.id, "2026-12");
    expect(spending.categories).toEqual([]);
    expect(spending.days.every((day) => day === 0)).toBe(true);
  });
});

describe("The months behind the score", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-01T03:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const pillar = (
    { healthScore }: Awaited<ReturnType<typeof getAnalyticsOverview>>,
    key: string
  ) => healthScore.pillars.find((p) => p.key === key)!;

  it("does not fall on the first day of a month, before the salary is in", async () => {
    const { d1, user, add } = await setUp("january@finrest.test");
    await add("income", "2026-12-01", 10_000_000);
    await add("expense", "2026-12-05", 6_000_000);
    await createDebt(d1, user.id, {
      name: "Motor",
      creditor: "Adira",
      debtType: "other",
      principalAmount: 12_000_000,
      annualInterestRate: 0,
      interestType: "zero",
      minimumPayment: 1_000_000,
      dueDay: 5,
      paymentBankName: "",
      paymentAccountNumber: "",
      customPriority: 99,
    });

    const january = await getAnalyticsOverview(d1, user.id, { month: "2027-01" });
    const december = await getAnalyticsOverview(d1, user.id, { month: "2026-12" });
    expect(january.kpi.monthlyIncome).toBe(0);
    expect(january.scoreMonths).toEqual(["2026-12"]);
    expect(january.healthScore.savingsRatePercent).toBe(40);
    expect(january.healthScore.dtiPercent).toBe(10);
    expect(pillar(january, "savings_rate").metricText).toBe("40% of income");
    expect(january.healthScore.totalScore).toBe(december.healthScore.totalScore);
    expect(january.burnRate.averageMonthlyExpense).toBe(6_000_000);
  });

  it("looks back on the last three full months, from the first with income on", async () => {
    const { d1, user, add } = await setUp("three@finrest.test");
    await add("income", "2026-09-01", 90_000_000);
    await add("income", "2026-10-01", 10_000_000);
    await add("expense", "2026-10-09", 10_000_000);
    await add("expense", "2026-11-09", 2_000_000);
    await add("income", "2026-12-01", 10_000_000);
    await add("expense", "2026-12-09", 6_000_000);
    await add("expense", "2027-01-01", 9_000_000);

    const january = await getAnalyticsOverview(d1, user.id, { month: "2027-01" });
    expect(january.scoreMonths).toEqual(["2026-10", "2026-11", "2026-12"]);
    // 20 in, 18 out. November had no income, but it did cost money.
    expect(january.healthScore.savingsRatePercent).toBe(10);
    // The month itself keeps its own figures, as in the PDF report.
    expect(january.kpi.monthlyExpense).toBe(9_000_000);

    const october = await getAnalyticsOverview(d1, user.id, { month: "2026-10" });
    expect(october.scoreMonths).toEqual(["2026-09", "2026-10"]);
    expect(october.healthScore.savingsRatePercent).toBe(90);
  });

  it("uses the running month while there is nothing before it", async () => {
    const { d1, user, add } = await setUp("new@finrest.test");
    const empty = await getAnalyticsOverview(d1, user.id, { month: "2027-01" });
    expect(empty.scoreMonths).toEqual([]);
    expect(pillar(empty, "savings_rate").metricText).toBe("No recent income");

    await add("income", "2027-01-01", 10_000_000);
    await add("expense", "2027-01-01", 2_500_000);
    const started = await getAnalyticsOverview(d1, user.id, { month: "2027-01" });
    expect(started.scoreMonths).toEqual(["2027-01"]);
    expect(started.healthScore.savingsRatePercent).toBe(75);
    expect(started.burnRate.averageMonthlyExpense).toBe(2_500_000);
  });

  it("is the same on Home (6 months) and in Analytics (12 months)", async () => {
    const { d1, user, add } = await setUp("range@finrest.test");
    await add("income", "2026-03-01", 10_000_000);
    await add("income", "2026-11-01", 10_000_000);
    await add("expense", "2026-12-09", 4_000_000);
    const [six, twelve] = await Promise.all(
      ([6, 12] as const).map((monthsRange) =>
        getAnalyticsOverview(d1, user.id, { month: "2027-01", monthsRange })
      )
    );
    expect(six.trends).toHaveLength(6);
    expect(twelve.trends).toHaveLength(12);
    expect(twelve.healthScore).toEqual(six.healthScore);
    expect(twelve.scoreMonths).toEqual(["2026-11", "2026-12"]);
  });
});
