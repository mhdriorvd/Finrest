import { describe, expect, it } from "vitest";
import { createTestD1 } from "../helpers/mock-d1";
import { registerUser } from "@/src/modules/auth/service";
import {
  createAccount,
  getAccountById,
  listAccounts,
  transferBetweenAccounts,
} from "@/src/modules/accounts/repository";
import {
  createCategory,
  createTransaction,
  deleteTransaction,
  listCategories,
  listTopCategoryIds,
  listTransactions,
  updateCategory,
  updateTransaction,
} from "@/src/modules/transactions/repository";
import {
  copyBudgetsFromPreviousMonth,
  listBudgetsForMonth,
  upsertBudget,
} from "@/src/modules/budgets/repository";
import { createDebt, getDebtById, recordDebtPayment } from "@/src/modules/debts/repository";
import {
  contributeToSavingsGoal,
  createSavingsGoal,
  deleteSavingsGoal,
  getEmergencyFundSummary,
  listSavingsGoals,
  updateSavingsGoal,
} from "@/src/modules/savings/repository";
import {
  createRecurringRule,
  executeRecurringRule,
  listDueReminders,
} from "@/src/modules/recurring/service";
import {
  createPaydayChecklist,
  deletePaydayChecklist,
  getPaydaySetup,
  listPaydayChecklists,
  markPaydayTransferSent,
  undoPaydayTransferSent,
} from "@/src/modules/planner/service";
import { getAnalyticsOverview } from "@/src/modules/analytics/service";
import {
  exportUserBackupJson,
  importTransactionsBatch,
  restoreUserBackupJson,
} from "@/src/modules/portability/service";

describe("Analytics categories", () => {
  it("add up to the month's expenses, transfer fees included", async () => {
    const d1 = createTestD1();
    const { user } = await registerUser(d1, {
      email: "fees@finrest.test",
      password: "PasswordBudi123",
      displayName: "Budi Santoso",
    });
    const openAccount = (name: string) =>
      createAccount(d1, user.id, {
        name,
        bankName: name,
        accountNumber: "8820123456",
        accountHolder: "Budi Santoso",
        role: "operational",
        initialBalance: 5_000_000,
        color: "#065F46",
      });
    const from = await openAccount("BCA");
    const to = await openAccount("Mandiri");
    const food = (await listCategories(d1, user.id)).find((c) => c.name === "Food & Beverage")!;

    await createTransaction(d1, user.id, {
      type: "expense",
      amount: 100_000,
      adminFee: 1_000,
      interestAmount: 0,
      date: "2026-12-03",
      accountId: from.id,
      categoryId: food.id,
      note: "",
      tags: [],
    });
    await transferBetweenAccounts(d1, user.id, {
      fromAccountId: from.id,
      toAccountId: to.id,
      amount: 500_000,
      adminFee: 2_500,
      date: "2026-12-04",
      note: "",
    });

    const { kpi, categoryBreakdown } = await getAnalyticsOverview(d1, user.id, {
      month: "2026-12",
      monthsRange: 6,
    });
    expect(kpi.monthlyExpense).toBe(103_500);
    expect(categoryBreakdown.map((c) => [c.categoryName, c.amount])).toEqual([
      ["Food & Beverage", 101_000],
      ["Transfer Fees", 2_500],
    ]);
  });
});

