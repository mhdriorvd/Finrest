import { describe, expect, it } from "vitest";
import { buildDrafts, type DraftContext } from "@/src/modules/scan/drafts";
import type { RawScan, RawTransaction } from "@/src/modules/scan/types";

const ctx: DraftContext = {
  todayIso: "2026-12-16",
  categories: [
    { id: "food", name: "Food", type: "expense", parentName: null },
    { id: "salary", name: "Salary", type: "income", parentName: null },
  ],
  accounts: [
    { id: "a1", accountNumber: "1234567890", accountHolder: "Rio Contoh" },
    { id: "a2", accountNumber: "", accountHolder: "" },
  ],
};

function tx(overrides: Partial<RawTransaction> = {}): RawTransaction {
  return {
    type: "expense",
    merchant: "Toko",
    note: "",
    totalText: "90.000",
    dateText: "13/12/2026",
    currency: null,
    accountDigits: null,
    categoryId: "food",
    items: [
      { name: "Makanan", quantity: 1, amountText: "60.000", categoryId: "food" },
      { name: "Sabun", quantity: 1, amountText: "40.000", categoryId: null },
    ],
    charges: [{ label: "Diskon", amountText: "10.000", isDiscount: true }],
    ...overrides,
  };
}

function raw(overrides: Partial<RawTransaction> = {}): RawScan {
  return { transactions: [tx(overrides)], periodYear: null, openingText: null, closingText: null };
}

const build = (overrides: Partial<RawTransaction> = {}) =>
  buildDrafts(raw(overrides), ctx).drafts[0];

describe("buildDrafts", () => {
  it("accepts a receipt whose items and charges add up", () => {
    const draft = build();
    expect(draft).toMatchObject({ amount: 90000, date: "2026-12-13", flags: [], categoryId: "food" });
    expect(draft.items.map((i) => i.amount)).toEqual([60000, 40000]);
    expect(new Set([draft.id, ...draft.items.map((i) => i.id)]).size).toBe(3);
  });

  it("keeps the printed total but flags a mismatch", () => {
    const draft = build({ totalText: "95.000" });
    expect(draft.amount).toBe(95000);
    expect(draft.flags).toContain("total_mismatch");
  });

  it("flags an unreadable item amount as a mismatch", () => {
    const items = [{ name: "X", quantity: 1, amountText: "?", categoryId: null }];
    expect(build({ items, charges: [] }).flags).toContain("total_mismatch");
  });

  it("does not compare totals when there are no items", () => {
    expect(build({ items: [], charges: [] }).flags).toEqual([]);
  });

  it.each(["?", "0", ""])("leaves the amount empty for %j", (totalText) => {
    const draft = build({ totalText });
    expect(draft.amount).toBeNull();
    expect(draft.flags).toContain("check_amount");
    expect(draft.flags).not.toContain("total_mismatch");
  });

  it("falls back to today when no date is printed", () => {
    const draft = build({ dateText: null });
    expect(draft.date).toBe("2026-12-16");
    expect(draft.flags).toContain("check_date");
  });

  it("flags future dates without changing them", () => {
    const draft = build({ dateText: "13/12/2062" });
    expect(draft.date).toBe("2062-12-13");
    expect(draft.flags).toContain("check_date");
  });

  it("never converts foreign currency", () => {
    const draft = build({ currency: "USD" });
    expect(draft.amount).toBeNull();
    expect(draft.flags).toContain("foreign_currency");
    expect(build({ currency: "Rp" }).flags).toEqual([]);
    expect(build({ currency: "IDR" }).flags).toEqual([]);
  });

  it("drops categories that are unknown or have another type", () => {
    expect(build({ categoryId: "made-up" }).categoryId).toBeNull();
    expect(build({ categoryId: "salary" }).categoryId).toBeNull();
  });

  it("flags transfers only when they involve the user's own account", () => {
    expect(build({ note: "TRSF E-BANKING 1234567890" }).flags).toContain("possible_transfer");
    expect(build({ note: "TRSF E-BANKING 123-456-7890" }).flags).toContain("possible_transfer");
    expect(build({ note: "TRANSFER KE RIO CONTOH" }).flags).toContain("possible_transfer");
    expect(build({ note: "TRSF E-BANKING BUDI" }).flags).not.toContain("possible_transfer");
    expect(build({ note: "QRIS RIO CONTOH" }).flags).not.toContain("possible_transfer");
  });

  it("uses the statement year for dates without one", () => {
    const scan = raw({ dateText: "13/12" });
    expect(buildDrafts({ ...scan, periodYear: 2025 }, ctx).drafts[0].date).toBe("2025-12-13");
  });
});
