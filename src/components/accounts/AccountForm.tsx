"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { formatAmount } from "@/src/lib/format/currency";
import type { AccountRecord, AccountRole } from "@/src/modules/accounts/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { ROLE_LABELS } from "@/src/components/accounts/roles";
import { BANK_CATALOG, matchBankBrand } from "@/src/components/ui/BankLogos";
import { useFeedback } from "@/src/components/ui/Feedback";
import {
  CUSTOM_BANK_VALUE,
  FieldHint,
  FintechSelect,
  IDRInput,
  MoreOptions,
  buildBankOptions,
} from "@/src/components/ui/FormControls";

const ROLE_OPTIONS = (Object.entries(ROLE_LABELS) as [AccountRole, string][]).map(
  ([value, label]) => ({ value, label })
);

/** Cash and e-wallets speak for themselves. A bank account is for everyday use until told otherwise. */
function roleForBank(bankRole: AccountRole | undefined, current: AccountRole): AccountRole {
  if (bankRole === "cash" || bankRole === "ewallet") return bankRole;
  return current === "cash" || current === "ewallet" ? "operational" : current;
}

export function AccountForm({
  account,
  onSaved,
  onCancel,
}: {
  account: AccountRecord | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { privacyMode } = useAppPreferences();
  const { notify } = useFeedback();

  const [bankId, setBankId] = useState(
    account ? (matchBankBrand(account.bankName)?.id ?? CUSTOM_BANK_VALUE) : ""
  );
  const [bankName, setBankName] = useState(account?.bankName ?? "");
  const [name, setName] = useState(account?.name ?? "");
  const [accountNumber, setAccountNumber] = useState(account?.accountNumber ?? "");
  const [accountHolder, setAccountHolder] = useState(account?.accountHolder ?? "");
  const [role, setRole] = useState<AccountRole>(account?.role ?? "operational");

  // The field has no room for a minus, so a balance below zero stands behind it instead.
  const startBalance =
    account && account.currentBalance >= 0 ? String(account.currentBalance) : "";
  const [balance, setBalance] = useState(startBalance);

  const [bankMissing, setBankMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  // State only changes after a render, too late for the second tap of a double tap.
  const submitting = useRef(false);

  const bankOptions = useMemo(() => buildBankOptions(), []);
  const isCash = role === "cash";

  function pickBank(nextId: string) {
    const bank = BANK_CATALOG.find((b) => b.id === nextId);
    setBankId(nextId);
    setBankName(bank?.name ?? "");
    setRole(roleForBank(bank?.defaultRole, role));
    setBankMissing(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting.current) return;
    if (!bankId) {
      setBankMissing(true);
      document.getElementById("acc-bank")?.focus();
      return;
    }

    const amount = Math.max(0, Math.round(Number(balance) || 0));
    const corrected = balance !== "" && balance !== startBalance;
    submitting.current = true;
    setSaving(true);
    try {
      await apiRequest(account ? `/api/accounts/${account.id}` : "/api/accounts", {
        method: account ? "PATCH" : "POST",
        body: JSON.stringify({
          name,
          bankName,
          accountNumber: isCash ? "" : accountNumber,
          accountHolder: isCash ? "" : accountHolder,
          role,
          ...(account ? corrected && { currentBalance: amount } : { initialBalance: amount }),
        }),
      });
      onSaved();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save this account.", "error");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div>
          <label htmlFor="acc-bank" className="field-label">
            Bank or e-wallet
          </label>
          <FintechSelect
            id="acc-bank"
            ariaLabel="Bank or e-wallet"
            placeholder="Choose a bank or cash"
            value={bankId}
            onChange={pickBank}
            options={bankOptions}
            searchable
            searchPlaceholder="Search bank or e-wallet..."
            emptyLabel="Bank not found. Try another name."
          />
          {bankMissing && <FieldHint danger>Choose where this money is.</FieldHint>}
        </div>
        {bankId === CUSTOM_BANK_VALUE && (
          <div>
            <label htmlFor="acc-bank-name" className="field-label">
              Bank name
            </label>
            <input
              id="acc-bank-name"
              required
              minLength={2}
              maxLength={60}
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="control-input"
            />
          </div>
        )}
        <div>
          <label htmlFor="acc-name" className="field-label">
            Account name
          </label>
          <input
            id="acc-name"
            required
            minLength={2}
            maxLength={80}
            placeholder="e.g. BCA Salary"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="control-input"
          />
        </div>
        {!isCash && (
          <div>
            <label htmlFor="acc-number" className="field-label">
              Account number
            </label>
            <input
              id="acc-number"
              required={bankName.trim().toLowerCase() !== "qris"}
              minLength={4}
              maxLength={40}
              inputMode="numeric"
              autoComplete="off"
              placeholder="To copy when you need it"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              className="control-input font-mono-account"
            />
          </div>
        )}
        <div>
          <label htmlFor="acc-balance" className="field-label">
            Balance now (IDR)
          </label>
          <IDRInput
            id="acc-balance"
            placeholder={account ? formatAmount(account.currentBalance, privacyMode) : "0"}
            value={balance}
            onChange={setBalance}
          />
          {account && <FieldHint>Correct it here. Cashflow stays as it is.</FieldHint>}
        </div>
      </div>

      <MoreOptions id="acc-more">
        <div className="grid grid-cols-1 gap-3.5 pt-2 sm:grid-cols-2">
          <div>
            <label htmlFor="acc-role" className="field-label">
              Used for
            </label>
            <FintechSelect
              id="acc-role"
              ariaLabel="Used for"
              value={role}
              onChange={(next) => setRole(next as AccountRole)}
              searchable={false}
              options={ROLE_OPTIONS}
            />
          </div>
          {!isCash && (
            <div>
              <label htmlFor="acc-holder" className="field-label">
                Account holder
              </label>
              <input
                id="acc-holder"
                maxLength={80}
                placeholder="Name on the account"
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                className="control-input"
              />
            </div>
          )}
        </div>
      </MoreOptions>

      <div
        className="flex justify-end gap-2 pt-3"
        style={{ borderTop: "1px solid var(--border-subtle)" }}
      >
        <button type="button" onClick={onCancel} className="btn-secondary">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="btn-primary px-5">
          {saving ? "Saving..." : "Save Account"}
        </button>
      </div>
    </form>
  );
}