describe("Category suggestions and the category filter", () => {
  it("ranks the most used categories per type and counts subcategories in their parent's list", async () => {
    const d1 = createTestD1();
    const register = (email: string) =>
      registerUser(d1, { email, password: "PasswordBudi123", displayName: "Budi Santoso" });
    const { user } = await register("top@finrest.test");
    const { user: other } = await register("other@finrest.test");

    const openAccount = (userId: string) =>
      createAccount(d1, userId, {
        name: "BCA",
        bankName: "BCA",
        accountNumber: "8820123456",
        accountHolder: "Budi Santoso",
        role: "operational",
        initialBalance: 5_000_000,
        color: "#065F46",
      });
    const account = await openAccount(user.id);
    const add = async (
      userId: string,
      accountId: string,
      type: "income" | "expense",
      categoryId: string,
      times: number,
      date = "2026-12-01"
    ) => {
      for (let i = 0; i < times; i++) {
        await createTransaction(d1, userId, {
          type,
          amount: 10_000,
          adminFee: 0,
          interestAmount: 0,
          date,
          accountId,
          categoryId,
          note: "",
          tags: [],
        });
      }
    };

    expect(await listTopCategoryIds(d1, user.id)).toEqual([]);

    const categories = await listCategories(d1, user.id);
    const food = categories.find((c) => c.name === "Food & Beverage" && !c.parentId)!;
    const coffee = categories.find((c) => c.name === "Coffee Shop" && c.parentId === food.id)!;
    const [rent, bills] = categories.filter(
      (c) => c.type === "expense" && !c.parentId && c.id !== food.id
    );
    const [salary, bonus] = categories.filter((c) => c.type === "income");

    await add(user.id, account.id, "expense", coffee.id, 3);
    await add(user.id, account.id, "expense", food.id, 2);
    await add(user.id, account.id, "expense", rent.id, 1, "2026-11-01");
    await add(user.id, account.id, "expense", bills.id, 1, "2026-12-02");
    await add(user.id, account.id, "income", salary.id, 1, "2026-10-01");

    // Equally often used: the one used last comes first.
    expect(await listTopCategoryIds(d1, user.id)).toEqual([
      coffee.id,
      food.id,
      bills.id,
      rent.id,
      salary.id,
    ]);

    // The limit is per type, so frequent expenses never push every income out.
    expect(await listTopCategoryIds(d1, user.id, 1)).toEqual([coffee.id, salary.id]);
    await add(user.id, account.id, "income", bonus.id, 2);
    expect(await listTopCategoryIds(d1, user.id, 1)).toEqual([coffee.id, bonus.id]);

    // Another user's habits stay theirs.
    expect(await listTopCategoryIds(d1, other.id)).toEqual([]);

    const inFood = await listTransactions(d1, user.id, { categoryId: food.id });
    expect(inFood.transactions).toHaveLength(5);
    expect(inFood.summary.totalExpense).toBe(50_000);
    const inCoffee = await listTransactions(d1, user.id, { categoryId: coffee.id });
    expect(inCoffee.transactions).toHaveLength(3);
    const cutOff = await listTransactions(d1, user.id, { categoryId: food.id, limit: 1 });
    expect(cutOff.matchCount).toBe(5);
    expect(cutOff.summary.totalExpense).toBe(50_000);

    // A transfer without a note or category is still found by what its row is called.
    const savings = await openAccount(user.id);
    await createTransaction(d1, user.id, {
      type: "transfer",
      amount: 25_000,
      adminFee: 0,
      interestAmount: 0,
      date: "2026-12-03",
      accountId: account.id,
      destinationAccountId: savings.id,
      categoryId: null,
      note: "",
      tags: [],
    });
    const search = async (text: string) =>
      (await listTransactions(d1, user.id, { search: text })).transactions.map((t) => t.type);
    expect(await search("Transfer")).toEqual(["transfer"]);
    expect(await search("debt")).toEqual([]);
    expect(await search("coffee")).toHaveLength(3);
  });
});

