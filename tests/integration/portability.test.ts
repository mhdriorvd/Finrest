import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestD1 } from "../helpers/mock-d1";
import {
  createAccount,
  getAccountById,
  listAccounts,
  transferBetweenAccounts,
} from "@/src/modules/accounts/repository";
import { getMonthlyReport } from "@/src/modules/analytics/report";
import { getAnalyticsOverview } from "@/src/modules/analytics/service";
import { registerUser } from "@/src/modules/auth/service";
import { upsertBudget } from "@/src/modules/budgets/repository";
import { createDebt, listDebts, recordDebtPayment } from "@/src/modules/debts/repository";
import {
  createPaydayChecklist,
  listPaydayChecklists,
  markPaydayTransferSent,
  undoPaydayTransferSent,
} from "@/src/modules/planner/service";
import { backupPayloadSchema } from "@/src/modules/portability/backup-schema";
import {
  exportUserBackupJson,
  resetUserData,
  restoreUserBackupJson,
} from "@/src/modules/portability/service";
import { listTransactionsForExport } from "@/src/modules/portability/transactions";
import { contributeToSavingsGoal, createSavingsGoal } from "@/src/modules/savings/repository";
import { saveTransactionsBatch } from "@/src/modules/transactions/batch";
import { createTransaction, listCategories } from "@/src/modules/transactions/repository";

async function setUp(email: string, d1 = createTestD1()) {
  const { user } = await registerUser(d1, {
    email,
    password: "PasswordBudi123",
    displayName: "Budi Santoso",
  });
  const open = (name: string, initialBalance: number) =>
    createAccount(d1, user.id, {
      name,
      bankName: name,
      accountNumber: "8820123456",
      accountHolder: "Budi Santoso",
      role: "operational",
      initialBalance,
      color: "#065F46",
    });
  const owe = (name: string, remainingAmount: number, accountId: string) =>
    createDebt(d1, user.id, {
      name,
      creditor: "Bank A",
      debtType: "credit_card",
      principalAmount: 6_000_000,
      remainingAmount,
      annualInterestRate: 24,
      interestType: "effective",
      minimumPayment: 1_000_000,
      dueDay: 10,
      defaultSourceAccountId: accountId,
      paymentBankName: "",
      paymentAccountNumber: "",
      customPriority: 1,
    });
  const salary = await open("BCA", 10_000_000);
  const categories = await listCategories(d1, user.id);
  const categoryId = (name: string) => categories.find((c) => c.name === name)!.id;
  const add = (type: "income" | "expense", date: string, amount: number, category?: string) =>
    createTransaction(d1, user.id, {
      type,
      amount,
      adminFee: 0,
      interestAmount: 0,
      date,
      accountId: salary.id,
      categoryId: category ? categoryId(category) : null,
      note: "",
      tags: [],
    });
  return { d1, user, salary, open, owe, add, categoryId };
}

describe("Backup and restore", () => {
  it("brings the payday checklists back, with what was already sent", async () => {
    const { d1, user, salary, owe } = await setUp("backup@finrest.test");
    await owe("Card", 5_000_000, salary.id);
    await createPaydayChecklist(d1, user.id, {
      month: "2026-12",
      sourceAccountId: salary.id,
      incomeAmount: 4_000_000,
      essentialExpenseAmount: 3_000_000,
      debtStrategy: "avalanche",
    });
    const [{ items }] = await listPaydayChecklists(d1, user.id);
    await markPaydayTransferSent(d1, user.id, items[0]!.id, "2026-12-25");

    const file = backupPayloadSchema.parse(
      JSON.parse(JSON.stringify(await exportUserBackupJson(d1, user.id)))
    );
    await restoreUserBackupJson(d1, user.id, file);

    const [list, ...others] = await listPaydayChecklists(d1, user.id);
    expect(others).toEqual([]);
    expect(list).toMatchObject({ month: "2026-12", incomeAmount: 4_000_000 });
    expect(list!.items.map((i) => [i.title, i.amount, i.sent])).toEqual([
      [items[0]!.title, items[0]!.amount, true],
    ]);

    // The item still knows its transaction and debt, so it can be taken back.
    await undoPaydayTransferSent(d1, user.id, list!.items[0]!.id);
    expect((await listDebts(d1, user.id))[0]!.remainingAmount).toBe(5_000_000);
    expect((await listAccounts(d1, user.id, false))[0]!.currentBalance).toBe(10_000_000);
  });

  it("still takes a file from before the checklists were in it, but not a damaged one", async () => {
    const { d1, user, add } = await setUp("old@finrest.test");
    await add("income", "2026-12-01", 9_000_000);
    const { payday_checklists, payday_checklist_items, ...old } = await exportUserBackupJson(
      d1,
      user.id
    );
    expect([payday_checklists, payday_checklist_items]).toEqual([[], []]);

    const parsed = backupPayloadSchema.parse(old);
    expect(await restoreUserBackupJson(d1, user.id, parsed)).toEqual({
      restoredAccounts: 1,
      restoredTransactions: 1,
    });

    const { debts: _debts, ...damaged } = old;
    expect(backupPayloadSchema.safeParse(damaged).success).toBe(false);
    expect(backupPayloadSchema.safeParse(null).success).toBe(false);
  });
});

