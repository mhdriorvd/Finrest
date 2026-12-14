"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { getTodayISO } from "@/src/lib/format/currency";
import type { AccountRecord, AccountRole } from "@/src/modules/accounts/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { AnimatedIDR, GsapRevealSection } from "@/src/components/motion/GsapPrimitives";
import { AtmBankCard } from "@/src/components/ui/AtmBankCard";
import { ArchiveIcon, EditIcon, PlusIcon, TransferIcon } from "@/src/components/ui/Icons";
import { BANK_CATALOG, BankLogoMark, type BankCatalogEntry } from "@/src/components/ui/BankLogos";
import {
  FintechDatePicker,
  FintechSelect,
  FintechSwitch,
  IDRInput,
  buildAccountOptions,
} from "@/src/components/ui/FormControls";
import {
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Modal,
} from "@/src/components/ui/Primitives";

const ROLE_LABELS: Record<AccountRole, string> = {
  operational: "Checking / Salary",
  savings: "Dedicated Savings",
  emergency: "Emergency Fund",
  ewallet: "E-Wallet",
  debt_payment: "Debt Payment",
  investment: "Investment",
  cash: "Cash",
};

const BANK_GROUP_LABELS = [
  { key: "all" as const, label: "All" },
  { key: "bank" as const, label: "Banks" },
  { key: "digital" as const, label: "Digital Banks" },
  { key: "ewallet" as const, label: "E-Wallets & QRIS" },
];

const SEGMENT_PALETTE = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
];

function MoreHorizontalIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </svg>
  );
}

