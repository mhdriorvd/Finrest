import { describe, expect, it } from "vitest";
import { createTestD1 } from "../helpers/mock-d1";
import { registerUser } from "@/src/modules/auth/service";
import { createAccount, getAccountById } from "@/src/modules/accounts/repository";
import { createDebt, recordDebtPayment } from "@/src/modules/debts/repository";
import {
  createRecurringRule,
  executeRecurringRule,
  getBillsOverview,
  listDueReminders,
  updateRecurringRule,
} from "@/src/modules/recurring/service";
import {
  deleteTransaction,
  listCategories,
  listTransactions,
} from "@/src/modules/transactions/repository";

const TODAY = "2026-12-17";

async function setUp(email: string) {
  const d1 = createTestD1();
  const openUser = async (address: string) => {
    const { user } = await registerUser(d1, {
      email: address,
      password: "PasswordBudi123",
      displayName: "Budi Santoso",
    });
    const account = await createAccount(d1, user.id, {
      name: "BCA",
      bankName: "BCA",
      accountNumber: "8820123456",
      accountHolder: "Budi Santoso",
      role: "operational",
      initialBalance: 5_000_000,
      color: "#065F46",
    });
    return { userId: user.id, accountId: account.id };
  };
  const { userId, accountId } = await openUser(email);

  const addRule = (
    title: string,
    nextRunDate: string,
    more: Partial<Parameters<typeof createRecurringRule>[2]> = {}
  ) =>
    createRecurringRule(d1, userId, {
      title,
      type: "expense",
      amount: 300_000,
      accountId,
      categoryId: null,
      frequency: "monthly",
      nextRunDate,
      autoPost: false,
      note: "",
      ...more,
    });
  const addDebt = (name: string, dueDay: number) =>
    createDebt(d1, userId, {
      name,
      creditor: name,
      debtType: "other",
      principalAmount: 4_000_000,
      remainingAmount: 4_000_000,
      annualInterestRate: 0,
      interestType: "zero",
      minimumPayment: 500_000,
      dueDay,
      defaultSourceAccountId: accountId,
      paymentBankName: "BCA",
      paymentAccountNumber: "12345678",
      customPriority: 1,
    });
  const overview = (today = TODAY) => getBillsOverview(d1, userId, today);
  const read = async () => ({
    balance: (await getAccountById(d1, userId, accountId))!.currentBalance,
    due: (await overview()).bills.map((b) => b.dueDate),
    recorded: (await listTransactions(d1, userId, {})).transactions.map((t) => [t.date, t.amount]),
  });
  return { d1, userId, accountId, openUser, addRule, addDebt, overview, read };
}