describe("Reset all data", () => {
  it("empties every money record, gives the starter categories back and keeps the profile", async () => {
    const d1 = createTestD1();
    const { user, salary, open, owe, add, categoryId } = await setUp("reset@finrest.test", d1);
    const other = await setUp("other@finrest.test", d1);
    const starter = (await listCategories(d1, user.id)).map((c) => c.name).sort();
    const jar = await open("Bank Jago", 0);
    await createSavingsGoal(d1, user.id, {
      name: "Emergency Fund",
      goalType: "emergency",
      accountId: jar.id,
      targetAmount: 20_000_000,
      targetDate: null,
      allocationMode: "fixed",
      allocationValue: 0,
      priority: "high",
    });
    await owe("Card", 5_000_000, salary.id);
    await upsertBudget(d1, user.id, {
      categoryId: categoryId("Food & Beverage"),
      month: "2026-12",
      limitAmount: 1_500_000,
    });
    await add("expense", "2026-12-02", 50_000, "Food & Beverage");
    await createPaydayChecklist(d1, user.id, {
      month: "2026-12",
      sourceAccountId: salary.id,
      incomeAmount: 4_000_000,
      essentialExpenseAmount: 3_000_000,
      debtStrategy: "avalanche",
    });
    const before = backupPayloadSchema.parse(
      JSON.parse(JSON.stringify(await exportUserBackupJson(d1, user.id)))
    );

    await resetUserData(d1, user.id);

    const after = await exportUserBackupJson(d1, user.id);
    expect({
      accounts: after.accounts.length,
      transactions: after.transactions.length,
      debts: after.debts.length,
      goals: after.savings_goals.length,
      budgets: after.budgets.length,
      bills: after.recurring_rules.length,
      checklists: after.payday_checklists.length,
      items: after.payday_checklist_items.length,
    }).toEqual({
      accounts: 0,
      transactions: 0,
      debts: 0,
      goals: 0,
      budgets: 0,
      bills: 0,
      checklists: 0,
      items: 0,
    });
    expect(after.categories.map((c) => c.name).sort()).toEqual(starter);
    expect(after.profile).toEqual(before.profile);

    // Nobody else loses anything.
    expect(await listAccounts(d1, other.user.id, false)).toHaveLength(1);
    expect(await listCategories(d1, other.user.id)).toHaveLength(starter.length);

    // Undo is a restore of the backup taken just before.
    await restoreUserBackupJson(d1, user.id, before);
    const back = await exportUserBackupJson(d1, user.id);
    expect([
      back.accounts.length,
      back.transactions.length,
      back.debts.length,
      back.savings_goals.length,
      back.budgets.length,
      back.payday_checklists.length,
    ]).toEqual([
      before.accounts.length,
      before.transactions.length,
      before.debts.length,
      before.savings_goals.length,
      before.budgets.length,
      before.payday_checklists.length,
    ]);
  });
});

describe("Transactions for Excel and CSV", () => {
  it("has every row of a month or a year, however many there are", async () => {
    const { d1, user, salary, add } = await setUp("many@finrest.test");
    const rows = (count: number, month: string) =>
      Array.from({ length: count }, (_, i) => ({
        id: crypto.randomUUID(),
        date: `${month}-${String((i % 28) + 1).padStart(2, "0")}`,
        type: "expense" as const,
        amount: 1_000 + i,
        accountId: salary.id,
        categoryId: null,
        note: `Row ${i}`,
      }));
    await saveTransactionsBatch(d1, user.id, rows(400, "2026-10"));
    await saveTransactionsBatch(d1, user.id, rows(250, "2026-10"));
    await saveTransactionsBatch(d1, user.id, rows(30, "2026-11"));
    await add("income", "2026-12-31", 9_000_000, "Salary");
    await add("income", "2026-01-01", 7_000_000, "Salary");
    await add("income", "2025-12-31", 5_000_000, "Salary");

    const october = await listTransactionsForExport(d1, user.id, "2026-10");
    expect(october).toHaveLength(650);
    expect(october[0]!.date).toBe("2026-10-28");
    const year = await listTransactionsForExport(d1, user.id, "2026");
    expect(year).toHaveLength(682);
    expect([year[0]!.date, year[681]!.date]).toEqual(["2026-12-31", "2026-01-01"]);
    expect(await listTransactionsForExport(d1, user.id, "2024")).toEqual([]);
  });

  it("names where the money went, and never shows another user's", async () => {
    const { d1, user, salary, open, owe } = await setUp("to@finrest.test");
    const other = await setUp("stranger@finrest.test", d1);
    await other.add("income", "2026-12-01", 9_000_000);
    const cash = await open("Cash", 0);
    await transferBetweenAccounts(d1, user.id, {
      fromAccountId: salary.id,
      toAccountId: cash.id,
      amount: 500_000,
      adminFee: 2_500,
      date: "2026-12-04",
      note: "Pocket money",
    });
    const debt = await owe("Card", 5_000_000, salary.id);
    await recordDebtPayment(d1, user.id, debt.id, {
      sourceAccountId: salary.id,
      amount: 1_000_000,
      interestAmount: 0,
      adminFee: 0,
      date: "2026-12-05",
      note: "",
    });

    const rows = await listTransactionsForExport(d1, user.id, "2026-12");
    expect(rows.map((r) => [r.type, r.account, r.to, r.amount, r.fee])).toEqual([
      ["debt_payment", "BCA", "Card", 1_000_000, 0],
      ["transfer", "BCA", "Cash", 500_000, 2_500],
    ]);
    expect(rows[1]!.note).toBe("Pocket money");
  });
});

