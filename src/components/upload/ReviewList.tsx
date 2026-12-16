"use client";

import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import {
  buildAccountOptions,
  buildCategoryOptions,
  FintechDatePicker,
  FintechSelect,
  IDRInput,
} from "@/src/components/ui/FormControls";
import { CheckIcon, ChevronDownIcon } from "@/src/components/ui/Icons";
import { formatShortCategory } from "@/src/lib/format/category";
import { formatDateID, formatIDR } from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { ScanDraft, ScanFlag, ScanResult } from "@/src/modules/scan/types";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import {
  applyDuplicates,
  editRow,
  isRowValid,
  setSelected,
  summarize,
  toReviewRows,
  type ReviewRow,
} from "./reviewState";
import { pickAccountId, type SavedSummary } from "./uploadState";
import { useBatchSave } from "./useBatchSave";
import { useDuplicateIds } from "./useDuplicateIds";

const FLAG_LABELS: Partial<Record<ScanFlag, string>> = {
  check_amount: "Check amount",
  check_date: "Check date",
  needs_check: "Check details",
  possible_transfer: "Possible transfer",
  foreign_currency: "Enter the amount in rupiah",
  possible_duplicate: "Possible duplicate",
};

type Filter = "all" | "check" | "duplicates";
type RowPatch = Parameters<typeof editRow>[2];

const needsCheck = (row: ReviewRow) => row.flags.some((flag) => flag !== "possible_duplicate");
const isDuplicate = (row: ReviewRow) => row.flags.includes("possible_duplicate");

