"use client";

import { useRef, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { getTodayISO } from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { isSavingsAccount } from "@/src/components/accounts/roles";
import { useFeedback } from "@/src/components/ui/Feedback";
import {
  FieldHint,
  FintechDatePicker,
  FintechSelect,
  IDRInput,
  MoreOptions,
  buildAccountOptions,
} from "@/src/components/ui/FormControls";

export interface RecordedTransfer {
  transactionId: string;
  amount: number;
  to: AccountRecord;
}

/** The fullest account that is there to spend, and a savings account only when there is no other. */
function usualSource(accounts: readonly AccountRecord[]): string {
  const everyday = accounts.filter((a) => !isSavingsAccount(a));
  const [fullest] = [...(everyday.length > 0 ? everyday : accounts)].sort(
    (a, b) => b.currentBalance - a.currentBalance
  );
  return fullest?.id ?? "";
}

/** The only place it can go to, or nothing while there is a choice. */
function onlyOther(accounts: readonly AccountRecord[], fromId: string): string {
  const others = accounts.filter((a) => a.id !== fromId);
  return others.length === 1 ? others[0]!.id : "";
}

export function TransferForm({
  accounts,
  sourceId,
  onRecorded,
}: {
  accounts: readonly AccountRecord[];
  /** The account it was opened from, if any. */
  sourceId?: string;
  onRecorded: (transfer: RecordedTransfer) => void;
}) {
  const { privacyMode } = useAppPreferences();
  const { notify } = useFeedback();

  const [fromId, setFromId] = useState(() => sourceId ?? usualSource(accounts));
  const [toId, setToId] = useState(() => onlyOther(accounts, fromId));
  const [amount, setAmount] = useState("");
  const [fee, setFee] = useState("");
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState("");

  const [toMissing, setToMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  // State only changes after a render, too late for the second tap of a double tap.
  const submitting = useRef(false);

  function pickSource(nextId: string) {
    setFromId(nextId);
    if (nextId === toId) setToId(onlyOther(accounts, nextId));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting.current) return;
    const to = accounts.find((a) => a.id === toId);
    if (!to) {
      setToMissing(true);
      document.getElementById("tf-to")?.focus();
      return;
    }

    submitting.current = true;
    setSaving(true);
    try {
      const value = Math.round(Number(amount) || 0);
      const { transactionId } = await apiRequest<{ transactionId: string }>(
        "/api/accounts/transfer",
        {
          method: "POST",
          body: JSON.stringify({
            fromAccountId: fromId,
            toAccountId: toId,
            amount: value,
            adminFee: Math.max(0, Math.round(Number(fee) || 0)),
            date,
            note,
          }),
        }
      );
      onRecorded({ transactionId, amount: value, to });
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not record this transfer.", "error");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="tf-amount" className="field-label">
          Amount (IDR)
        </label>
        <IDRInput id="tf-amount" variant="hero" required value={amount} onChange={setAmount} />
      </div>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div>
          <label htmlFor="tf-from" className="field-label">
            From
          </label>
          <FintechSelect
            id="tf-from"
            ariaLabel="From"
            value={fromId}
            onChange={pickSource}
            options={buildAccountOptions(accounts, { privacyMode })}
            searchPlaceholder="Search accounts..."
          />
        </div>
        <div>
          <label htmlFor="tf-to" className="field-label">
            To
          </label>
          <FintechSelect
            id="tf-to"
            ariaLabel="To"
            placeholder="Choose an account"
            value={toId}
            onChange={(next) => {
              setToId(next);
              setToMissing(false);
            }}
            options={buildAccountOptions(accounts, { privacyMode, excludeId: fromId })}
            searchPlaceholder="Search accounts..."
          />
          {toMissing && <FieldHint danger>Choose where it goes.</FieldHint>}
        </div>
      </div>

      <MoreOptions id="tf-more">
        <div className="grid grid-cols-1 gap-3.5 pt-2 sm:grid-cols-2">
          <div>
            <label htmlFor="tf-fee" className="field-label">
              Transfer fee (IDR)
            </label>
            <IDRInput id="tf-fee" value={fee} onChange={setFee} />
          </div>
          <div>
            <label htmlFor="tf-date" className="field-label">
              Date
            </label>
            <FintechDatePicker id="tf-date" ariaLabel="Date" value={date} onChange={setDate} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="tf-note" className="field-label">
              Note
            </label>
            <input
              id="tf-note"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="control-input"
            />
          </div>
        </div>
      </MoreOptions>

      <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
        Transfer it in your banking app first. This updates your balances here.
      </p>
      <button type="submit" disabled={saving} className="btn-primary w-full">
        {saving ? "Recording..." : "Record Transfer"}
      </button>
    </form>
  );
}
