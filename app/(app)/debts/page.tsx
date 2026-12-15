"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  compareDebtStrategies,
  type DebtStrategy,
  type InterestType,
} from "@/src/lib/finance/debt-engine";
import {
  formatIDR,
  formatMonthLabelID,
  getCurrentMonthISO,
  getTodayISO,
} from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { DebtRecord } from "@/src/modules/debts/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import {
  AnimatedIDR,
  GsapBlurStagger,
  GsapProgressBar,
} from "@/src/components/motion/GsapPrimitives";
import { MotionTabPill } from "@/src/components/motion/MotionPrimitives";
import { PlusIcon, TrashIcon } from "@/src/components/ui/Icons";
import { BankLogoMark, matchBankBrand } from "@/src/components/ui/BankLogos";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import {
  FintechDatePicker,
  FintechSelect,
  IDRInput,
  buildAccountOptions,
} from "@/src/components/ui/FormControls";
import {
  CopyAccountNumber,
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Modal,
  StatusChip,
} from "@/src/components/ui/Primitives";

const DEBT_TYPE_LABELS: Record<DebtRecord["debtType"], string> = {
  credit_card: "Credit Card",
  paylater: "PayLater",
  kta: "Personal Loan",
  kpr: "Mortgage",
  vehicle: "Vehicle Loan",
  personal: "Family / Friend Loan",
  other: "Other",
};