describe("Savings goals", () => {
  async function setUp() {
    const d1 = createTestD1();
    const { user } = await registerUser(d1, {
      email: "tabungan@finrest.test",
      password: "PasswordTabungan123",
      displayName: "Tabungan",
    });
    const salary = await createAccount(d1, user.id, {
      name: "BCA Gaji",
      bankName: "BCA",
      accountNumber: "8820123456",
      accountHolder: "",
      role: "operational",
      initialBalance: 5_000_000,
      color: "#065F46",
    });
    const goal = await createSavingsGoal(d1, user.id, {
      name: "Liburan",
      goalType: "general",
      newAccount: {
        name: "Liburan",
        bankName: "SeaBank",
        accountNumber: "901234567",
        accountHolder: "",
        initialBalance: 1_000_000,
        color: "#023E8A",
      },
      targetAmount: 10_000_000,
      allocationMode: "fixed",
      allocationValue: 0,
      priority: "medium",
    });
    const balances = async () =>
      Object.fromEntries(
        (await listAccounts(d1, user.id)).map((a) => [a.name, a.currentBalance])
      );
    return { d1, user, salary, goal, balances };
  }

  it("keeps the account, its money and past deposits when a goal is deleted", async () => {
    const { d1, user, salary, goal, balances } = await setUp();
    const { transactionId } = await contributeToSavingsGoal(d1, user.id, goal.id, {
      sourceAccountId: salary.id,
      amount: 500_000,
      adminFee: 0,
      date: "2026-12-17",
      note: "",
    });

    await deleteSavingsGoal(d1, user.id, goal.id);
    expect(await listSavingsGoals(d1, user.id)).toEqual([]);
    expect(await balances()).toEqual({ "BCA Gaji": 4_500_000, Liburan: 1_500_000 });
    const account = (await listAccounts(d1, user.id)).find((a) => a.id === goal.accountId)!;
    expect(account.linkedSavingsGoalId).toBeNull();

    // The deposit can still be taken back, and the account can hold a new goal.
    await deleteTransaction(d1, user.id, transactionId);
    expect(await balances()).toEqual({ "BCA Gaji": 5_000_000, Liburan: 1_000_000 });
    await createSavingsGoal(d1, user.id, {
      name: "Motor",
      goalType: "general",
      accountId: goal.accountId,
      targetAmount: 3_000_000,
      allocationMode: "fixed",
      allocationValue: 0,
      priority: "medium",
    });
    await expect(deleteSavingsGoal(d1, user.id, goal.id)).rejects.toMatchObject({ status: 404 });
  });

  it("does not delete the goal of someone else", async () => {
    const { d1, user, goal } = await setUp();
    const { user: other } = await registerUser(d1, {
      email: "orang-lain@finrest.test",
      password: "PasswordOrangLain123",
      displayName: "Orang Lain",
    });
    await expect(deleteSavingsGoal(d1, other.id, goal.id)).rejects.toMatchObject({ status: 404 });
    expect(await listSavingsGoals(d1, user.id)).toHaveLength(1);
  });

  it("can make a goal the emergency fund", async () => {
    const { d1, user, goal } = await setUp();
    expect((await getEmergencyFundSummary(d1, user.id)).emergencyGoal).toBeNull();
    const updated = await updateSavingsGoal(d1, user.id, goal.id, { goalType: "emergency" });
    expect(updated).toMatchObject({ goalType: "emergency", targetAmount: 10_000_000 });
    const summary = await getEmergencyFundSummary(d1, user.id);
    expect(summary.emergencyGoal?.id).toBe(goal.id);
    expect(summary.calculation.currentEmergencyBalance).toBe(1_000_000);
  });
});

