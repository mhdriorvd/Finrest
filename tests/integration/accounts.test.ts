import { describe, expect, it } from "vitest";
import { createTestD1 } from "../helpers/mock-d1";
import { registerUser } from "@/src/modules/auth/service";
import {
  createAccount,
  deleteAccount,
  getAccountById,
  listAccounts,
  listUnusedAccountIds,
  transferBetweenAccounts,
  updateAccount,
} from "@/src/modules/accounts/repository";
import {
  createRecurringRule,
  deleteRecurringRule,
  executeRecurringRule,
} from "@/src/modules/recurring/service";
import { createSavingsGoal, deleteSavingsGoal } from "@/src/modules/savings/repository";
import { createTransaction, deleteTransaction } from "@/src/modules/transactions/repository";

async function setUp(email: string) {
  const d1 = createTestD1();
  const { user } = await registerUser(d1, {
    email,
    password: "PasswordBudi123",
    displayName: "Budi Santoso",
  });
  const open = (name: string, initialBalance = 1_000_000) =>
    createAccount(d1, user.id, {
      name,
      bankName: "BCA",
      accountNumber: "8820123456",
      accountHolder: "",
      role: "operational",
      initialBalance,
      color: "#023E8A",
    });
  const spend = (accountId: string, amount: number) =>
    createTransaction(d1, user.id, {
      type: "expense",
      amount,
      adminFee: 0,
      interestAmount: 0,
      date: "2026-12-10",
      accountId,
      categoryId: null,
      note: "",
      tags: [],
    });
  const addRule = (accountId: string) =>
    createRecurringRule(d1, user.id, {
      title: "Internet",
      type: "expense",
      amount: 300_000,
      accountId,
      categoryId: null,
      frequency: "monthly",
      nextRunDate: "2026-12-20",
      autoPost: false,
      note: "",
    });
  return { d1, userId: user.id, open, spend, addRule };
}

describe("Correcting a balance", () => {
  it("sets what is really there and keeps every entry working", async () => {
    const { d1, userId, open, spend } = await setUp("correct@finrest.test");
    const { id } = await open("Wallet");
    const { id: spentId } = await spend(id, 1_665_500);
    expect((await getAccountById(d1, userId, id))?.currentBalance).toBe(-665_500);

    await updateAccount(d1, userId, id, { currentBalance: 50_000 });
    expect(await getAccountById(d1, userId, id)).toMatchObject({
      currentBalance: 50_000,
      initialBalance: 1_715_500,
    });
    await deleteTransaction(d1, userId, spentId);
    expect((await getAccountById(d1, userId, id))?.currentBalance).toBe(1_715_500);

    // Lower than the starting balance ever was.
    await spend(id, 1_000_000);
    await updateAccount(d1, userId, id, { currentBalance: 0 });
    expect((await getAccountById(d1, userId, id))?.currentBalance).toBe(0);
  });

  it("leaves the balance alone when something else is edited", async () => {
    const { d1, userId, open, spend } = await setUp("rename@finrest.test");
    const { id } = await open("Wallet");
    await spend(id, 1_200_000);
    await updateAccount(d1, userId, id, { name: "Dompet", role: "cash", accountNumber: "" });
    expect(await getAccountById(d1, userId, id)).toMatchObject({
      name: "Dompet",
      initialBalance: 1_000_000,
      currentBalance: -200_000,
    });
    await expect(updateAccount(d1, userId, id, { role: "operational" })).rejects.toThrow(/4 digits/);
  });
});

describe("Archiving an account", () => {
  it("waits until no recurring bill or savings goal uses it", async () => {
    const { d1, userId, open, addRule } = await setUp("archive@finrest.test");
    const { id } = await open("BCA");
    const rule = await addRule(id);
    const archive = () => updateAccount(d1, userId, id, { isArchived: true });
    await expect(archive()).rejects.toThrow(/^Internet in Recurring Bills uses this account/);
    await deleteRecurringRule(d1, userId, rule.id);

    const goal = await createSavingsGoal(d1, userId, {
      name: "Trip",
      goalType: "general",
      targetAmount: 5_000_000,
      targetDate: null,
      allocationMode: "fixed",
      allocationValue: 0,
      priority: "medium",
      accountId: id,
    });
    await expect(archive()).rejects.toThrow(/savings goal Trip/);
    await deleteSavingsGoal(d1, userId, goal.id);

    await archive();
    expect(await listAccounts(d1, userId)).toEqual([]);
    await updateAccount(d1, userId, id, { isArchived: false });
    expect(await listAccounts(d1, userId)).toHaveLength(1);
  });

  it("stops a bill that was left on an archived account", async () => {
    const { d1, userId, open, addRule } = await setUp("left@finrest.test");
    const { id } = await open("BCA");
    const rule = await addRule(id);
    await d1.prepare("UPDATE accounts SET is_archived = 1 WHERE id = ?").bind(id).run();
    await expect(executeRecurringRule(d1, userId, rule.id)).rejects.toThrow(/archived/);
    expect((await getAccountById(d1, userId, id))?.currentBalance).toBe(1_000_000);
  });
});

describe("Deleting an account", () => {
  it("is only possible while nothing refers to it", async () => {
    const { d1, userId, open, addRule, spend } = await setUp("delete@finrest.test");
    const from = await open("From");
    const to = await open("To");
    const billed = await open("Billed");
    const spent = await open("Spent");
    const mistake = await open("Mistake");
    await transferBetweenAccounts(d1, userId, {
      fromAccountId: from.id,
      toAccountId: to.id,
      amount: 100_000,
      adminFee: 0,
      date: "2026-12-10",
      note: "",
    });
    await addRule(billed.id);
    await spend(spent.id, 1_000);

    expect(await listUnusedAccountIds(d1, userId)).toEqual([mistake.id]);
    for (const { id } of [from, to, billed, spent]) {
      await expect(deleteAccount(d1, userId, id)).rejects.toMatchObject({ status: 409 });
    }
    await expect(deleteAccount(d1, "someone-else", mistake.id)).rejects.toMatchObject({
      status: 404,
    });
    await deleteAccount(d1, userId, mistake.id);
    expect((await listAccounts(d1, userId)).map((a) => a.name)).not.toContain("Mistake");
  });
});