export function ReviewList({
  result,
  accounts,
  categories,
  defaultAccountId,
  onSaved,
}: {
  result: ScanResult;
  accounts: AccountRecord[];
  categories: CategoryRecord[];
  defaultAccountId: string;
  onSaved: (saved: SavedSummary) => void;
}) {
  const { privacyMode } = useAppPreferences();
  const [rows, setRows] = useState(() => toReviewRows(result.drafts));
  const [accountId, setAccountId] = useState(() =>
    pickAccountId(
      result.drafts.find((d) => d.accountDigits)?.accountDigits ?? null,
      accounts,
      defaultAccountId
    )
  );
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const { save, saving, error } = useBatchSave(onSaved);

  const candidates = useMemo(
    () =>
      rows
        .filter(isRowValid)
        .map(({ id, type, date, amount }) => ({ id, type, date: date!, amount: amount! })),
    [rows]
  );
  const duplicateIds = useDuplicateIds(accountId, candidates);
  useEffect(() => {
    if (duplicateIds) setRows((current) => applyDuplicates(current, duplicateIds));
  }, [duplicateIds]);

  const counts = {
    all: rows.length,
    check: rows.filter(needsCheck).length,
    duplicates: rows.filter(isDuplicate).length,
  };
  const visible = rows.filter(
    (row) =>
      // A row being corrected stays in view even when it no longer matches the filter.
      filter === "all" ||
      row.id === openId ||
      (filter === "check" ? needsCheck(row) : isDuplicate(row))
  );
  const selectable = visible.filter(isRowValid);
  const allSelected = selectable.length > 0 && selectable.every((row) => row.selected);
  const summary = summarize(rows);

  const categoryNames = useMemo(
    () => new Map(categories.map((c) => [c.id, formatShortCategory(c.name)])),
    [categories]
  );
  const toggle = useCallback((id: string, selected: boolean) => {
    setRows((current) => setSelected(current, new Set([id]), selected));
  }, []);
  const toggleOpen = useCallback((id: string) => {
    setOpenId((current) => (current === id ? null : id));
  }, []);
  const edit = useCallback((id: string, patch: RowPatch) => {
    setRows((current) => editRow(current, id, patch));
  }, []);

  function handleSave() {
    void save(
      rows.filter((row) => row.selected).map((row) => ({
        id: row.id,
        type: row.type,
        amount: row.amount!,
        date: row.date!,
        accountId,
        categoryId: row.categoryId,
        note: row.note.trim(),
      }))
    );
  }

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto thin-scroll px-4 pb-4 pt-1 sm:px-5">
        {error && (
          <p
            role="alert"
            className="rounded-2xl px-3.5 py-2.5 text-sm font-bold leading-[1.5]"
            style={{ backgroundColor: "var(--status-danger-bg)", color: "var(--status-danger)" }}
          >
            {error}
          </p>
        )}
        {result.balanceMismatch && (
          <p
            className="rounded-[14px] px-3.5 py-2.5 text-sm font-bold leading-[1.5]"
            style={{ backgroundColor: "var(--status-warning-bg)", color: "var(--status-warning)" }}
          >
            Totals don&apos;t match the statement balance. Some rows may be missing.
          </p>
        )}

        <div>
          <label htmlFor="review-account" className="field-label">
            Account
          </label>
          <FintechSelect
            id="review-account"
            ariaLabel="Account for all transactions"
            value={accountId}
            onChange={setAccountId}
            options={buildAccountOptions(accounts, { privacyMode })}
          />
        </div>

        <div role="group" aria-label="Filter rows" className="flex flex-wrap gap-2">
          {(
            [
              ["all", "All"],
              ["check", "Needs check"],
              ["duplicates", "Duplicates"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className="min-h-[44px] rounded-full px-3.5 text-sm font-bold leading-[1.5] transition-colors"
              style={{
                backgroundColor: filter === value ? "var(--brand-tint)" : "var(--bg-subtle)",
                color: filter === value ? "var(--brand-text-on-tint)" : "var(--text-secondary)",
              }}
            >
              {label} {counts[value]}
            </button>
          ))}
        </div>

        {selectable.length > 0 && (
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 px-3 text-sm font-bold">
            <RowCheckbox
              checked={allSelected}
              label="Select all shown"
              onChange={(checked) =>
                setRows((current) =>
                  setSelected(current, new Set(selectable.map((row) => row.id)), checked)
                )
              }
            />
            Select all shown
          </label>
        )}

        {visible.length === 0 ? (
          <p
            className="py-6 text-center text-base leading-[1.5]"
            style={{ color: "var(--text-secondary)" }}
          >
            Nothing here.
          </p>
        ) : (
          <ul
            className="soft-divide rounded-[16px]"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            {visible.map((row) => (
              <ReviewItem
                key={row.id}
                row={row}
                isOpen={row.id === openId}
                categories={categories}
                categoryName={row.categoryId ? (categoryNames.get(row.categoryId) ?? "") : ""}
                privacyMode={privacyMode}
                onToggle={toggle}
                onToggleOpen={toggleOpen}
                onEdit={edit}
              />
            ))}
          </ul>
        )}
      </div>

      <div
        className="space-y-3 px-4 pb-5 pt-3 sm:px-5"
        style={{ borderTop: "1px solid var(--border-subtle)" }}
      >
        <dl className="flex flex-wrap justify-between gap-x-4 text-sm font-bold leading-[1.5]">
          <div className="flex gap-1.5">
            <dt style={{ color: "var(--text-secondary)" }}>Out</dt>
            <dd className="tabular-nums-idr">{formatIDR(summary.expense, privacyMode)}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt style={{ color: "var(--text-secondary)" }}>In</dt>
            <dd className="tabular-nums-idr">{formatIDR(summary.income, privacyMode)}</dd>
          </div>
        </dl>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || summary.count === 0 || !accountId}
          className="btn-primary min-h-[48px] w-full text-base"
        >
          {saving
            ? "Saving…"
            : `Save ${summary.count} ${summary.count === 1 ? "transaction" : "transactions"}`}
        </button>
      </div>
    </div>
  );
}

function RowCheckbox({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <span className="relative inline-flex h-6 w-6 shrink-0">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => onChange(e.target.checked)}
        className="peer h-6 w-6 cursor-pointer appearance-none rounded-[7px] border-2 border-[var(--border-control)] checked:border-[#0077B6] checked:bg-[#0077B6] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-focus)]"
      />
      <CheckIcon
        size={16}
        strokeWidth={3}
        className="pointer-events-none absolute left-1 top-1 hidden text-white peer-checked:block"
      />
    </span>
  );
}

