"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { formatAmount } from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { SavingsGoalRecord } from "@/src/modules/savings/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { BANK_CATALOG } from "@/src/components/ui/BankLogos";
import { useFeedback } from "@/src/components/ui/Feedback";
import {
  CUSTOM_BANK_VALUE,
  FintechDatePicker,
  FintechSelect,
  IDRInput,
  SwitchRow,
  buildAccountOptions,
  buildBankOptions,
} from "@/src/components/ui/FormControls";
import { ChevronDownIcon, PlusIcon } from "@/src/components/ui/Icons";

const NEW_ACCOUNT = "__new__";

/** What an emergency fund should hold, from the average of essential spending. */
export interface EmergencySuggestion {
  months: number;
  target: number;
}

function toAmount(value: string): number {
  return Math.max(0, Math.round(Number(value) || 0));
}

function Hint({ children, danger = false }: { children: string; danger?: boolean }) {
  return (
    <p
      role={danger ? "alert" : undefined}
      className="mt-1.5 text-sm font-normal leading-[1.5] tabular-nums-idr"
      style={{ color: danger ? "var(--status-danger)" : "var(--text-secondary)" }}
    >
      {children}
    </p>
  );
}

/** Adds or edits a goal. The account of a goal is chosen once, because its balance is the goal. */
export function GoalForm({
  goal,
  startAsEmergency = false,
  canBeEmergency,
  suggestion,
  freeAccounts,
  onSaved,
  onCancel,
}: {
  goal: SavingsGoalRecord | null;
  startAsEmergency?: boolean;
  /** There is one emergency fund, so only its own goal or the first one can be it. */
  canBeEmergency: boolean;
  suggestion: EmergencySuggestion | null;
  freeAccounts: readonly AccountRecord[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { privacyMode } = useAppPreferences();
  const { notify } = useFeedback();

  const [name, setName] = useState(goal?.name ?? (startAsEmergency ? "Emergency Fund" : ""));
  const [target, setTarget] = useState(
    String(goal?.targetAmount ?? (startAsEmergency && suggestion ? suggestion.target : ""))
  );
  const [emergency, setEmergency] = useState(
    goal ? goal.goalType === "emergency" : startAsEmergency
  );
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? "");
  const [monthly, setMonthly] = useState(
    goal && goal.allocationMode === "fixed" && goal.allocationValue > 0
      ? String(goal.allocationValue)
      : ""
  );
  const [priority, setPriority] = useState<SavingsGoalRecord["priority"]>(
    goal?.priority ?? "medium"
  );

  const [accountId, setAccountId] = useState(freeAccounts.length === 0 ? NEW_ACCOUNT : "");
  const [bankId, setBankId] = useState("");
  const [customBank, setCustomBank] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [balance, setBalance] = useState("");

  const [moreOpen, setMoreOpen] = useState(false);
  const [missing, setMissing] = useState<"account" | "bank" | null>(null);
  const [saving, setSaving] = useState(false);
  // State only changes after a render, too late for the second tap of a double tap.
  const submitting = useRef(false);

  const bankOptions = useMemo(() => buildBankOptions(), []);
  const accountOptions = useMemo(
    () => [
      ...buildAccountOptions(freeAccounts, { privacyMode }),
      {
        value: NEW_ACCOUNT,
        label: "New account",
        description: "One you have not added here yet",
        leading: (
          <span className="flex w-9 justify-center" style={{ color: "var(--brand-accent)" }}>
            <PlusIcon size={16} />
          </span>
        ),
      },
    ],
    [freeAccounts, privacyMode]
  );
  const addsAccount = !goal && accountId === NEW_ACCOUNT;

  function pointTo(field: "account" | "bank") {
    setMissing(field);
    document.getElementById(field === "account" ? "sg-account" : "sg-bank")?.focus();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting.current) return;
    if (!goal && !accountId) return pointTo("account");
    if (addsAccount && !bankId) return pointTo("bank");

    const bank = BANK_CATALOG.find((b) => b.id === bankId);
    const account = goal
      ? {}
      : addsAccount
        ? {
            newAccount: {
              name: name.trim(),
              bankName: bank?.name ?? customBank,
              accountNumber,
              accountHolder: "",
              initialBalance: toAmount(balance),
              ...(bank && { color: bank.brandColor }),
            },
          }
        : { accountId };

    submitting.current = true;
    setSaving(true);
    try {
      await apiRequest(goal ? `/api/savings/${goal.id}` : "/api/savings", {
        method: goal ? "PATCH" : "POST",
        body: JSON.stringify({
          name,
          goalType: emergency ? "emergency" : "general",
          targetAmount: toAmount(target),
          targetDate: targetDate || null,
          allocationMode: "fixed",
          allocationValue: toAmount(monthly),
          priority,
          ...account,
        }),
      });
      onSaved();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save this goal.", "error");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div>
          <label htmlFor="sg-name" className="field-label">
            Goal name
          </label>
          <input
            id="sg-name"
            required
            minLength={2}
            maxLength={80}
            placeholder="e.g. Home deposit"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="control-input"
          />
        </div>
        <div>
          <label htmlFor="sg-target" className="field-label">
            Target amount (IDR)
          </label>
          <IDRInput id="sg-target" required value={target} onChange={setTarget} />
          {emergency && suggestion && (
            <Hint>
              {`${suggestion.months} months of your essentials is ${formatAmount(suggestion.target, privacyMode)}.`}
            </Hint>
          )}
        </div>
      </div>

      {!goal && (
        <div className="space-y-3.5">
          {freeAccounts.length > 0 && (
            <div>
              <label htmlFor="sg-account" className="field-label">
                Saved in
              </label>
              <FintechSelect
                id="sg-account"
                ariaLabel="Saved in"
                placeholder="Choose an account"
                value={accountId}
                onChange={(next) => {
                  setAccountId(next);
                  setMissing(null);
                }}
                options={accountOptions}
                searchPlaceholder="Search accounts..."
              />
              {missing === "account" ? (
                <Hint danger>Choose the account this goal is saved in.</Hint>
              ) : (
                <Hint>Its whole balance counts as saved for this goal.</Hint>
              )}
            </div>
          )}

          {addsAccount && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="sg-bank" className="field-label">
                  {freeAccounts.length > 0 ? "Bank or e-wallet" : "Saved in"}
                </label>
                <FintechSelect
                  id="sg-bank"
                  ariaLabel="Bank or e-wallet"
                  placeholder="Choose a bank"
                  value={bankId}
                  onChange={(next) => {
                    setBankId(next);
                    setMissing(null);
                  }}
                  options={bankOptions}
                  searchable
                  searchPlaceholder="Search bank or e-wallet..."
                  emptyLabel="Bank not found. Try another name."
                />
                {missing === "bank" && <Hint danger>Choose the bank of this account.</Hint>}
              </div>
              {bankId === CUSTOM_BANK_VALUE && (
                <div>
                  <label htmlFor="sg-bank-name" className="field-label">
                    Bank name
                  </label>
                  <input
                    id="sg-bank-name"
                    required
                    minLength={2}
                    maxLength={60}
                    value={customBank}
                    onChange={(e) => setCustomBank(e.target.value)}
                    className="control-input"
                  />
                </div>
              )}
              <div>
                <label htmlFor="sg-number" className="field-label">
                  Account number
                </label>
                <input
                  id="sg-number"
                  required
                  minLength={4}
                  maxLength={40}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="To copy when you transfer"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="control-input font-mono-account"
                />
              </div>
              <div>
                <label htmlFor="sg-balance" className="field-label">
                  Already in it (IDR)
                </label>
                <IDRInput id="sg-balance" value={balance} onChange={setBalance} />
              </div>
            </div>
          )}
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          aria-controls="goal-more"
          className="flex min-h-[44px] w-full items-center justify-between gap-3 text-sm font-bold leading-[1.5]"
          style={{ color: "var(--brand-accent)" }}
        >
          More options
          <ChevronDownIcon
            size={16}
            className={`transition-transform duration-150 ${moreOpen ? "rotate-180" : ""}`}
          />
        </button>
        <div id="goal-more" hidden={!moreOpen}>
          <div className="grid grid-cols-1 gap-3.5 pt-2 sm:grid-cols-2">
            <div>
              <label htmlFor="sg-monthly" className="field-label">
                Monthly deposit (IDR)
              </label>
              <IDRInput id="sg-monthly" value={monthly} onChange={setMonthly} />
              <Hint>Shows when you reach the target.</Hint>
            </div>
            <div>
              <label htmlFor="sg-date" className="field-label">
                Target date
              </label>
              <FintechDatePicker
                id="sg-date"
                ariaLabel="Target date"
                clearable
                placeholder="No date"
                value={targetDate}
                onChange={setTargetDate}
              />
              <Hint>Shows how much a month it takes.</Hint>
            </div>
            {!emergency && (
              <div>
                <label htmlFor="sg-priority" className="field-label">
                  Priority
                </label>
                <FintechSelect
                  id="sg-priority"
                  ariaLabel="Priority"
                  value={priority}
                  onChange={(v) => setPriority(v as SavingsGoalRecord["priority"])}
                  searchable={false}
                  options={[
                    { value: "high", label: "High" },
                    { value: "medium", label: "Medium" },
                    { value: "low", label: "Low" },
                  ]}
                />
                <Hint>Payday Split gives more to a higher priority.</Hint>
              </div>
            )}
          </div>
          {canBeEmergency && (
            <div className="pt-2">
              <SwitchRow
                id="sg-emergency"
                label="Emergency fund"
                hint="It gets a share of its own in Payday Split."
                checked={emergency}
                onChange={setEmergency}
              />
            </div>
          )}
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
          {saving ? "Saving..." : "Save Goal"}
        </button>
      </div>
    </form>
  );
}
