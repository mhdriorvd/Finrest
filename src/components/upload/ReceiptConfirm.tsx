"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import {
  buildAccountOptions,
  buildCategoryOptions,
  FintechDatePicker,
  FintechSelect,
  IDRInput,
} from "@/src/components/ui/FormControls";
import { apiRequest } from "@/src/lib/api/client";
import { combineMerchantAndDetail } from "@/src/lib/format/category";
import { formatIDR } from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { ScanDraft, ScanFlag } from "@/src/modules/scan/types";
import type { BatchRow } from "@/src/modules/transactions/batch";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { pickAccountId, type SavedSummary } from "./uploadState";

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
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);

  const total = Number(amount) || 0;
  const typeCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );
  const canSave = total > 0 && date !== "" && accountId !== "" && !saving;

  useEffect(() => {
    setIsDuplicate(false);
    if (total <= 0 || !date || !accountId) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      apiRequest<{ duplicateIds: string[] }>("/api/transactions/duplicates", {
        method: "POST",
        signal: controller.signal,
        body: JSON.stringify({ accountId, rows: [{ id: draft.id, type, date, amount: total }] }),
      })
        .then((res) => setIsDuplicate(res.duplicateIds.length > 0))
        // Only a hint: saving still works when the check fails.
        .catch(() => {});
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [accountId, date, draft.id, total, type]);

  const dismiss = (...flags: ScanFlag[]) =>
    setWarnings((current) => current.filter((flag) => !flags.includes(flag)));

  async function handleSave() {
    if (!canSave || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    const rows: BatchRow[] = [
      {
        id: draft.id,
        type,
        amount: total,
        date,
        accountId,
        categoryId: categoryId || null,
        note: note.trim().slice(0, 240),
      },
    ];
    try {
      await apiRequest("/api/transactions/batch", {
        method: "POST",
        body: JSON.stringify({ transactions: rows }),
      });
      onSaved({ count: rows.length, latestDate: date });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save. Try again.");
      setSaving(false);
      savingRef.current = false;
    }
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
            <h3 className="field-label">Items ({draft.items.length})</h3>
            <ul
              className="soft-divide rounded-[16px] px-4"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              {draft.items.map((item) => (
                <li key={item.id} className="flex items-baseline justify-between gap-3 py-2.5">
                  <span className="min-w-0 truncate text-sm leading-[1.5]">{item.name}</span>
                  <span className="shrink-0 text-sm font-bold leading-[1.5] tabular-nums-idr">
                    {formatIDR(item.amount, privacyMode)}
                  </span>
                </li>
              ))}
            </ul>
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
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}