describe("Categories", () => {
  it("makes subcategories follow their parent's essential mark and group", async () => {
    const d1 = createTestD1();
    const { user } = await registerUser(d1, {
      email: "kategori@finrest.test",
      password: "PasswordKategori123",
      displayName: "Kategori",
    });
    const before = await listCategories(d1, user.id);
    const parent = before.find((c) => c.name === "Entertainment" && !c.parentId)!;
    const other = before.find((c) => c.name === "Food & Beverage" && !c.parentId)!;
    const childrenOf = async (id: string) =>
      (await listCategories(d1, user.id)).filter((c) => c.parentId === id);
    const children = await childrenOf(parent.id);
    expect(children.length).toBeGreaterThan(0);

    await updateCategory(d1, user.id, parent.id, { isEssential: !parent.isEssential });
    expect((await childrenOf(parent.id)).map((c) => c.isEssential)).toEqual(
      children.map(() => !parent.isEssential)
    );

    // A new name alone leaves the subcategories as they are.
    await updateCategory(d1, user.id, children[0].id, { isEssential: parent.isEssential });
    await updateCategory(d1, user.id, parent.id, { name: "Fun" });
    const afterRename = (await childrenOf(parent.id)).find((c) => c.id === children[0].id)!;
    expect(afterRename.isEssential).toBe(parent.isEssential);

    const moved = await updateCategory(d1, user.id, children[0].id, { parentId: other.id });
    expect(moved.groupName).toBe(other.groupName);
    expect(moved.isEssential).toBe(other.isEssential);
  });
});