const ReviewItem = memo(function ReviewItem({
  row,
  isOpen,
  categories,
  categoryName,
  privacyMode,
  onToggle,
  onToggleOpen,
  onEdit,
}: {
  row: ReviewRow;
  isOpen: boolean;
  categories: CategoryRecord[];
  categoryName: string;
  privacyMode: boolean;
  onToggle: (id: string, selected: boolean) => void;
  onToggleOpen: (id: string) => void;
  onEdit: (id: string, patch: RowPatch) => void;
}) {
  const title = row.note || "No description";
  const warnings = row.flags.map((flag) => FLAG_LABELS[flag]).filter(Boolean);
  return (
    <li style={{ contentVisibility: isOpen ? "visible" : "auto", containIntrinsicSize: "auto 68px" }}>
      <div className="flex items-center">
        <label className="flex min-h-[64px] shrink-0 cursor-pointer items-center pl-3 pr-1">
          <RowCheckbox
            checked={row.selected}
            disabled={!isRowValid(row)}
            label={`Save ${title}`}
            onChange={(checked) => onToggle(row.id, checked)}
          />
        </label>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-label={`Edit ${title}`}
          onClick={() => onToggleOpen(row.id)}
          className="@container flex min-h-[64px] min-w-0 flex-1 items-center gap-2 rounded-[14px] px-2 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-focus)]"
        >
          <span className="min-w-0 flex-1">
            <span className="block max-w-[55cqw] truncate text-base font-bold leading-[1.5]">{title}</span>
            <span
              className="block truncate text-sm leading-[1.5]"
              style={{ color: "var(--text-secondary)" }}
            >
              {row.date ? formatDateID(row.date) : "No date"} · {categoryName || "Uncategorized"}
            </span>
            {warnings.length > 0 && (
              <span
                className="block text-sm font-bold leading-[1.5]"
                style={{ color: "var(--status-warning)" }}
              >
                {warnings.join(", ")}
              </span>
            )}
          </span>
          <span
            className="shrink-0 text-sm font-bold leading-[1.5] tabular-nums-idr"
            style={{ color: row.type === "income" ? "var(--money-income)" : "var(--text-primary)" }}
          >
            {row.amount === null
              ? "–"
              : `${row.type === "income" ? "+" : "−"}${formatIDR(row.amount, privacyMode)}`}
          </span>
          <ChevronDownIcon
            size={16}
            className={`shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </button>
      </div>
      {isOpen && <RowEditor row={row} categories={categories} onEdit={onEdit} />}
    </li>
  );
});

function RowEditor({
  row,
  categories,
  onEdit,
}: {
  row: ScanDraft;
  categories: CategoryRecord[];
  onEdit: (id: string, patch: RowPatch) => void;
}) {
  const id = row.id;
  return (
    <div className="space-y-3 px-3 pb-4 pt-1">
      <div
        role="group"
        aria-label="Transaction type"
        className="grid grid-cols-2 rounded-full p-1"
        style={{ backgroundColor: "var(--bg-subtle)" }}
      >
        {(["expense", "income"] as const).map((type) => (
          <button
            key={type}
            type="button"
            aria-pressed={row.type === type}
            onClick={() => onEdit(id, { type })}
            className="min-h-[44px] rounded-full text-sm font-bold"
            style={{
              backgroundColor: row.type === type ? `var(--${type}-solid)` : "transparent",
              color: row.type === type ? "#FFFFFF" : "var(--text-secondary)",
            }}
          >
            {type === "expense" ? "Expense" : "Income"}
          </button>
        ))}
      </div>
      <div>
        <label htmlFor={`${id}-amount`} className="field-label">
          Amount
        </label>
        <IDRInput
          id={`${id}-amount`}
          value={row.amount ? String(row.amount) : ""}
          onChange={(digits) => onEdit(id, { amount: Number(digits.slice(0, 12)) || null })}
          tone={row.type}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor={`${id}-date`} className="field-label">
            Date
          </label>
          <FintechDatePicker
            id={`${id}-date`}
            ariaLabel="Transaction date"
            value={row.date ?? ""}
            onChange={(date) => onEdit(id, { date })}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor={`${id}-category`} className="field-label">
            Category
          </label>
          <FintechSelect
            id={`${id}-category`}
            ariaLabel="Category"
            value={row.categoryId ?? ""}
            onChange={(categoryId) => onEdit(id, { categoryId: categoryId || null })}
            options={buildCategoryOptions(
              categories.filter((c) => c.type === row.type),
              { includeEmptyLabel: "Uncategorized" }
            )}
          />
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-note`} className="field-label">
          Note
        </label>
        <input
          id={`${id}-note`}
          type="text"
          maxLength={240}
          value={row.note}
          onChange={(e) => onEdit(id, { note: e.target.value })}
          className="control-input"
        />
      </div>
    </div>
  );
}