export default function DebtsPage() {
  const { privacyMode } = useAppPreferences();
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [extraBudget, setExtraBudget] = useState("1000000");
  const [selectedStrategy, setSelectedStrategy] = useState<DebtStrategy>("avalanche");
  const [showSchedule, setShowSchedule] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [creditor, setCreditor] = useState("");
  const [debtType, setDebtType] = useState<DebtRecord["debtType"]>("credit_card");
  const [principalAmount, setPrincipalAmount] = useState("");
  const [remainingAmount, setRemainingAmount] = useState("");
  const [annualInterestRate, setAnnualInterestRate] = useState("18");
  const [interestType, setInterestType] = useState<InterestType>("effective");
  const [minimumPayment, setMinimumPayment] = useState("");
  const [dueDay, setDueDay] = useState("15");
  const [defaultSourceAccountId, setDefaultSourceAccountId] = useState("");
  const [paymentBankName, setPaymentBankName] = useState("");
  const [paymentAccountNumber, setPaymentAccountNumber] = useState("");
  const [customPriority, setCustomPriority] = useState("1");
  const [saving, setSaving] = useState(false);

  const [payDebt, setPayDebt] = useState<DebtRecord | null>(null);
  const [paySourceId, setPaySourceId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payInterest, setPayInterest] = useState("0");
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payNote, setPayNote] = useState("");
  const [paySaving, setPaySaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [debtRes, accRes] = await Promise.all([
        apiRequest<{ debts: DebtRecord[] }>("/api/debts"),
        apiRequest<{ accounts: AccountRecord[] }>("/api/accounts"),
      ]);
      setDebts(debtRes.debts);
      setAccounts(accRes.accounts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load debt records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeDebts = useMemo(
    () => debts.filter((d) => d.status === "active" && d.remainingAmount > 0),
    [debts]
  );
  const paidOffDebts = useMemo(() => debts.filter((d) => d.status === "paid_off"), [debts]);

  const totalRemaining = activeDebts.reduce((s, d) => s + d.remainingAmount, 0);
  const totalMinimum = activeDebts.reduce((s, d) => s + d.minimumPayment, 0);
  const totalPrincipal = debts.reduce((s, d) => s + d.principalAmount, 0);
  const overallPaidPct =
    totalPrincipal > 0
      ? Math.min(100, Math.max(0, Math.round(((totalPrincipal - totalRemaining) / totalPrincipal) * 100)))
      : 0;

  const comparison = useMemo(() => {
    const extra = Math.max(0, Math.round(Number(extraBudget) || 0));
    return compareDebtStrategies(
      activeDebts.map((d) => ({
        id: d.id,
        name: d.name,
        principalAmount: d.principalAmount,
        remainingAmount: d.remainingAmount,
        annualInterestRate: d.annualInterestRate,
        interestType: d.interestType,
        minimumPayment: d.minimumPayment,
        customPriority: d.customPriority,
      })),
      extra,
      getCurrentMonthISO()
    );
  }, [activeDebts, extraBudget]);

  const activeSim =
    selectedStrategy === "snowball"
      ? comparison.snowball
      : selectedStrategy === "custom"
        ? comparison.custom
        : selectedStrategy === "minimum_only"
          ? comparison.minimumOnly
          : comparison.avalanche;

  function openCreate() {
    setName("");
    setCreditor("");
    setDebtType("credit_card");
    setPrincipalAmount("");
    setRemainingAmount("");
    setAnnualInterestRate("18");
    setInterestType("effective");
    setMinimumPayment("");
    setDueDay("15");
    setDefaultSourceAccountId(accounts[0]?.id ?? "");
    setPaymentBankName("");
    setPaymentAccountNumber("");
    setCustomPriority(String(activeDebts.length + 1));
    setFormOpen(true);
  }

  function openPayModal(debt: DebtRecord) {
    setPayDebt(debt);
    setPaySourceId(debt.defaultSourceAccountId ?? accounts[0]?.id ?? "");
    setPayAmount(String(Math.min(debt.minimumPayment, debt.remainingAmount)));
    setPayInterest("0");
    setPayDate(getTodayISO());
    setPayNote(`Payment for ${debt.name}`);
  }

  async function handleSaveDebt(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const principal = Math.round(Number(principalAmount) || 0);
      const remaining = remainingAmount ? Math.round(Number(remainingAmount)) : principal;
      await apiRequest("/api/debts", {
        method: "POST",
        body: JSON.stringify({
          name,
          creditor,
          debtType,
          principalAmount: principal,
          remainingAmount: remaining,
          annualInterestRate: interestType === "zero" ? 0 : Number(annualInterestRate) || 0,
          interestType,
          minimumPayment: Math.round(Number(minimumPayment) || 0),
          dueDay: Math.min(31, Math.max(1, Number(dueDay) || 1)),
          defaultSourceAccountId: defaultSourceAccountId || null,
          paymentBankName,
          paymentAccountNumber,
          customPriority: Math.max(1, Number(customPriority) || 1),
        }),
      });
      setFormOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save debt.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    if (!payDebt) return;
    setPaySaving(true);
    try {
      await apiRequest(`/api/debts/${payDebt.id}/pay`, {
        method: "POST",
        body: JSON.stringify({
          sourceAccountId: paySourceId,
          amount: Math.round(Number(payAmount) || 0),
          interestAmount: Math.max(0, Math.round(Number(payInterest) || 0)),
          adminFee: 0,
          date: payDate,
          note: payNote,
        }),
      });
      setPayDebt(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record debt payment.");
    } finally {
      setPaySaving(false);
    }
  }

  async function handleDeleteDebt(id: string) {
    if (!window.confirm("Delete this debt record?")) return;
    await apiRequest(`/api/debts/${id}`, { method: "DELETE" });
    await loadData();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold leading-[1.2] tracking-[-0.025em]">Debt Payoff</h1>
          <p className="text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Compare Avalanche, Snowball, and Custom Priority to minimize interest.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="btn-primary min-h-[40px] px-4 text-sm"
        >
          <PlusIcon size={16} />
          <span>Add Debt</span>
        </button>
      </div>

      {/* Clean Data-First Debt Summary Strip */}
      <section className="bento-card p-5 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <p className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
              Remaining Debt
            </p>
            <p className="mt-1 text-[28px] font-bold tracking-[-0.025em] tabular-nums-idr leading-[1.2]">
              <AnimatedIDR value={totalRemaining} privacyMode={privacyMode} />
            </p>
          </div>
          <div>
            <p className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
              Minimum / Month
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums-idr leading-[1.2]">
              <AnimatedIDR value={totalMinimum} privacyMode={privacyMode} />
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
              Debt-Free Target (Avalanche)
            </p>
            <p
              className="mt-1 text-xl font-bold leading-[1.2]"
              style={{ color: activeDebts.length === 0 ? "var(--status-success)" : "var(--brand-accent)" }}
            >
              {activeDebts.length === 0
                ? "Debt-free"
                : comparison.avalanche.debtFreeMonth
                  ? formatMonthLabelID(comparison.avalanche.debtFreeMonth)
                  : "Increase monthly payment"}
            </p>
          </div>
        </div>

        {totalPrincipal > 0 && (
          <div className="space-y-1.5 pt-1">
            <GsapProgressBar
              percent={overallPaidPct}
              barColor="var(--brand-accent)"
              heightClass="h-2"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-normal leading-[1.5] tabular-nums-idr" style={{ color: "var(--text-secondary)" }}>
              <span>Overall progress: {overallPaidPct}% paid off</span>
              <span>Original total {formatIDR(totalPrincipal, privacyMode)}</span>
            </div>
          </div>
        )}
      </section>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Simulating your debt payoff timeline..." />}

      {!loading && debts.length === 0 && (
        <EmptyState
          title="No active debts"
          description="Add any credit cards, PayLater balances, mortgages, or loans here to compare payoff order and interest savings."
          actionLabel="Add first debt"
          onAction={openCreate}
        />
      )}

      {/* Strategy Comparison with Visual Timeline Bars */}
      {!loading && activeDebts.length > 0 && (
        <section className="bento-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]">Payoff Strategy Comparison</h2>
              <p className="text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                Paid-off installments automatically roll into the next debt on your list.
              </p>
            </div>
            <div className="w-full sm:w-60">
              <label htmlFor="extra-debt-budget" className="field-label">
                Extra monthly budget (IDR)
              </label>
              <IDRInput
                id="extra-debt-budget"
                value={extraBudget}
                onChange={setExtraBudget}
                placeholder="1.000.000"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(
              [
                {
                  key: "avalanche" as const,
                  title: "Debt Avalanche",
                  subtitle: "Highest APR first",
                  sim: comparison.avalanche,
                  saved: comparison.avalancheSavingsVsMinimum,
                },
                {
                  key: "snowball" as const,
                  title: "Debt Snowball",
                  subtitle: "Smallest balance first",
                  sim: comparison.snowball,
                  saved: comparison.snowballSavingsVsMinimum,
                },
                {
                  key: "custom" as const,
                  title: "Custom Priority",
                  subtitle: "Your manual rank order",
                  sim: comparison.custom,
                  saved: {
                    interestSaved: Math.max(
                      0,
                      comparison.minimumOnly.totalInterestPaid - comparison.custom.totalInterestPaid
                    ),
                    monthsSaved: Math.max(
                      0,
                      comparison.minimumOnly.monthsToPayoff - comparison.custom.monthsToPayoff
                    ),
                  },
                },
              ]
            ).map((card) => {
              const active = selectedStrategy === card.key;
              const baselineMonths = Math.max(
                1,
                comparison.minimumOnly.monthsToPayoff,
                card.sim.monthsToPayoff
              );
              const timelineWidthPct = card.sim.debtFreeMonth
                ? Math.max(12, Math.min(100, Math.round((card.sim.monthsToPayoff / baselineMonths) * 100)))
                : 100;

              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setSelectedStrategy(card.key)}
                  className="relative text-left rounded-[16px] p-4 transition-colors"
                  style={{
                    backgroundColor: active ? "transparent" : "var(--bg-subtle)",
                    border: "1px solid transparent",
                  }}
                >
                  {active && (
                    <MotionTabPill
                      layoutId="debt-strategy-active"
                      className="absolute inset-0 rounded-[16px]"
                      style={{
                        backgroundColor: "var(--brand-tint)",
                        border: "1.5px solid var(--brand-primary)",
                      }}
                    />
                  )}
                  <div className="relative z-10 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-base leading-[1.2] block">{card.title}</span>
                        <span className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                          {card.subtitle}
                        </span>
                      </div>
                      {active && <StatusChip tone="success">Active</StatusChip>}
                    </div>

                    {/* Visual Timeline Comparison Bar vs Minimum Only */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-sm leading-[1.5] tabular-nums-idr">
                        <span className="font-bold">
                          {card.sim.debtFreeMonth
                            ? formatMonthLabelID(card.sim.debtFreeMonth)
                            : "Not paid off"}
                        </span>
                        <span className="font-normal" style={{ color: "var(--text-secondary)" }}>
                          {card.sim.debtFreeMonth ? `${card.sim.monthsToPayoff} mo` : "-"}
                        </span>
                      </div>
                      <div
                        className="h-1.5 w-full rounded-full overflow-hidden"
                        style={{ backgroundColor: "var(--bg-surface)" }}
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${timelineWidthPct}%`,
                            backgroundColor: active ? "var(--brand-primary)" : "var(--brand-accent)",
                          }}
                        />
                      </div>
                    </div>

                    <div className="space-y-0.5 text-sm leading-[1.5] tabular-nums-idr">
                      <p className="font-normal" style={{ color: "var(--text-secondary)" }}>
                        Interest:{" "}
                        <strong className="font-bold" style={{ color: "var(--text-primary)" }}>
                          {formatIDR(card.sim.totalInterestPaid, privacyMode)}
                        </strong>
                      </p>
                      <p className="font-bold" style={{ color: "var(--status-success)" }}>
                        Saves {formatIDR(card.saved.interestSaved, privacyMode)} ({card.saved.monthsSaved} mo faster)
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {activeSim.warningMessage && (
            <div
              role="alert"
              className="rounded-[12px] p-3.5 text-sm font-bold leading-[1.5]"
              style={{
                backgroundColor: "var(--status-warning-bg)",
                color: "var(--status-warning)",
              }}
            >
              {activeSim.warningMessage}
            </div>
          )}

          {activeSim.payoffOrder.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5 text-sm leading-[1.5]">
                <span className="font-bold mr-1" style={{ color: "var(--text-secondary)" }}>
                  Payoff order:
                </span>
                {activeSim.payoffOrder.map((p, idx) => (
                  <span
                    key={p.debtId}
                    className="rounded-full px-3 py-1 font-bold"
                    style={{ backgroundColor: "var(--bg-subtle)" }}
                  >
                    {idx + 1}. {p.debtName} (mo {p.paidOffMonth})
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowSchedule((v) => !v)}
                className="btn-secondary min-h-[38px] px-3.5 text-sm"
              >
                {showSchedule ? "Hide Monthly Schedule" : "View Monthly Schedule"}
              </button>
            </div>
          )}

          <AnimatePresence initial={false}>
            {showSchedule && activeSim.schedule.length > 0 && (
              <motion.div
                key="debt-schedule-table"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="overflow-x-auto rounded-[14px] border" style={{ borderColor: "var(--border-subtle)" }}>
                  <table className="w-full text-left text-sm leading-[1.5] tabular-nums-idr">
                    <thead>
                      <tr style={{ backgroundColor: "var(--bg-subtle)" }}>
                        <th className="p-3 font-bold">Month</th>
                        <th className="p-3 font-bold">Total Payment</th>
                        <th className="p-3 font-bold">Principal</th>
                        <th className="p-3 font-bold">Interest</th>
                        <th className="p-3 font-bold">Remaining</th>
                      </tr>
                    </thead>
                    <tbody className="soft-divide">
                      {activeSim.schedule.slice(0, 24).map((row) => (
                        <tr key={row.monthIndex}>
                          <td className="p-3 font-bold">{formatMonthLabelID(row.monthLabel)}</td>
                          <td className="p-3 font-normal">{formatIDR(row.totalPayment, privacyMode)}</td>
                          <td className="p-3 font-normal">{formatIDR(row.totalPrincipal, privacyMode)}</td>
                          <td className="p-3 font-normal">{formatIDR(row.totalInterest, privacyMode)}</td>
                          <td className="p-3 font-bold">{formatIDR(row.totalRemaining, privacyMode)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      )}

      {!loading && activeDebts.length > 0 && (
        <section className="space-y-3" aria-label="Active debts">
          <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]">Active Debts</h2>
          <GsapBlurStagger
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
            refreshKey={activeDebts.length}
          >
            {activeDebts.map((debt) => {
              const matchedBank =
                matchBankBrand(debt.paymentBankName || "") ||
                matchBankBrand(debt.creditor || "") ||
                matchBankBrand(debt.name || "");
              return (
                <article
                  key={debt.id}
                  className="bento-card bento-card-interactive p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      {matchedBank ? (
                        <BankLogoMark bankName={matchedBank.name} size="sm" />
                      ) : (
                        <CategoryAvatar name={debt.name} type="debt_payment" size="sm" />
                      )}
                      <div className="min-w-0">
                        <h3 className="text-base font-bold leading-[1.2] truncate">{debt.name}</h3>
                        <p className="text-sm font-normal leading-[1.5] mt-0.5 truncate" style={{ color: "var(--text-secondary)" }}>
                          {debt.creditor} · {DEBT_TYPE_LABELS[debt.debtType]} · Due day {debt.dueDay}
                        </p>
                      </div>
                    </div>
                    <StatusChip tone={debt.annualInterestRate > 12 ? "danger" : "warning"}>
                      {debt.interestType === "zero"
                        ? "0% APR"
                        : `${debt.annualInterestRate}% APR`}
                    </StatusChip>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm tabular-nums-idr">
                    <div className="rounded-[12px] p-3" style={{ backgroundColor: "var(--bg-subtle)" }}>
                      <span className="text-sm font-normal leading-[1.5] block" style={{ color: "var(--text-secondary)" }}>
                        Remaining principal
                      </span>
                      <p className="mt-0.5 text-base sm:text-xl font-bold leading-[1.2]">
                        {formatIDR(debt.remainingAmount, privacyMode)}
                      </p>
                    </div>
                    <div className="rounded-[12px] p-3" style={{ backgroundColor: "var(--bg-subtle)" }}>
                      <span className="text-sm font-normal leading-[1.5] block" style={{ color: "var(--text-secondary)" }}>
                        Minimum payment
                      </span>
                      <p className="mt-0.5 text-base sm:text-xl font-bold leading-[1.2]">
                        {formatIDR(debt.minimumPayment, privacyMode)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <GsapProgressBar percent={debt.progressPercent} heightClass="h-2" />
                    <div className="flex justify-between text-sm font-normal leading-[1.5] tabular-nums-idr" style={{ color: "var(--text-secondary)" }}>
                      <span>{debt.progressPercent}% paid off</span>
                      <span>of {formatIDR(debt.principalAmount, privacyMode)}</span>
                    </div>
                  </div>

                  {debt.paymentAccountNumber && (
                    <div
                      className="rounded-[12px] px-3.5 py-2.5"
                      style={{ backgroundColor: "var(--bg-subtle)" }}
                    >
                      <p className="text-sm mb-1 font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                        Payment VA / Account
                      </p>
                      <CopyAccountNumber
                        accountNumber={debt.paymentAccountNumber}
                        bankName={debt.paymentBankName || debt.creditor}
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openPayModal(debt)}
                      disabled={accounts.length === 0}
                      className="btn-primary flex-1 text-sm"
                    >
                      Record Payment
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDebt(debt.id)}
                      aria-label={`Delete debt ${debt.name}`}
                      title="Delete debt"
                      className="btn-icon-danger h-11 w-11"
                    >
                      <TrashIcon size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
          </GsapBlurStagger>
        </section>
      )}

      {paidOffDebts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]" style={{ color: "var(--text-secondary)" }}>
            Paid Off ({paidOffDebts.length})
          </h2>
          <div className="neo-list-group">
            <ul className="soft-divide">
              {paidOffDebts.map((debt) => {
                const matchedBank =
                  matchBankBrand(debt.paymentBankName || "") ||
                  matchBankBrand(debt.creditor || "") ||
                  matchBankBrand(debt.name || "");
                return (
                  <li key={debt.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {matchedBank ? (
                        <BankLogoMark bankName={matchedBank.name} size="sm" />
                      ) : (
                        <CategoryAvatar name={debt.name} type="debt_payment" size="sm" />
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-base leading-[1.2] truncate">{debt.name}</p>
                        <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                          Original principal {formatIDR(debt.principalAmount, privacyMode)}
                        </p>
                      </div>
                    </div>
                    <StatusChip tone="success">Paid off</StatusChip>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      <Modal
        open={formOpen}
        title="Add New Debt"
        description="Include interest details and the payment VA or account number so payoff math and Payday Split stay accurate."
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSaveDebt} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="d-name" className="field-label">
                Debt name
              </label>
              <input
                id="d-name"
                required
                placeholder="e.g. BCA Credit Card"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="control-input"
              />
            </div>
            <div>
              <label htmlFor="d-creditor" className="field-label">
                Lender / Bank
              </label>
              <input
                id="d-creditor"
                required
                placeholder="e.g. BCA / Kredivo / Family"
                value={creditor}
                onChange={(e) => setCreditor(e.target.value)}
                className="control-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="d-type" className="field-label">
                Debt type
              </label>
              <FintechSelect
                id="d-type"
                ariaLabel="Debt type"
                value={debtType}
                onChange={(v) => setDebtType(v as DebtRecord["debtType"])}
                searchable={false}
                options={(Object.entries(DEBT_TYPE_LABELS) as Array<[DebtRecord["debtType"], string]>).map(
                  ([k, label]) => ({
                    value: k,
                    label,
                  })
                )}
              />
            </div>
            <div>
              <label htmlFor="d-int-type" className="field-label">
                Interest type
              </label>
              <FintechSelect
                id="d-int-type"
                ariaLabel="Interest type"
                value={interestType}
                onChange={(v) => setInterestType(v as InterestType)}
                searchable={false}
                options={[
                  { value: "effective", label: "Effective / Reducing" },
                  { value: "flat", label: "Flat" },
                  { value: "zero", label: "0% Interest" },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="d-principal" className="field-label">
                Original principal (IDR)
              </label>
              <IDRInput
                id="d-principal"
                required
                placeholder="5.000.000"
                value={principalAmount}
                onChange={setPrincipalAmount}
              />
            </div>
            <div>
              <label htmlFor="d-remaining" className="field-label">
                Current remaining balance (IDR)
              </label>
              <IDRInput
                id="d-remaining"
                placeholder="Defaults to original principal"
                value={remainingAmount}
                onChange={setRemainingAmount}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="d-rate" className="field-label">
                Interest rate (% APR)
              </label>
              <input
                id="d-rate"
                type="number"
                step="0.1"
                min={0}
                disabled={interestType === "zero"}
                value={interestType === "zero" ? "0" : annualInterestRate}
                onChange={(e) => setAnnualInterestRate(e.target.value)}
                className="control-input tabular-nums-idr"
              />
            </div>
            <div>
              <label htmlFor="d-min" className="field-label">
                Min. payment / mo
              </label>
              <IDRInput
                id="d-min"
                required
                placeholder="500.000"
                value={minimumPayment}
                onChange={setMinimumPayment}
              />
            </div>
            <div>
              <label htmlFor="d-due" className="field-label">
                Due day
              </label>
              <input
                id="d-due"
                type="number"
                min={1}
                max={31}
                required
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="control-input tabular-nums-idr"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="d-va-bank" className="field-label">
                Destination bank (optional)
              </label>
              <input
                id="d-va-bank"
                placeholder="e.g. BCA VA"
                value={paymentBankName}
                onChange={(e) => setPaymentBankName(e.target.value)}
                className="control-input"
              />
            </div>
            <div>
              <label htmlFor="d-va-num" className="field-label">
                Payment VA / account number
              </label>
              <input
                id="d-va-num"
                placeholder="VA number for quick copy"
                value={paymentAccountNumber}
                onChange={(e) => setPaymentAccountNumber(e.target.value)}
                className="control-input font-mono-account"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="d-source" className="field-label">
                Default payment account
              </label>
              <FintechSelect
                id="d-source"
                ariaLabel="Default payment account"
                value={defaultSourceAccountId}
                onChange={setDefaultSourceAccountId}
                options={buildAccountOptions(accounts, {
                  privacyMode,
                  includeAllLabel: "Choose later",
                })}
                searchPlaceholder="Search accounts..."
              />
            </div>
            <div>
              <label htmlFor="d-prio" className="field-label">
                Custom priority rank
              </label>
              <input
                id="d-prio"
                type="number"
                min={1}
                value={customPriority}
                onChange={(e) => setCustomPriority(e.target.value)}
                className="control-input tabular-nums-idr"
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
              {saving ? "Saving..." : "Save Debt"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(payDebt)}
        title={`Record Payment: ${payDebt?.name ?? ""}`}
        description="Your source account balance and remaining debt balance will both update."
        onClose={() => setPayDebt(null)}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label htmlFor="pay-src" className="field-label">
              Pay from account
            </label>
            <FintechSelect
              id="pay-src"
              ariaLabel="Pay from account"
              value={paySourceId}
              onChange={setPaySourceId}
              options={buildAccountOptions(accounts, { privacyMode })}
              searchPlaceholder="Search source account..."
            />
          </div>
          <div>
            <label htmlFor="pay-amt" className="field-label">
              Payment amount (IDR)
            </label>
            <IDRInput
              id="pay-amt"
              variant="hero"
              tone="expense"
              required
              placeholder="800.000"
              value={payAmount}
              onChange={setPayAmount}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="pay-int" className="field-label">
                Interest portion (optional)
              </label>
              <IDRInput
                id="pay-int"
                value={payInterest}
                onChange={setPayInterest}
                placeholder="0"
              />
            </div>
            <div>
              <label htmlFor="pay-date" className="field-label">
                Payment date
              </label>
              <FintechDatePicker
                id="pay-date"
                ariaLabel="Payment date"
                value={payDate}
                onChange={setPayDate}
              />
            </div>
          </div>
          <div>
            <label htmlFor="pay-note" className="field-label">
              Note
            </label>
            <input
              id="pay-note"
              value={payNote}
              placeholder="e.g. Monthly installment"
              onChange={(e) => setPayNote(e.target.value)}
              className="control-input"
            />
          </div>
          <div
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setPayDebt(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={paySaving} className="btn-expense px-5">
              {paySaving ? "Recording..." : "Confirm Payment"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