describe("Financial ledger integrity, strict 1-to-1 savings, Payday Checklist, and portability", () => {
  it("keeps balances 100% consistent across transfer, edit, delete, debt payoff, 1-to-1 savings, and Payday execution", async () => {
    const d1 = createTestD1();
    const { user } = await registerUser(d1, {
      email: "budi@finrest.test",
      password: "PasswordBudi123",
      displayName: "Budi Santoso",
    });

    const categories = await listCategories(d1, user.id);
    const salaryCat = categories.find((c) => c.name === "Salary")!;
    const foodCat = categories.find((c) => c.name === "Food & Beverage" && !c.parentId)!;
    const coffeeCat = categories.find(
      (c) => c.name === "Coffee Shop" && c.parentId === foodCat.id
    )!;
    expect(salaryCat).toBeDefined();
    expect(foodCat).toBeDefined();
    expect(coffeeCat).toBeDefined();

    // Verify favorite toggle, rename, and custom subcategory creation
    const customSub = await createCategory(d1, user.id, {
      name: "Matcha Bar",
      type: "expense",
      parentId: foodCat.id,
      icon: "🍵",
      isEssential: false,
      color: "#D97706",
      isFavorite: true,
    });
    expect(customSub.parentId).toBe(foodCat.id);
    expect(customSub.groupName).toBe("DAILY NEEDS");
    expect(customSub.isFavorite).toBe(true);

    const renamed = await updateCategory(d1, user.id, customSub.id, {
      name: "Specialty Matcha",
      isFavorite: false,
    });
    expect(renamed.name).toBe("Specialty Matcha");
    expect(renamed.isFavorite).toBe(false);

    const gajiAcc = await createAccount(d1, user.id, {
      name: "BCA Gaji",
      bankName: "BCA",
      accountNumber: "8820123456",
      accountHolder: "Budi Santoso",
      role: "operational",
      initialBalance: 2_000_000,
      color: "#065F46",
    });

    const efAcc = await createAccount(d1, user.id, {
      name: "Jago Dana Darurat",
      bankName: "Bank Jago",
      accountNumber: "1029888777",
      accountHolder: "Budi Santoso",
      role: "emergency",
      initialBalance: 1_000_000,
      color: "#047857",
    });

    // 1. Income, expense, edit, delete reconciliation
    await createTransaction(d1, user.id, {
      type: "income",
      amount: 12_000_000,
      adminFee: 0,
      interestAmount: 0,
      date: "2026-12-01",
      accountId: gajiAcc.id,
      categoryId: salaryCat.id,
      note: "Gaji Desember",
      tags: [],
    });

    const foodTx = await createTransaction(d1, user.id, {
      type: "expense",
      amount: 1_500_000,
      adminFee: 0,
      interestAmount: 0,
      date: "2026-12-03",
      accountId: gajiAcc.id,
      categoryId: coffeeCat.id,
      note: "Coffee Shop · Oat Latte",
      tags: [],
    });

    await updateTransaction(d1, user.id, foodTx.id, { amount: 2_000_000 });
    expect((await getAccountById(d1, user.id, gajiAcc.id))?.currentBalance).toBe(12_000_000);

    const tempTx = await createTransaction(d1, user.id, {
      type: "expense",
      amount: 300_000,
      adminFee: 0,
      interestAmount: 0,
      date: "2026-12-04",
      accountId: gajiAcc.id,
      categoryId: foodCat.id,
      note: "Salah input",
      tags: [],
    });
    await deleteTransaction(d1, user.id, tempTx.id);
    expect((await getAccountById(d1, user.id, gajiAcc.id))?.currentBalance).toBe(12_000_000);

    // 2. Inter-account transfer with admin fee stays neutral on income/expense
    await transferBetweenAccounts(d1, user.id, {
      fromAccountId: gajiAcc.id,
      toAccountId: efAcc.id,
      amount: 500_000,
      adminFee: 2_500,
      date: "2026-12-05",
      note: "Topup darurat",
    });
    expect((await getAccountById(d1, user.id, gajiAcc.id))?.currentBalance).toBe(11_497_500);
    expect((await getAccountById(d1, user.id, efAcc.id))?.currentBalance).toBe(1_500_000);

    const decList = await listTransactions(d1, user.id, {
      fromDate: "2026-12-01",
      toDate: "2026-12-31",
    });
    expect(decList.summary.totalIncome).toBe(12_000_000);
    expect(decList.summary.totalExpense).toBe(2_002_500);

    // A list cut off by its limit still reports the totals of everything that matches.
    const cutOff = await listTransactions(d1, user.id, {
      fromDate: "2026-12-01",
      toDate: "2026-12-31",
      limit: 1,
    });
    expect(cutOff.transactions).toHaveLength(1);
    expect(cutOff.matchCount).toBe(decList.transactions.length);
    expect(cutOff.summary).toEqual(decList.summary);

    // 3. Budgets: 80% / 100% status and copy previous month
    await upsertBudget(d1, user.id, {
      categoryId: foodCat.id,
      month: "2026-11",
      limitAmount: 2_200_000,
    });
    const copied = await copyBudgetsFromPreviousMonth(d1, user.id, "2026-12");
    expect(copied.copiedCount).toBe(1);
    const budgetDec = await listBudgetsForMonth(d1, user.id, "2026-12");
    expect(budgetDec.items[0]?.status).toBe("warning");
    expect(budgetDec.warningCount).toBe(1);

    // A limit used to the last rupiah is not over it; one rupiah more is.
    const spent = budgetDec.items[0]!.spentAmount;
    for (const [limitAmount, status] of [
      [spent, "warning"],
      [spent - 1, "overbudget"],
      [2_200_000, "warning"],
    ] as const) {
      await upsertBudget(d1, user.id, { categoryId: foodCat.id, month: "2026-12", limitAmount });
      expect((await listBudgetsForMonth(d1, user.id, "2026-12")).items[0]?.status).toBe(status);
    }

    // 4. Strict 1-to-1 savings goals (DB partial unique index + inline account creation)
    const efGoal = await createSavingsGoal(d1, user.id, {
      name: "Dana Darurat",
      goalType: "emergency",
      accountId: efAcc.id,
      targetAmount: 24_000_000,
      allocationMode: "fixed",
      allocationValue: 1_500_000,
      priority: "high",
    });
    expect(efGoal.accountNumber).toBe("1029888777");

    // Reusing efAcc for a second active goal MUST be rejected.
    await expect(
      createSavingsGoal(d1, user.id, {
        name: "Liburan",
        goalType: "general",
        accountId: efAcc.id,
        targetAmount: 10_000_000,
        allocationMode: "fixed",
        allocationValue: 500_000,
        priority: "low",
      })
    ).rejects.toThrow();

    // Creating a second goal with an inline dedicated new account succeeds atomically.
    const dpGoal = await createSavingsGoal(d1, user.id, {
      name: "DP Rumah",
      goalType: "general",
      newAccount: {
        name: "Blu DP Rumah",
        bankName: "Blu by BCA Digital",
        accountNumber: "0099112233",
        accountHolder: "Budi Santoso",
        initialBalance: 3_000_000,
        color: "#0F766E",
      },
      targetAmount: 100_000_000,
      targetDate: "2028-12-01",
      allocationMode: "fixed",
      allocationValue: 2_000_000,
      priority: "high",
    });
    expect(dpGoal.accountNumber).toBe("0099112233");
    expect(await listSavingsGoals(d1, user.id)).toHaveLength(2);

    // 5. Debt + Payday Checklist atomic execution & double-execute protection
    const ccDebt = await createDebt(d1, user.id, {
      name: "Kartu Kredit Bank A",
      creditor: "Bank A",
      debtType: "credit_card",
      principalAmount: 6_000_000,
      remainingAmount: 6_000_000,
      annualInterestRate: 24,
      interestType: "effective",
      minimumPayment: 1_000_000,
      dueDay: 10,
      defaultSourceAccountId: gajiAcc.id,
      paymentBankName: "Bank A VA",
      paymentAccountNumber: "880012349999",
      customPriority: 1,
    });

    const splitInput = {
      month: "2026-12",
      sourceAccountId: gajiAcc.id,
      incomeAmount: 12_000_000,
      essentialExpenseAmount: 3_000_000,
      debtStrategy: "avalanche" as const,
    };
    const checklist = await createPaydayChecklist(d1, user.id, splitInput);
    expect(checklist.split.phase).toBe(1);

    const savedChecklists = await listPaydayChecklists(d1, user.id);
    const items = savedChecklists[0]!.items;
    expect(items.length).toBeGreaterThanOrEqual(2);
    expect(items.map((i) => i.title)).toContain("Kartu Kredit Bank A");

    // A double tap leaves one checklist, with its items once.
    await expect(createPaydayChecklist(d1, user.id, splitInput)).rejects.toThrow(/already has/);
    expect(await listPaydayChecklists(d1, user.id)).toEqual(savedChecklists);

    const efItem = items.find((i) => i.savingsGoalId === efGoal.id)!;
    await markPaydayTransferSent(d1, user.id, efItem.id, "2026-12-06");
    expect((await getAccountById(d1, user.id, efAcc.id))?.currentBalance).toBe(
      1_500_000 + efItem.amount
    );

    // Marking the same transfer twice must fail.
    await expect(
      markPaydayTransferSent(d1, user.id, efItem.id, "2026-12-06")
    ).rejects.toThrow();

    // 6. Recurring rules & due reminders
    const rule = await createRecurringRule(d1, user.id, {
      title: "Tagihan Internet",
      type: "expense",
      amount: 350_000,
      accountId: gajiAcc.id,
      categoryId: foodCat.id,
      frequency: "monthly",
      nextRunDate: "2026-12-08",
      autoPost: false,
      note: "WiFi rumah",
    });
    const remindersBefore = await listDueReminders(d1, user.id, "2026-12-07");
    expect(remindersBefore.some((r) => r.source === "recurring")).toBe(true);
    expect(remindersBefore.some((r) => r.source === "debt" && r.sourceId === ccDebt.id)).toBe(true);

    const execRec = await executeRecurringRule(d1, user.id, rule.id);
    expect(execRec.nextRunDate).toBe("2027-01-08");

    // Paying off the debt flips status to paid_off and removes it from current month reminders
    await recordDebtPayment(d1, user.id, ccDebt.id, {
      sourceAccountId: gajiAcc.id,
      amount: 6_000_000,
      interestAmount: 0,
      adminFee: 0,
      date: "2026-12-07",
      note: "Pelunasan penuh",
    });
    expect((await getDebtById(d1, user.id, ccDebt.id))?.status).toBe("paid_off");

    // 7. Analytics overview & health score
    const overview = await getAnalyticsOverview(d1, user.id, { month: "2026-12", monthsRange: 6 });
    expect(overview.trends).toHaveLength(6);
    expect(overview.kpi.totalDebt).toBe(0);
    expect(overview.healthScore.totalScore).toBeGreaterThanOrEqual(0);
    expect(overview.healthScore.totalScore).toBeLessThanOrEqual(100);

    // 8. Import duplicate detection & JSON backup/restore
    const imp1 = await importTransactionsBatch(d1, user.id, {
      rows: [
        {
          date: "2026-12-07",
          type: "expense",
          amount: 75_000,
          accountId: gajiAcc.id,
          categoryId: foodCat.id,
          note: "Makan siang",
        },
      ],
      skipDuplicates: true,
    });
    expect(imp1.importedCount).toBe(1);

    const imp2 = await importTransactionsBatch(d1, user.id, {
      rows: [
        {
          date: "2026-12-07",
          type: "expense",
          amount: 75_000,
          accountId: gajiAcc.id,
          categoryId: foodCat.id,
          note: "Makan siang",
        },
      ],
      skipDuplicates: true,
    });
    expect(imp2.importedCount).toBe(0);
    expect(imp2.skippedDuplicateCount).toBe(1);

    const backup = await exportUserBackupJson(d1, user.id);
    expect(backup.schema_version).toBe(1);
    expect(JSON.stringify(backup)).not.toContain("password_hash");

    const restored = await restoreUserBackupJson(d1, user.id, backup);
    expect(restored.restoredAccounts).toBe(backup.accounts.length);
    expect(restored.restoredTransactions).toBe(backup.transactions.length);
  });
});

