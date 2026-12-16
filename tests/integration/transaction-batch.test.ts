import { beforeEach, describe, expect, it } from "vitest";
import { createTestD1 } from "../helpers/mock-d1";
import { createAccount, getAccountById } from "@/src/modules/accounts/repository";
import { registerUser } from "@/src/modules/auth/service";
import { importTransactionsBatch } from "@/src/modules/portability/service";
import {
  batchSchema,
  findDuplicateIds,
  saveTransactionsBatch,
  type BatchRow,
} from "@/src/modules/transactions/batch";
import { listCategories } from "@/src/modules/transactions/repository";

let d1: D1Database;
let me: Awaited<ReturnType<typeof setupUser>>;
let other: Awaited<ReturnType<typeof setupUser>>;

async function setupUser(db: D1Database, email: string) {
  const { user } = await registerUser(db, { email, password: "PasswordTest123", displayName: "Test" });
  const account = await createAccount(db, user.id, {
    name: "Main",
    bankName: "BCA",
    accountNumber: "1234567890",
    accountHolder: "Test",
    role: "operational",
    initialBalance: 1_000_000,
    color: "#023E8A",
  });
  const categories = await listCategories(db, user.id);
  return {
    userId: user.id,
    accountId: account.id,
    food: categories.find((c) => c.type === "expense")!.id,
    salary: categories.find((c) => c.type === "income")!.id,
  };
}

const row = (overrides: Partial<BatchRow> = {}): BatchRow => ({
  id: crypto.randomUUID(),
  type: "expense",
  amount: 30_000,
  date: "2026-12-13",
  accountId: me.accountId,
  categoryId: null,
  note: "Kopi",
  ...overrides,
});
const balance = async (who = me) =>
  (await getAccountById(d1, who.userId, who.accountId))!.currentBalance;
const count = async () =>
  (await d1.prepare("SELECT COUNT(*) AS n FROM transactions").first<{ n: number }>())!.n;
const save = (rows: BatchRow[]) => saveTransactionsBatch(d1, me.userId, rows);

beforeEach(async () => {
  d1 = createTestD1();
  me = await setupUser(d1, "me@finrest.test");
  other = await setupUser(d1, "other@finrest.test");
});

describe("saveTransactionsBatch", () => {
  it("saves rows and moves the balance once", async () => {
    const result = await save([
      row({ type: "income", amount: 100_000, categoryId: me.salary }),
      row({ categoryId: me.food }),
    ]);
    expect(result).toEqual({ savedCount: 2, alreadySaved: false });
    expect(await balance()).toBe(1_070_000);
  });

  it("keeps two identical purchases", async () => {
    await save([row(), row()]);
    expect(await count()).toBe(2);
    expect(await balance()).toBe(940_000);
  });

  it("does not save a repeated request twice", async () => {
    const rows = [row(), row({ amount: 5_000 })];
    await save(rows);
    expect(await save(rows)).toEqual({ savedCount: 2, alreadySaved: true });
    expect(await count()).toBe(2);
    expect(await balance()).toBe(965_000);
  });

  it("refuses a retry whose content changed instead of dropping the edit", async () => {
    const first = row();
    await save([first]);
    await expect(save([{ ...first, amount: 99_000 }])).rejects.toMatchObject({ status: 409 });
    await expect(save([first, row()])).rejects.toMatchObject({ status: 409 });
    expect(await count()).toBe(1);
    expect(await balance()).toBe(970_000);
  });

  it("rejects other users' accounts, categories, and ids without saving anything", async () => {
    await expect(save([row(), row({ accountId: other.accountId })])).rejects.toMatchObject({ status: 404 });
    await expect(save([row(), row({ categoryId: other.food })])).rejects.toMatchObject({ status: 404 });
    expect(await count()).toBe(0);

    const theirs = row({ accountId: other.accountId });
    await saveTransactionsBatch(d1, other.userId, [theirs]);
    await expect(save([row(), row({ id: theirs.id })])).rejects.toMatchObject({ status: 409 });
    expect(await count()).toBe(1);
    expect(await balance()).toBe(1_000_000);
  });

  it("rejects archived accounts and mismatched categories", async () => {
    await expect(save([row({ categoryId: me.salary })])).rejects.toMatchObject({ status: 400 });
    await d1.prepare("UPDATE accounts SET is_archived = 1 WHERE id = ?").bind(me.accountId).run();
    await expect(save([row()])).rejects.toMatchObject({ status: 400 });
  });

  it("saves 500 rows and the schema refuses 501 or repeated ids", async () => {
    const rows = Array.from({ length: 500 }, () => row({ amount: 100 }));
    expect((await save(batchSchema.parse({ transactions: rows }).transactions)).savedCount).toBe(500);
    expect(await balance()).toBe(950_000);
    expect(batchSchema.safeParse({ transactions: [...rows, row()] }).success).toBe(false);
    expect(batchSchema.safeParse({ transactions: [rows[0], rows[0]] }).success).toBe(false);
  });
});

describe("findDuplicateIds", () => {
  it("matches account, date, amount, and type for this user only", async () => {
    await save([row()]);
    const check = (overrides: object, who = me) =>
      findDuplicateIds(d1, who.userId, {
        accountId: me.accountId,
        rows: [{ id: "x", type: "expense", date: "2026-12-13", amount: 30_000, ...overrides }],
      });
    expect(await check({})).toEqual(["x"]);
    expect(await check({ amount: 30_001 })).toEqual([]);
    expect(await check({ date: "2026-12-14" })).toEqual([]);
    expect(await check({ type: "income" })).toEqual([]);
    expect(await check({}, other)).toEqual([]);
  });
});

describe("importTransactionsBatch", () => {
  it("leaves no transactions behind when the balance update fails", async () => {
    await d1.exec(
      "CREATE TRIGGER fail_balance BEFORE UPDATE ON accounts BEGIN SELECT RAISE(ABORT, 'forced'); END;"
    );
    const rows = [
      { date: "2026-12-13", type: "expense" as const, amount: 1_000, accountId: me.accountId, categoryId: null, note: "" },
    ];
    await expect(
      importTransactionsBatch(d1, me.userId, { rows, skipDuplicates: true })
    ).rejects.toThrow();
    expect(await count()).toBe(0);
  });
});