export default function AccountsPage() {
  const { privacyMode } = useAppPreferences();
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AccountRecord | null>(null);
  const [name, setName] = useState("");
  const [bankName, setBankName] = useState("BCA");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [role, setRole] = useState<AccountRole>("operational");
  const [initialBalance, setInitialBalance] = useState("0");
  const [color, setColor] = useState("#0066AE");
  const [bankGroupFilter, setBankGroupFilter] = useState<"all" | "bank" | "digital" | "ewallet">("all");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [transferOpen, setTransferOpen] = useState(false);
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [tfAmount, setTfAmount] = useState("");
  const [tfFee, setTfFee] = useState("0");
  const [tfDate, setTfDate] = useState(getTodayISO());
  const [tfNote, setTfNote] = useState("");
  const [tfError, setTfError] = useState<string | null>(null);
  const [tfSaving, setTfSaving] = useState(false);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ accounts: AccountRecord[] }>(
        `/api/accounts?includeArchived=${includeArchived ? "true" : "false"}`
      );
      setAccounts(data.accounts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your accounts.");
    } finally {
      setLoading(false);
    }
  }, [includeArchived]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  useEffect(() => {
    if (!openMenuId) return;
    function onPointerDown(e: MouseEvent) {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenMenuId(null);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenuId]);

  const activeAccounts = useMemo(() => accounts.filter((a) => !a.isArchived), [accounts]);
  const totalBalance = useMemo(
    () => activeAccounts.reduce((s, a) => s + a.currentBalance, 0),
    [activeAccounts]
  );

  const distributionSegments = useMemo(() => {
    const positive = activeAccounts
      .filter((a) => a.currentBalance > 0)
      .sort((a, b) => b.currentBalance - a.currentBalance);
    const sum = positive.reduce((s, a) => s + a.currentBalance, 0);
    if (sum <= 0 || positive.length === 0) return [];
    return positive.slice(0, 6).map((acc, idx) => ({
      id: acc.id,
      label: acc.name,
      bankName: acc.bankName,
      sharePct: Math.max(2, Math.round((acc.currentBalance / sum) * 100)),
      color: SEGMENT_PALETTE[idx % SEGMENT_PALETTE.length],
    }));
  }, [activeAccounts]);

  function openCreate() {
    setEditing(null);
    setName("");
    setBankName("BCA");
    setAccountNumber("");
    setAccountHolder("");
    setRole("operational");
    setInitialBalance("0");
    setColor("#0066AE");
    setBankGroupFilter("all");
    setFormError(null);
    setFormOpen(true);
  }

  function handleSelectBankPreset(entry: BankCatalogEntry) {
    setBankName(entry.name);
    setColor(entry.brandColor);
    if (!editing) {
      setRole(entry.defaultRole);
    }
  }

  function openEdit(acc: AccountRecord) {
    setOpenMenuId(null);
    setEditing(acc);
    setName(acc.name);
    setBankName(acc.bankName);
    setAccountNumber(acc.accountNumber);
    setAccountHolder(acc.accountHolder);
    setRole(acc.role);
    setInitialBalance(String(acc.initialBalance));
    setColor(acc.color);
    setFormError(null);
    setFormOpen(true);
  }

  function openTransfer(sourceId?: string) {
    setOpenMenuId(null);
    const chosenFrom = sourceId ?? activeAccounts[0]?.id ?? "";
    const chosenTo =
      activeAccounts.find((a) => a.id !== chosenFrom)?.id ?? activeAccounts[1]?.id ?? "";
    setFromId(chosenFrom);
    setToId(chosenTo);
    setTfAmount("");
    setTfFee("0");
    setTfDate(getTodayISO());
    setTfNote("");
    setTfError(null);
    setTransferOpen(true);
  }

  async function handleSaveAccount(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        name,
        bankName,
        accountNumber,
        accountHolder,
        role,
        initialBalance: Math.max(0, Math.round(Number(initialBalance) || 0)),
        color,
      };
      if (editing) {
        await apiRequest(`/api/accounts/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/api/accounts", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      setFormOpen(false);
      await loadAccounts();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save this account.");
    } finally {
      setSaving(false);
    }
  }

  async function handleArchiveToggle(acc: AccountRecord) {
    setOpenMenuId(null);
    setError(null);
    try {
      await apiRequest(`/api/accounts/${acc.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isArchived: !acc.isArchived }),
      });
      await loadAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update archive status.");
    }
  }

  async function handleTransferSubmit(e: FormEvent) {
    e.preventDefault();
    setTfError(null);
    setTfSaving(true);
    try {
      await apiRequest("/api/accounts/transfer", {
        method: "POST",
        body: JSON.stringify({
          fromAccountId: fromId,
          toAccountId: toId,
          amount: Math.round(Number(tfAmount) || 0),
          adminFee: Math.max(0, Math.round(Number(tfFee) || 0)),
          date: tfDate,
          note: tfNote,
        }),
      });
      setTransferOpen(false);
      await loadAccounts();
    } catch (err) {
      setTfError(err instanceof Error ? err.message : "Could not complete transfer.");
    } finally {
      setTfSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Compact Neo-Bank Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-[-0.025em]">Cards &amp; Accounts</h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Copy account numbers directly from any card or move funds between accounts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {activeAccounts.length >= 2 && (
            <button
              type="button"
              onClick={() => openTransfer()}
              className="btn-secondary min-h-[40px] px-3.5 text-xs sm:text-[13px]"
            >
              <TransferIcon size={16} />
              <span>Transfer</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCreate}
            className="btn-primary min-h-[40px] px-4 text-xs sm:text-[13px]"
          >
            <PlusIcon size={16} />
            <span>Add Account</span>
          </button>
        </div>
      </div>

      {/* Clean Data-First Balance Header (replaces heavy blue banner so ATM cards stand out) */}
      <section className="bento-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
              Active Account Balance
            </p>
            <p className="mt-1 text-3xl sm:text-[2.1rem] font-extrabold tracking-[-0.03em] tabular-nums-idr leading-tight">
              <AnimatedIDR value={totalBalance} privacyMode={privacyMode} />
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: "var(--bg-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              {activeAccounts.length} active {activeAccounts.length === 1 ? "account" : "accounts"}
            </span>
            <div
              className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: "var(--bg-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <label htmlFor="show-archived-accounts" className="cursor-pointer select-none">
                Show archived
              </label>
              <FintechSwitch
                id="show-archived-accounts"
                size="sm"
                checked={includeArchived}
                onChange={setIncludeArchived}
                ariaLabel="Show archived accounts"
              />
            </div>
          </div>
        </div>

        {/* Balance Share Distribution Bar across active accounts */}
        {distributionSegments.length >= 2 && (
          <div className="space-y-2 pt-1">
            <div
              className="flex h-2 w-full overflow-hidden rounded-full gap-0.5"
              style={{ backgroundColor: "var(--bg-subtle)" }}
              aria-hidden="true"
            >
              {distributionSegments.map((seg, i) => (
                <span
                  key={seg.id}
                  className={`h-full transition-all duration-500 ${
                    i === 0 ? "rounded-l-full" : ""
                  } ${i === distributionSegments.length - 1 ? "rounded-r-full" : ""}`}
                  style={{ width: `${seg.sharePct}%`, backgroundColor: seg.color }}
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] tabular-nums-idr">
              {distributionSegments.slice(0, 4).map((seg) => (
                <span
                  key={seg.id}
                  className="inline-flex items-center gap-1.5 font-medium"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate max-w-[120px]">{seg.label}</span>
                  <strong style={{ color: "var(--text-primary)" }}>{seg.sharePct}%</strong>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {error && <ErrorPanel message={error} onRetry={loadAccounts} />}
      {loading && <LoadingPanel label="Loading your accounts..." />}

      {!loading && !error && accounts.length === 0 && (
        <EmptyState
          title="No accounts yet"
          description="Add your main salary account and a dedicated savings account so cashflow tracking and Payday Split work right away."
          actionLabel="Add first account"
          onAction={openCreate}
        />
      )}

      {/* Clean Virtual ATM Cards Grid with Single Overflow Menu */}
      {!loading && accounts.length > 0 && (
        <GsapRevealSection>
          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {accounts.map((acc) => {
              const menuOpen = openMenuId === acc.id;
              return (
                <div
                  key={acc.id}
                  ref={menuOpen ? menuContainerRef : undefined}
                  className="relative"
                >
                  <AtmBankCard
                    variant="compact"
                    title={acc.name}
                    subtitle={
                      acc.linkedSavingsGoalName
                        ? `${acc.bankName} · Goal: ${acc.linkedSavingsGoalName}`
                        : `${acc.bankName}${acc.accountHolder ? ` · ${acc.accountHolder}` : ""}`
                    }
                    bankName={acc.bankName}
                    accountNumber={acc.accountNumber}
                    holderName={acc.accountHolder || acc.bankName}
                    balance={acc.currentBalance}
                    badge={acc.isArchived ? "Archived" : ROLE_LABELS[acc.role]}
                    isArchived={acc.isArchived}
                    privacyMode={privacyMode}
                    topRightExtra={
                      <button
                        type="button"
                        onClick={() => setOpenMenuId(menuOpen ? null : acc.id)}
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        aria-label={`Account actions for ${acc.name}`}
                        title="Account actions"
                        className="hero-glass-btn inline-flex h-8 w-8 items-center justify-center rounded-full"
                      >
                        <MoreHorizontalIcon size={16} />
                      </button>
                    }
                  />

                  {/* Overflow Action Menu Popover (outside GlareHover so never clipped) */}
                  {menuOpen && (
                    <div
                      role="menu"
                      aria-label={`Actions for ${acc.name}`}
                      className="absolute right-4 top-14 z-30 w-48 rounded-[14px] p-1.5"
                      style={{
                        backgroundColor: "var(--bg-surface-strong)",
                        border: "1px solid var(--border-control)",
                        boxShadow: "var(--shadow-popover)",
                      }}
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => openEdit(acc)}
                        className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-xs font-semibold transition-colors hover:bg-[var(--bg-subtle)]"
                        style={{ color: "var(--text-primary)" }}
                      >
                        <EditIcon size={14} style={{ color: "var(--text-secondary)" }} />
                        <span>Edit account</span>
                      </button>

                      {!acc.isArchived && activeAccounts.length >= 2 && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => openTransfer(acc.id)}
                          className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-xs font-semibold transition-colors hover:bg-[var(--bg-subtle)]"
                          style={{ color: "var(--text-primary)" }}
                        >
                          <TransferIcon size={14} style={{ color: "var(--text-secondary)" }} />
                          <span>Transfer from here</span>
                        </button>
                      )}

                      <div
                        className="my-1 h-px mx-2"
                        style={{ backgroundColor: "var(--border-subtle)" }}
                        role="separator"
                      />

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => void handleArchiveToggle(acc)}
                        className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-xs font-semibold transition-colors hover:bg-[var(--bg-subtle)]"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        <ArchiveIcon size={14} />
                        <span>{acc.isArchived ? "Unarchive account" : "Archive account"}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </GsapRevealSection>
      )}

      <Modal
        open={formOpen}
        title={editing ? "Edit Account" : "Add Account"}
        description="Account numbers are saved only for quick reference and one-click copying."
        onClose={() => setFormOpen(false)}
      >
        {formError && (
          <div
            role="alert"
            className="mb-4 rounded-[12px] p-3 text-sm"
            style={{ backgroundColor: "var(--status-danger-bg)", color: "var(--status-danger)" }}
          >
            {formError}
          </div>
        )}
        <form onSubmit={handleSaveAccount} className="space-y-4">
          <div>
            <label htmlFor="acc-name" className="field-label">
              Account label
            </label>
            <input
              id="acc-name"
              type="text"
              required
              placeholder="For example: BCA Salary or Jago Emergency"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="control-input"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">Choose a bank, e-wallet, or QRIS</span>
              <BankLogoMark bankName={bankName} fallbackColor={color} size="xs" />
            </div>

            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter bank type">
              {BANK_GROUP_LABELS.map((grp) => {
                const active = bankGroupFilter === grp.key;
                return (
                  <button
                    key={grp.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setBankGroupFilter(grp.key)}
                    className="rounded-full px-3 py-1 text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor: active ? "var(--brand-primary)" : "var(--bg-subtle)",
                      color: active ? "var(--brand-btn-text)" : "var(--text-secondary)",
                    }}
                  >
                    {grp.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-44 overflow-y-auto thin-scroll p-1" data-lenis-prevent>
              {BANK_CATALOG.filter(
                (entry) => bankGroupFilter === "all" || entry.group === bankGroupFilter
              ).map((entry) => {
                const selected = bankName.trim().toLowerCase() === entry.name.toLowerCase();
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectBankPreset(entry)}
                    className="flex flex-col items-center gap-1 rounded-[12px] p-2 text-center transition-colors"
                    style={{
                      backgroundColor: selected ? "var(--brand-tint)" : "var(--bg-subtle)",
                      outline: selected ? "2px solid var(--brand-primary)" : "none",
                      outlineOffset: "-2px",
                    }}
                  >
                    <BankLogoMark bankName={entry.name} size="sm" />
                    <span className="text-[11px] font-semibold leading-tight truncate w-full">
                      {entry.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="acc-bank" className="field-label">
                Bank or e-wallet name
              </label>
              <input
                id="acc-bank"
                required
                placeholder="Or type another bank name"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="control-input"
              />
            </div>
            <div>
              <label htmlFor="acc-role" className="field-label">
                Account role
              </label>
              <FintechSelect
                id="acc-role"
                ariaLabel="Account role"
                value={role}
                onChange={(v) => setRole(v as AccountRole)}
                searchable={false}
                options={(Object.entries(ROLE_LABELS) as Array<[AccountRole, string]>).map(
                  ([k, label]) => ({
                    value: k,
                    label,
                  })
                )}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="acc-number" className="field-label">
                Account number{" "}
                {role === "cash" || bankName.trim().toLowerCase() === "qris"
                  ? "(optional)"
                  : "(required)"}
              </label>
              <input
                id="acc-number"
                type="text"
                required={role !== "cash" && bankName.trim().toLowerCase() !== "qris"}
                placeholder="e.g. 8820123456"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="control-input font-mono-account"
              />
            </div>
            <div>
              <label htmlFor="acc-holder" className="field-label">
                Account holder (optional)
              </label>
              <input
                id="acc-holder"
                type="text"
                placeholder="Name on the account"
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                className="control-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="acc-balance" className="field-label">
                Starting balance (IDR)
              </label>
              <IDRInput
                id="acc-balance"
                value={initialBalance}
                onChange={setInitialBalance}
                placeholder="0"
              />
            </div>
            <div>
              <label htmlFor="acc-color" className="field-label">
                Badge color
              </label>
              <input
                id="acc-color"
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="control-input h-[44px] p-1"
              />
            </div>
          </div>

          <div
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary px-5">
              {saving ? "Saving..." : editing ? "Save changes" : "Save account"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={transferOpen}
        title="Transfer Between Accounts"
        description="Move money from one account to another without counting it as income or spending."
        onClose={() => setTransferOpen(false)}
      >
        {tfError && (
          <div
            role="alert"
            className="mb-4 rounded-[12px] p-3 text-sm"
            style={{ backgroundColor: "var(--status-danger-bg)", color: "var(--status-danger)" }}
          >
            {tfError}
          </div>
        )}
        <form onSubmit={handleTransferSubmit} className="space-y-4">
          {(() => {
            const fromAcc = activeAccounts.find((a) => a.id === fromId);
            const toAcc = activeAccounts.find((a) => a.id === toId);
            if (!fromAcc && !toAcc) return null;
            return (
              <div
                className="flex items-center justify-between gap-2 rounded-[12px] px-3.5 py-2.5 text-xs font-semibold"
                style={{ backgroundColor: "var(--bg-subtle)" }}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  {fromAcc && <BankLogoMark bankName={fromAcc.bankName} size="xs" />}
                  <span className="truncate">{fromAcc?.name ?? "Source"}</span>
                </span>
                <span style={{ color: "var(--text-secondary)" }} aria-hidden="true">
                  →
                </span>
                <span className="inline-flex items-center gap-2 min-w-0">
                  {toAcc && <BankLogoMark bankName={toAcc.bankName} size="xs" />}
                  <span className="truncate">{toAcc?.name ?? "Destination"}</span>
                </span>
              </div>
            );
          })()}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="tf-from" className="field-label">
                From account
              </label>
              <FintechSelect
                id="tf-from"
                ariaLabel="From account"
                value={fromId}
                onChange={setFromId}
                options={buildAccountOptions(activeAccounts, { privacyMode })}
                searchPlaceholder="Search source account..."
              />
            </div>
            <div>
              <label htmlFor="tf-to" className="field-label">
                To account
              </label>
              <FintechSelect
                id="tf-to"
                ariaLabel="To account"
                value={toId}
                onChange={setToId}
                options={buildAccountOptions(activeAccounts, { privacyMode })}
                searchPlaceholder="Search destination account..."
              />
            </div>
          </div>

          <div>
            <label htmlFor="tf-amount" className="field-label">
              Transfer amount (IDR)
            </label>
            <IDRInput
              id="tf-amount"
              variant="hero"
              required
              placeholder="500.000"
              value={tfAmount}
              onChange={setTfAmount}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="tf-fee" className="field-label">
                Transfer fee (optional)
              </label>
              <IDRInput
                id="tf-fee"
                value={tfFee}
                onChange={setTfFee}
                placeholder="0"
              />
            </div>
            <div>
              <label htmlFor="tf-date" className="field-label">
                Transfer date
              </label>
              <FintechDatePicker
                id="tf-date"
                ariaLabel="Transfer date"
                value={tfDate}
                onChange={setTfDate}
              />
            </div>
          </div>

          <div>
            <label htmlFor="tf-note" className="field-label">
              Note
            </label>
            <input
              id="tf-note"
              type="text"
              placeholder="e.g. Monthly savings transfer"
              value={tfNote}
              onChange={(e) => setTfNote(e.target.value)}
              className="control-input"
            />
          </div>

          <div
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setTransferOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={tfSaving} className="btn-primary px-5">
              {tfSaving ? "Recording..." : "Record transfer"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