describe("Payday checklist", () => {
  async function setUp(email: string) {
    const d1 = createTestD1();
    const { user } = await registerUser(d1, {
      email,
      password: "PasswordBudi123",
      displayName: "Budi Santoso",
    });
    const account = (name: string, initialBalance: number) =>
      createAccount(d1, user.id, {
        name,
        bankName: name,
        accountNumber: "8820123456",
        accountHolder: "Budi Santoso",
        role: "operational",
        initialBalance,
        color: "#065F46",
      });
    const salary = await account("BCA", 10_000_000);
    const debt = await createDebt(d1, user.id, {
      name: "Card",
      creditor: "Bank A",
      debtType: "credit_card",
      principalAmount: 6_000_000,
      remainingAmount: 5_000_000,
      annualInterestRate: 24,
      interestType: "effective",
      minimumPayment: 1_000_000,
      dueDay: 10,
      defaultSourceAccountId: salary.id,
      paymentBankName: "",
      paymentAccountNumber: "",
      customPriority: 1,
    });
    const create = (month: string) =>
      createPaydayChecklist(d1, user.id, {
        month,
        sourceAccountId: salary.id,
        incomeAmount: 4_000_000,
        essentialExpenseAmount: 3_000_000,
        debtStrategy: "avalanche",
      });
    const read = async () => ({
      balance: (await getAccountById(d1, user.id, salary.id))?.currentBalance,
      debt: (await getDebtById(d1, user.id, debt.id))?.remainingAmount,
      sent: (await listPaydayChecklists(d1, user.id)).flatMap((c) => c.items.map((i) => i.sent)),
    });
    return { d1, user, salary, debt, create, read };
  }

  it("takes a sent transfer back, from its own page or by deleting it in Cashflow", async () => {
    const { d1, user, create, read } = await setUp("undo@finrest.test");
    await create("2026-12");
    const before = await read();
    expect(before).toEqual({ balance: 10_000_000, debt: 5_000_000, sent: [false] });
    const [{ items }] = await listPaydayChecklists(d1, user.id);
    const item = items[0]!;

    const first = await markPaydayTransferSent(d1, user.id, item.id, "2026-12-25");
    expect(await read()).toEqual({ balance: 9_000_000, debt: 4_000_000, sent: [true] });
    await undoPaydayTransferSent(d1, user.id, item.id);
    expect(await read()).toEqual(before);
    await expect(undoPaydayTransferSent(d1, user.id, item.id)).rejects.toThrow();

    const second = await markPaydayTransferSent(d1, user.id, item.id, "2026-12-25");
    expect(second.transactionId).not.toBe(first.transactionId);
    await deleteTransaction(d1, user.id, second.transactionId);
    expect(await read()).toEqual(before);
  });

  it("never raises a debt above what was owed when a transfer is taken back", async () => {
    const { d1, user, salary, debt, create, read } = await setUp("over@finrest.test");
    await create("2026-12");
    const [{ items }] = await listPaydayChecklists(d1, user.id);
    const pay = (amount: number) =>
      recordDebtPayment(d1, user.id, debt.id, {
        sourceAccountId: salary.id,
        amount,
        interestAmount: 0,
        adminFee: 0,
        date: "2026-12-20",
        note: "",
      });
    await pay(4_700_000);
    await markPaydayTransferSent(d1, user.id, items[0]!.id, "2026-12-25");
    expect((await read()).debt).toBe(0);
    await undoPaydayTransferSent(d1, user.id, items[0]!.id);
    expect((await read()).debt).toBe(300_000);

    await pay(300_000);
    await expect(
      markPaydayTransferSent(d1, user.id, items[0]!.id, "2026-12-25")
    ).rejects.toThrow(/already paid off/);
  });

  it("deletes the list but keeps what was sent, and only for its owner", async () => {
    const { d1, user, create, read } = await setUp("delete@finrest.test");
    const { id } = await create("2026-12");
    await create("2027-01");
    expect((await listPaydayChecklists(d1, user.id)).map((c) => c.month)).toEqual([
      "2027-01",
      "2026-12",
    ]);
    const item = (await listPaydayChecklists(d1, user.id))[1]!.items[0]!;
    await markPaydayTransferSent(d1, user.id, item.id, "2026-12-25");

    await expect(deletePaydayChecklist(d1, "someone-else", id)).rejects.toThrow();
    await deletePaydayChecklist(d1, user.id, id);
    expect(await read()).toEqual({ balance: 9_000_000, debt: 4_000_000, sent: [false] });
    await create("2026-12");
  });

  it("starts from the salary recorded in the month and the real spending", async () => {
    const { d1, user, salary } = await setUp("setup@finrest.test");
    const empty = await getPaydaySetup(d1, user.id, "2026-12");
    expect(empty.paycheck).toBeNull();
    expect(empty.essentials).toBeNull();

    const categories = await listCategories(d1, user.id);
    const add = (type: "income" | "expense", name: string, amount: number, date: string) =>
      createTransaction(d1, user.id, {
        type,
        amount,
        adminFee: 0,
        interestAmount: 0,
        date,
        accountId: salary.id,
        categoryId: categories.find((c) => c.name === name && c.type === type)!.id,
        note: "",
        tags: [],
      });
    await add("income", "Salary", 9_000_000, "2026-12-01");
    await add("income", "Bonus", 2_000_000, "2026-12-02");
    await add("income", "Salary", 8_000_000, "2026-11-01");
    await add("expense", "Food & Beverage", 1_000_000, "2026-11-03");
    await add("expense", "Food & Beverage", 3_000_000, "2026-12-03");

    const setup = await getPaydaySetup(d1, user.id, "2026-12");
    expect(setup.paycheck).toEqual({ amount: 9_000_000, accountId: salary.id });
    expect(setup.essentials).toEqual({ amount: 2_000_000, monthsCount: 2 });
    expect(setup.basis.debts).toHaveLength(1);
  });
});
