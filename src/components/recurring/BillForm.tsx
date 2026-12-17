"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import type { Frequency } from "@/src/lib/finance/due-dates";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { BillRecord } from "@/src/modules/recurring/service";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { useFeedback } from "@/src/components/ui/Feedback";
import {
  FintechDatePicker,
  FintechSelect,
  IDRInput,
  SegmentedControl,
  buildAccountOptions,
  buildCategoryOptions,
} from "@/src/components/ui/FormControls";

type BillType = "expense" | "income";

const FREQUENCY_OPTIONS: { value: Frequency; label: string }[] = [
  { value: "monthly", label: "Every month" },
  { value: "weekly", label: "Every week" },
  { value: "yearly", label: "Every year" },
];

function Hint({ children, danger = false }: { children: string; danger?: boolean }) {
  return (
    <p
      role={danger ? "alert" : undefined}
      className="mt-1.5 text-sm font-normal leading-[1.5]"
      style={{ color: danger ? "var(--status-danger)" : "var(--text-secondary)" }}
    >
      {children}
    </p>
  );
}

/** Adds or edits something that comes back: a bill, or income such as a salary. */
export function BillForm({
  bill,
  accounts,
  categories,
  onSaved,
  onCancel,
}: {
  bill: BillRecord | null;
  accounts: readonly AccountRecord[];
  categories: readonly CategoryRecord[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { privacyMode } = useAppPreferences();
  const { notify } = useFeedback();

  const [type, setType] = useState<BillType>(bill?.type === "income" ? "income" : "expense");
  const [title, setTitle] = useState(bill?.title ?? "");
  const [amount, setAmount] = useState(bill ? String(bill.amount) : "");
  const [dueDate, setDueDate] = useState(bill?.dueDate ?? "");
  const [frequency, setFrequency] = useState<Frequency>(bill?.frequency ?? "monthly");
  const [accountId, setAccountId] = useState(
    bill?.accountId ?? (accounts.length === 1 ? accounts[0]!.id : "")
  );
  const [categoryId, setCategoryId] = useState(bill?.categoryId ?? "");

  const [missing, setMissing] = useState<"date" | "account" | null>(null);
  const [saving, setSaving] = useState(false);
  // State only changes after a render, too late for the second tap of a double tap.
  const submitting = useRef(false);

  const income = type === "income";
  const accountLabel = income ? "Paid into" : "Paid from";
  const accountOptions = useMemo(
    () => buildAccountOptions(accounts, { privacyMode }),
    [accounts, privacyMode]
  );
  const categoryOptions = useMemo(
    () => buildCategoryOptions(categories.filter((c) => c.type === type)),
    [categories, type]
  );

  function pointTo(field: "date" | "account") {
    setMissing(field);
    document.getElementById(field === "date" ? "bill-date" : "bill-account")?.focus();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting.current) return;
    if (!dueDate) return pointTo("date");
    if (!accountId) return pointTo("account");

    submitting.current = true;
    setSaving(true);
    try {
      await apiRequest(bill ? `/api/recurring/${bill.sourceId}` : "/api/recurring", {
        method: bill ? "PATCH" : "POST",
        body: JSON.stringify({
          title,
          type,
          amount: Math.round(Number(amount) || 0),
          accountId,
          categoryId: categoryId || null,
          frequency,
          nextRunDate: dueDate,
        }),
      });
      onSaved();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save this schedule.", "error");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <SegmentedControl
        layoutId="bill-type-tab"
        value={type}
        onChange={(next) => {
          setType(next);
          setCategoryId("");
        }}
        options={[
          { value: "expense", label: "Expense", tone: "expense" },
          { value: "income", label: "Income", tone: "income" },
        ]}
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div>
          <label htmlFor="bill-name" className="field-label">
            Name
          </label>
          <input
            id="bill-name"
            required
            minLength={2}
            maxLength={100}
            placeholder={income ? "e.g. Salary" : "e.g. Home internet"}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="control-input"
          />
        </div>
        <div>
          <label htmlFor="bill-amount" className="field-label">
            Amount (IDR)
          </label>
          <IDRInput id="bill-amount" required value={amount} onChange={setAmount} />
          <Hint>You can edit it when recording.</Hint>
        </div>
        <div>
          <label htmlFor="bill-date" className="field-label">
            {income ? "Next date" : "Next due date"}
          </label>
          <FintechDatePicker
            id="bill-date"
            ariaLabel={income ? "Next date" : "Next due date"}
            placeholder="Choose a date"
            value={dueDate}
            onChange={(next) => {
              setDueDate(next);
              setMissing(null);
            }}
          />
          {missing === "date" && <Hint danger>Choose the next date.</Hint>}
        </div>
        <div>
          <label htmlFor="bill-frequency" className="field-label">
            Repeats
          </label>
          <FintechSelect
            id="bill-frequency"
            ariaLabel="Repeats"
            value={frequency}
            onChange={(v) => setFrequency(v as Frequency)}
            searchable={false}
            options={FREQUENCY_OPTIONS}
          />
        </div>
        <div>
          <label htmlFor="bill-account" className="field-label">
            {accountLabel}
          </label>
          <FintechSelect
            id="bill-account"
            ariaLabel={accountLabel}
            placeholder="Choose an account"
            value={accountId}
            onChange={(next) => {
              setAccountId(next);
              setMissing(null);
            }}
            options={accountOptions}
            searchPlaceholder="Search accounts..."
            emptyLabel="No accounts yet"
          />
          {accounts.length === 0 ? (
            <Hint danger={missing === "account"}>Add one in Cards &amp; Accounts first.</Hint>
          ) : (
            missing === "account" && <Hint danger>Choose an account.</Hint>
          )}
        </div>
        <div>
          <label htmlFor="bill-category" className="field-label">
            Category
          </label>
          <FintechSelect
            id="bill-category"
            ariaLabel="Category"
            placeholder="Choose later"
            clearable
            value={categoryId}
            onChange={setCategoryId}
            options={categoryOptions}
            searchPlaceholder="Search categories..."
          />
        </div>
      </div>

      <div
        className="flex justify-end gap-2 pt-3"
        style={{ borderTop: "1px solid var(--border-subtle)" }}
      >
        <button type="button" onClick={onCancel} className="btn-secondary">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="btn-primary px-5">
          {saving ? "Saving..." : "Save Schedule"}
        </button>
      </div>
    </form>
  );
}