describe("The report of a month", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows what there was at the end of the month, not what there is today", async () => {
    vi.setSystemTime(new Date("2026-10-05T03:00:00Z"));
    const { d1, user, salary, open, owe, add, categoryId } = await setUp("report@finrest.test");
    const jar = await open("Bank Jago", 0);
    const goal = await createSavingsGoal(d1, user.id, {
      name: "Emergency Fund",
      goalType: "emergency",
      accountId: jar.id,
      targetAmount: 20_000_000,
      targetDate: null,
      allocationMode: "fixed",
      allocationValue: 0,
      priority: "high",
    });
    const card = await owe("Card", 5_000_000, salary.id);
    await upsertBudget(d1, user.id, {
      categoryId: categoryId("Food & Beverage"),
      month: "2026-10",
      limitAmount: 1_500_000,
    });
    await add("income", "2026-10-25", 8_000_000, "Salary");
    await add("expense", "2026-10-31", 1_000_000, "Food & Beverage");
    const save = (date: string, amount: number) =>
      contributeToSavingsGoal(d1, user.id, goal.id, {
        sourceAccountId: salary.id,
        amount,
        adminFee: 2_500,
        date,
        note: "",
      });
    await save("2026-10-26", 2_000_000);

    // Everything below is after October.
    vi.setSystemTime(new Date("2026-12-17T03:00:00Z"));
    await save("2026-11-26", 3_000_000);
    await add("income", "2026-11-25", 8_000_000, "Salary");
    const pay = (amount: number, interestAmount: number) =>
      recordDebtPayment(d1, user.id, card.id, {
        sourceAccountId: salary.id,
        amount,
        interestAmount,
        adminFee: 0,
        date: "2026-12-10",
        note: "",
      });
    await pay(1_100_000, 100_000);
    await pay(4_000_000, 0);
    const late = await open("New Bank", 7_000_000);
    await owe("Phone", 3_000_000, late.id);

    const october = await getMonthlyReport(d1, user.id, "2026-10");
    expect(october).toMatchObject({
      entries: 3,
      income: 8_000_000,
      expense: 1_002_500,
      accountsTotal: 10_000_000 + 8_000_000 - 1_000_000 - 2_500,
      debtsTotal: 5_000_000,
      averageMonthlyExpense: 1_002_500,
      budgets: [{ name: "Food & Beverage", limit: 1_500_000, spent: 1_000_000 }],
      savingsGoals: [
        {
          name: "Emergency Fund",
          account: "Bank Jago •••• 3456",
          target: 20_000_000,
          saved: 2_000_000,
        },
      ],
    });
    expect(october.debts.map((d) => [d.name, d.remaining])).toEqual([["Card", 5_000_000]]);
    expect(october.spending.map((s) => [s.name, s.amount])).toEqual([
      ["Food & Beverage", 1_000_000],
      ["Transfer Fees", 2_500],
    ]);

    // Of the running month it says the same as the rest of the app.
    const december = await getMonthlyReport(d1, user.id, "2026-12");
    const { kpi, healthScore } = await getAnalyticsOverview(d1, user.id, { month: "2026-12" });
    expect(december.accountsTotal).toBe(kpi.totalAssets);
    expect(december.debtsTotal).toBe(kpi.totalDebt);
    expect(december.debts.map((d) => d.name)).toEqual(["Phone"]);
    expect(december.healthScore).toBe(healthScore.totalScore);
    expect(december.expense).toBe(kpi.monthlyExpense);
    expect(december.savingsGoals[0]!.saved).toBe(
      (await getAccountById(d1, user.id, jar.id))!.currentBalance
    );
  });

  it("counts what was set up when Finrest was new for the months before it too", async () => {
    vi.setSystemTime(new Date("2026-12-02T03:00:00Z"));
    const { d1, user, salary, owe, add } = await setUp("start@finrest.test");
    await owe("Card", 5_000_000, salary.id);
    // From an imported bank statement.
    await add("expense", "2026-11-12", 400_000, "Food & Beverage");

    const november = await getMonthlyReport(d1, user.id, "2026-11");
    expect(november.accountsTotal).toBe(9_600_000);
    expect(november.debtsTotal).toBe(5_000_000);
    expect((await getMonthlyReport(d1, user.id, "2026-10")).entries).toBe(0);
  });
});
