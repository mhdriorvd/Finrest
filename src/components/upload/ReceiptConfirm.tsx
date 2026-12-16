"use client";

import { useMemo, useRef, useState } from "react";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import {
  buildAccountOptions,
  buildCategoryOptions,
  FintechDatePicker,
  FintechSelect,
  IDRInput,
} from "@/src/components/ui/FormControls";
import { combineMerchantAndDetail } from "@/src/lib/format/category";
import { formatIDR } from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import { ROUNDING_TOLERANCE } from "@/src/modules/scan/drafts";
import { splitByCategory } from "@/src/modules/scan/split";
import type { ScanDraft, ScanFlag } from "@/src/modules/scan/types";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { SplitEditor } from "./SplitEditor";
import { pickAccountId, type SavedSummary } from "./uploadState";
import { useBatchSave } from "./useBatchSave";
import { useDuplicateIds } from "./useDuplicateIds";

const WARNINGS: Partial<Record<ScanFlag, string>> = {
  check_amount: "Check the amount. The total was hard to read.",
  check_date: "Check the date. It was missing or looks wrong.",
  foreign_currency: "This receipt is in another currency. Enter the amount in rupiah.",
  possible_transfer: "This looks like a transfer between your own accounts.",
};

export function ReceiptConfirm({
  draft,
  accounts,
  categories,
  defaultAccountId,
  onSaved,
}: {
  draft: ScanDraft;
  accounts: AccountRecord[];
  categories: CategoryRecord[];
  defaultAccountId: string;
  onSaved: (saved: SavedSummary) => void;
}) {
  const { privacyMode } = useAppPreferences();
  const [type, setType] = useState(draft.type);
  const [amount, setAmount] = useState(draft.amount ? String(draft.amount) : "");
  const [date, setDate] = useState(draft.date ?? "");
  const [accountId, setAccountId] = useState(() =>
    pickAccountId(draft.accountDigits, accounts, defaultAccountId)
  );
  const [categoryId, setCategoryId] = useState(draft.categoryId ?? "");
  const [note, setNote] = useState(() => combineMerchantAndDetail(draft.merchant, draft.note));
  const [warnings, setWarnings] = useState(() => draft.flags.filter((flag) => WARNINGS[flag]));
  const [items, setItems] = useState(draft.items);
  const [adjustment, setAdjustment] = useState(draft.adjustment);
  const [isSplit, setIsSplit] = useState(false);
  // Each part keeps its id while the sheet is open, so a retried save finds its own rows.
  const splitIdsRef = useRef(new Map<string | null, string>());
  const { save, saving, error } = useBatchSave(onSaved);

  const total = Number(amount) || 0;
  const typeCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );
  const difference = total - adjustment - items.reduce((sum, item) => sum + item.amount, 0);
  const gap = Math.abs(difference) <= ROUNDING_TOLERANCE ? 0 : difference;
  const groups = useMemo(
    () => (isSplit && gap === 0 ? splitByCategory(items, total) : []),
    [gap, isSplit, items, total]
  );
  const canSave =
    total > 0 && date !== "" && accountId !== "" && !saving && (!isSplit || groups.length > 0);

  const candidates = useMemo(
    () => (total > 0 && date ? [{ id: draft.id, type, date, amount: total }] : []),
    [date, draft.id, total, type]
  );
  const isDuplicate = (useDuplicateIds(accountId, candidates)?.length ?? 0) > 0;

  const dismiss = (...flags: ScanFlag[]) =>
    setWarnings((current) => current.filter((flag) => !flags.includes(flag)));

  function splitId(category: string | null): string {
    const id = splitIdsRef.current.get(category) ?? crypto.randomUUID();
    splitIdsRef.current.set(category, id);
    return id;
  }

  function startSplit() {
    // Items without a category of their own follow the receipt.
    setItems((current) =>
      current.map((item) => ({ ...item, categoryId: item.categoryId ?? (categoryId || null) }))
    );
    setIsSplit(true);
  }

  function handleSave() {
    if (!canSave) return;
    const parts = isSplit ? groups : [{ categoryId: categoryId || null, amount: total }];
    void save(
      parts.map((part) => ({
        id: isSplit ? splitId(part.categoryId) : draft.id,
        type,
        amount: part.amount,
        date,
        accountId,
        categoryId: part.categoryId,
        note: note.trim().slice(0, 240),
      }))
    );
  }

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto thin-scroll px-4 pb-4 pt-1 sm:px-5">
        {error && (
          <p
            role="alert"
            className="rounded-2xl px-3.5 py-2.5 text-sm font-bold leading-[1.5]"
            style={{ backgroundColor: "var(--status-danger-bg)", color: "var(--status-danger)" }}
          >
            {error}
          </p>
        )}

        <div
          role="group"
          aria-label="Transaction type"
          className="grid grid-cols-2 rounded-full p-1"
          style={{ backgroundColor: "var(--bg-subtle)" }}
        >
          {(["expense", "income"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={type === value}
              onClick={() => {
                if (value === type) return;
                setType(value);
                setCategoryId("");
                setItems((current) => current.map((item) => ({ ...item, categoryId: null })));
              }}
              className="min-h-[44px] rounded-full px-4 text-sm font-bold leading-[1.5] transition-colors"
              style={{
                backgroundColor:
                  type !== value
                    ? "transparent"
                    : value === "expense"
                      ? "var(--expense-solid)"
                      : "var(--income-solid)",
                color: type === value ? "#FFFFFF" : "var(--text-secondary)",
              }}
            >
              {value === "expense" ? "Expense" : "Income"}
            </button>
          ))}
        </div>

        <div>
          <label htmlFor="scan-amount" className="field-label">
            Amount
          </label>
          <IDRInput
            id="scan-amount"
            value={amount}
            onChange={(digits) => {
              setAmount(digits.slice(0, 12));
              dismiss("check_amount", "foreign_currency");
            }}
            tone={type}
          />
        </div>

        {(warnings.length > 0 || isDuplicate) && (
          <ul
            className="space-y-1 rounded-[14px] px-3.5 py-2.5 text-sm font-bold leading-[1.5]"
            style={{ backgroundColor: "var(--status-warning-bg)", color: "var(--status-warning)" }}
          >
            {warnings.map((flag) => (
              <li key={flag}>{WARNINGS[flag]}</li>
            ))}
            {isDuplicate && <li>You may have recorded this already.</li>}
          </ul>
        )}

        <div>
          <label htmlFor="scan-date" className="field-label">
            Date
          </label>
          <FintechDatePicker
            id="scan-date"
            ariaLabel="Transaction date"
            value={date}
            onChange={(iso) => {
              setDate(iso);
              dismiss("check_date");
            }}
          />
        </div>

        <div className={`grid grid-cols-1 gap-4 ${isSplit ? "" : "sm:grid-cols-2"}`}>
          <div className="min-w-0">
            <label htmlFor="scan-account" className="field-label">
              Account
            </label>
            <FintechSelect
              id="scan-account"
              ariaLabel="Account"
              value={accountId}
              onChange={setAccountId}
              options={buildAccountOptions(accounts, { privacyMode })}
            />
          </div>
          {!isSplit && (
            <div className="min-w-0">
              <label htmlFor="scan-category" className="field-label">
                Category
              </label>
              <FintechSelect
                id="scan-category"
                ariaLabel="Category"
                value={categoryId}
                onChange={setCategoryId}
                options={buildCategoryOptions(typeCategories, {
                  includeEmptyLabel: "Uncategorized",
                })}
              />
            </div>
          )}
        </div>

        <div>
          <label htmlFor="scan-note" className="field-label">
            Note
          </label>
          <input
            id="scan-note"
            type="text"
            maxLength={240}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Where or what for?"
            className="control-input"
          />
        </div>

        {draft.items.length > 0 && (
          <section aria-label="Items">
            <div className="flex min-h-[44px] items-center justify-between gap-3">
              <h3 className="text-sm font-bold leading-[1.5]">Items ({items.length})</h3>
              {(isSplit || items.length > 1) && (
                <button
                  type="button"
                  onClick={() => (isSplit ? setIsSplit(false) : startSplit())}
                  className="min-h-[44px] rounded-full px-3 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-focus)]"
                  style={{ color: "var(--brand-accent)" }}
                >
                  {isSplit ? "Save as one" : "Split by category"}
                </button>
              )}
            </div>
            {isSplit ? (
              <SplitEditor
                items={items}
                adjustment={adjustment}
                gap={gap}
                groups={groups}
                categories={typeCategories}
                privacyMode={privacyMode}
                onChange={setItems}
                onUseGap={() => setAdjustment(adjustment + gap)}
              />
            ) : (
              <>
              <ul
                className="soft-divide rounded-[16px] px-4"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                {items.map((item) => (
                  <li key={item.id} className="flex items-baseline justify-between gap-3 py-2.5">
                    <span className="min-w-0 truncate text-sm leading-[1.5]">{item.name}</span>
                    <span className="shrink-0 text-sm font-bold leading-[1.5] tabular-nums-idr">
                      {formatIDR(item.amount, privacyMode)}
                    </span>
                  </li>
                ))}
              </ul>
              {gap !== 0 && total > 0 && (
                <p className="pt-2 text-sm leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                  Some items may be misread. Only the amount above is saved.
                </p>
              )}
              </>
            )}
          </section>
        )}
      </div>

      <div
        className="px-4 pb-5 pt-3 sm:px-5"
        style={{ borderTop: "1px solid var(--border-subtle)" }}
      >
        <button
          type="button"
          onClick={handleSave}
          disabled={!canSave}
          className="btn-primary min-h-[48px] w-full text-base"
        >
          {saving
            ? "Saving…"
            : groups.length > 1
              ? `Save ${groups.length} transactions`
              : "Save"}
        </button>
      </div>
    </div>
  );
}