describe("Recording a recurring bill", () => {
  it("records a due date once, dated the day it is paid, with the amount that was paid", async () => {
    const { d1, userId, addRule, read } = await setUp("once@finrest.test");
    const { id } = await addRule("Electricity", "2026-12-05");
    const payment = { amount: 412_500, date: TODAY, dueDate: "2026-12-05" };

    expect((await executeRecurringRule(d1, userId, id, payment)).nextRunDate).toBe("2027-01-05");
    await expect(executeRecurringRule(d1, userId, id, payment)).rejects.toMatchObject({
      status: 409,
    });
    expect(await read()).toEqual({
      balance: 4_587_500,
      due: ["2027-01-05"],
      recorded: [[TODAY, 412_500]],
    });
  });

  it("leaves one payment when two are sent at the same time", async () => {
    const { d1, userId, addRule, read } = await setUp("twice@finrest.test");
    const { id } = await addRule("Internet", "2026-12-20");
    const payment = { amount: 300_000, date: TODAY, dueDate: "2026-12-20" };
    const results = await Promise.allSettled([
      executeRecurringRule(d1, userId, id, payment),
      executeRecurringRule(d1, userId, id, payment),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect((await read()).balance).toBe(4_700_000);
  });

  it("makes the bill due again when its payment is deleted", async () => {
    const { d1, userId, addRule, read } = await setUp("undo@finrest.test");
    const { id } = await addRule("Internet", "2026-12-05");
    const before = await read();
    const { transactionId } = await executeRecurringRule(d1, userId, id, { date: TODAY });
    await deleteTransaction(d1, userId, transactionId);
    expect(await read()).toEqual(before);
  });

  it("only goes back for the latest payment, and not over a date that was edited", async () => {
    const { d1, userId, addRule, read } = await setUp("latest@finrest.test");
    const { id } = await addRule("Internet", "2026-11-05");
    const first = await executeRecurringRule(d1, userId, id, { date: TODAY });
    const second = await executeRecurringRule(d1, userId, id, { date: TODAY });
    await deleteTransaction(d1, userId, first.transactionId);
    expect((await read()).due).toEqual(["2027-01-05"]);

    await updateRecurringRule(d1, userId, id, { nextRunDate: "2027-01-10" });
    await deleteTransaction(d1, userId, second.transactionId);
    expect((await read()).due).toEqual(["2027-01-10"]);
  });

  it("returns to the 31st after February, also through an undo", async () => {
    const { d1, userId, addRule } = await setUp("monthend@finrest.test");
    const { id } = await addRule("Rent", "2027-01-31");
    const pay = async () => (await executeRecurringRule(d1, userId, id, { date: TODAY }));
    expect((await pay()).nextRunDate).toBe("2027-02-28");
    const february = await pay();
    expect(february.nextRunDate).toBe("2027-03-31");
    await deleteTransaction(d1, userId, february.transactionId);
    expect((await pay()).nextRunDate).toBe("2027-03-31");
  });

  it("cannot point to an account or category of someone else", async () => {
    const { d1, userId, openUser, addRule } = await setUp("owner@finrest.test");
    const other = await openUser("other@finrest.test");
    const [category] = await listCategories(d1, other.userId);
    const { id } = await addRule("Internet", "2026-12-20");
    await expect(
      updateRecurringRule(d1, userId, id, { accountId: other.accountId })
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      updateRecurringRule(d1, userId, id, { categoryId: category!.id })
    ).rejects.toMatchObject({ status: 404 });
    await expect(executeRecurringRule(d1, other.userId, id)).rejects.toMatchObject({ status: 404 });
  });
});

describe("Bills overview", () => {
  it("shows bills and debts together, with salary apart from them", async () => {
    const { d1, userId, accountId, addRule, addDebt, overview } = await setUp("all@finrest.test");
    await addRule("Cleaning", "2026-12-17", { frequency: "weekly", amount: 100_000 });
    const internet = await addRule("Internet", "2026-12-20");
    await addRule("Domain", "2027-06-01", { frequency: "yearly" });
    await addRule("Salary", "2026-12-25", { type: "income", amount: 9_000_000 });
    const motor = await addDebt("Motor", 5);
    await addDebt("Card", 31);

    const { bills, income, month, paidCount } = await overview();
    expect(month).toBe("2026-12");
    expect(paidCount).toBe(0);
    expect(bills.map((b) => [b.title, b.dueDate, b.dueThisMonth, b.urgencyLabel])).toEqual([
      ["Motor", "2026-12-05", 1, "Overdue by 12 days"],
      ["Cleaning", "2026-12-17", 3, "Due today"],
      ["Internet", "2026-12-20", 1, "In 3 days"],
      ["Card", "2026-12-31", 1, "In 14 days"],
      ["Domain", "2027-06-01", 0, "In 166 days"],
    ]);
    expect(income.map((b) => b.title)).toEqual(["Salary"]);

    // Two payments to one debt settle one bill, and one in another month settles nothing here.
    for (const date of ["2026-11-30", "2026-12-10", "2026-12-12"]) {
      await recordDebtPayment(d1, userId, motor.id, {
        sourceAccountId: accountId,
        amount: 100_000,
        interestAmount: 0,
        adminFee: 0,
        date,
        note: "",
      });
    }
    await executeRecurringRule(d1, userId, internet.id, { date: TODAY });
    const after = await overview();
    expect(after.paidCount).toBe(2);
    expect(after.bills.filter((b) => b.dueThisMonth === 0).map((b) => [b.title, b.dueDate])).toEqual([
      ["Motor", "2027-01-05"],
      ["Internet", "2027-01-20"],
      ["Domain", "2027-06-01"],
    ]);
  });

  it("feeds Home with what is late or due within a week", async () => {
    const { d1, userId, addRule, addDebt } = await setUp("home@finrest.test");
    await addRule("Internet", "2026-12-24");
    await addRule("Rent", "2026-12-25");
    await addDebt("Motor", 5);
    const reminders = await listDueReminders(d1, userId, TODAY);
    expect(reminders.map((r) => r.title)).toEqual(["Motor", "Internet"]);
  });
});
