import { combineMerchantAndDetail } from "@/src/lib/format/category";
import type { ScanDraft, ScanFlag } from "@/src/modules/scan/types";

export interface ReviewRow extends ScanDraft {
  selected: boolean;
}

export function isRowValid(row: ScanDraft): boolean {
  return row.amount !== null && row.amount > 0 && row.date !== null && row.date !== "";
}

export function toReviewRows(drafts: ScanDraft[]): ReviewRow[] {
  return drafts.map((draft) => ({
    ...draft,
    merchant: "",
    note: combineMerchantAndDetail(draft.merchant, draft.note).slice(0, 240),
    selected: draft.flags.length === 0 && isRowValid(draft),
  }));
}

/** Newly found duplicates are unticked; a duplicate someone ticked on purpose stays ticked. */
export function applyDuplicates(rows: ReviewRow[], duplicateIds: string[]): ReviewRow[] {
  const duplicates = new Set(duplicateIds);
  return rows.map((row) => {
    const isDuplicate = duplicates.has(row.id);
    if (isDuplicate === row.flags.includes("possible_duplicate")) return row;
    return isDuplicate
      ? { ...row, flags: [...row.flags, "possible_duplicate"], selected: false }
      : { ...row, flags: row.flags.filter((flag) => flag !== "possible_duplicate") };
  });
}

/** Correcting a row clears the warnings it answers, and ticks it once none are left. */
export function editRow(
  rows: ReviewRow[],
  id: string,
  patch: Partial<Pick<ScanDraft, "type" | "amount" | "date" | "categoryId" | "note">>
): ReviewRow[] {
  return rows.map((row) => {
    if (row.id !== id) return row;
    const answered: ScanFlag[] = ["needs_check"];
    if (patch.amount) answered.push("check_amount", "foreign_currency");
    if (patch.date) answered.push("check_date");
    const next = { ...row, ...patch };
    if (patch.type && patch.type !== row.type) next.categoryId = patch.categoryId ?? null;
    next.flags = row.flags.filter((flag) => !answered.includes(flag));
    const resolved = row.flags.length > 0 && next.flags.length === 0;
    next.selected = isRowValid(next) && (row.selected || resolved);
    return next;
  });
}

export function setSelected(rows: ReviewRow[], ids: ReadonlySet<string>, selected: boolean) {
  return rows.map((row) =>
    ids.has(row.id) ? { ...row, selected: selected && isRowValid(row) } : row
  );
}

export function summarize(rows: ReviewRow[]): { count: number; income: number; expense: number } {
  const summary = { count: 0, income: 0, expense: 0 };
  for (const row of rows) {
    if (!row.selected) continue;
    summary.count += 1;
    summary[row.type] += row.amount ?? 0;
  }
  return summary;
}
