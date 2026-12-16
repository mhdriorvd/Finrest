import { describe, expect, it } from "vitest";
import { applyDuplicates, editRow, setSelected, summarize, toReviewRows } from "@/src/components/upload/reviewState";
import type { ScanDraft } from "@/src/modules/scan/types";

const draft = (id: string, overrides: Partial<ScanDraft> = {}): ScanDraft => ({
  id, type: "expense", amount: 1000, date: "2026-12-13", merchant: "", note: id, categoryId: "food",
  accountDigits: null, items: [], adjustment: 0, flags: [], ...overrides,
});

describe("review rows", () => {
  it("ticks only rows without warnings", () => {
    const rows = toReviewRows([draft("a"), draft("b", { flags: ["possible_transfer"] }), draft("c", { amount: null })]);
    expect(rows.map((r) => r.selected)).toEqual([true, false, false]);
  });

  it("unticks new duplicates and never ticks them back by itself", () => {
    const found = applyDuplicates(toReviewRows([draft("a"), draft("b")]), ["a"]);
    expect(found[0]).toMatchObject({ selected: false, flags: ["possible_duplicate"] });
    expect(found[1].selected).toBe(true);
    const ticked = setSelected(found, new Set(["a"]), true);
    expect(applyDuplicates(ticked, ["a"])[0].selected).toBe(true);
    expect(applyDuplicates(found, [])[0]).toMatchObject({ selected: false, flags: [] });
  });

  it("clears the warnings an edit answers", () => {
    const rows = toReviewRows([draft("a", { amount: null, flags: ["check_amount"] })]);
    expect(setSelected(rows, new Set(["a"]), true)[0].selected).toBe(false);
    expect(editRow(rows, "a", { amount: 5000 })[0]).toMatchObject({ selected: true, flags: [], amount: 5000 });
    expect(editRow(rows, "a", { amount: null })[0]).toMatchObject({ selected: false, flags: ["check_amount"] });
    expect(editRow(toReviewRows([draft("b")]), "b", { amount: null })[0].selected).toBe(false);
  });

  it("drops the category when the type changes", () => {
    const rows = toReviewRows([draft("a")]);
    expect(editRow(rows, "a", { type: "income" })[0]).toMatchObject({ type: "income", categoryId: null });
    expect(editRow(rows, "a", { note: "x" })[0].categoryId).toBe("food");
  });

  it("adds up ticked rows only", () => {
    const rows = toReviewRows([draft("a"), draft("b", { type: "income", amount: 500 }), draft("c", { flags: ["needs_check"] })]);
    expect(summarize(rows)).toEqual({ count: 2, income: 500, expense: 1000 });
  });
});
