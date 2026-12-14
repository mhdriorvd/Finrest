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
  GsapProgressBar,
  GsapRevealSection,
} from "@/src/components/motion/GsapPrimitives";
import { MotionTabPill } from "@/src/components/motion/MotionPrimitives";
import { BorderGlow, GlareHover, ShinyText, SpotlightCard } from "@/src/components/reactbits";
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
  const { theme, privacyMode } = useAppPreferences();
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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Debt Payoff Strategy</h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            Compare Avalanche, Snowball, and Custom Priority to see which order saves the most interest.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary rounded-full px-5">
          <PlusIcon size={17} />
          <span>Add Debt</span>
        </button>
      </div>

      <GlareHover
        className="hero-navy-card rounded-[26px] p-6 sm:p-7"
        glareColor="#90e0ef"
        glareOpacity={0.2}
        variant="sheen"
        mode="hover"
        transitionDuration={750}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <p className="text-xs font-semibold text-white/80">Total Remaining Debt</p>
            <p className="mt-1 text-2xl sm:text-3xl font-extrabold tabular-nums-idr">
              <AnimatedIDR value={totalRemaining} privacyMode={privacyMode} />
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-white/80">Minimum Payments / Month</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums-idr">
              <AnimatedIDR value={totalMinimum} privacyMode={privacyMode} />
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-white/80">Debt-Free Target (Avalanche)</p>
            <p className="mt-1 text-2xl font-extrabold">
              {activeDebts.length === 0 ? (
                <ShinyText text="Debt-free" color="#90e0ef" shineColor="#ffffff" speed={2.5} delay={1.8} />
              ) : comparison.avalanche.debtFreeMonth ? (
                formatMonthLabelID(comparison.avalanche.debtFreeMonth)
              ) : (
                "Increase monthly payment"
              )}
            </p>
          </div>
        </div>
      </GlareHover>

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

      {!loading && activeDebts.length > 0 && (
        <BorderGlow
          borderRadius={24}
          isLight={theme === "light"}
          backgroundColor={theme === "dark" ? "#0b172a" : "#ffffff"}
          colors={["#023e8a", "#0096c7", "#90e0ef"]}
          glowColor="195 100 45"
          glowIntensity={theme === "dark" ? 0.72 : 0.36}
          fillOpacity={theme === "dark" ? 0.18 : 0.1}
          contentClassName="p-5 sm:p-6 space-y-5"
          animated
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold">Payoff Strategy Comparison</h2>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                Once one debt is paid off, its monthly payment rolls into the next debt on the list.
              </p>
            </div>
            <div className="w-full sm:w-64">
              <label htmlFor="extra-debt-budget" className="block text-xs font-semibold mb-1">
                Extra monthly budget for debt (IDR)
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
                  subtitle: "Highest APR first to pay the least interest",
                  sim: comparison.avalanche,
                  saved: comparison.avalancheSavingsVsMinimum,
                },
                {
                  key: "snowball" as const,
                  title: "Debt Snowball",
                  subtitle: "Smallest balance first for quicker milestones",
                  sim: comparison.snowball,
                  saved: comparison.snowballSavingsVsMinimum,
                },
                {
                  key: "custom" as const,
                  title: "Custom Priority",
                  subtitle: "Follow your own priority numbers",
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
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setSelectedStrategy(card.key)}
                  className="relative text-left rounded-[20px] p-4 sm:p-5 transition-colors"
                  style={{
                    backgroundColor: active ? "transparent" : "var(--bg-subtle)",
                    border: "1px solid transparent",
                  }}
                >
                  {active && (
                    <MotionTabPill
                      layoutId="debt-strategy-active"
                      className="absolute inset-0 rounded-[20px]"
                      style={{
                        backgroundColor: "var(--brand-tint)",
                        border: "2px solid var(--brand-primary)",
                      }}
                    />
                  )}
                  <div className="relative z-10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm">{card.title}</span>
                      {active && <StatusChip tone="success">Active</StatusChip>}
                    </div>
                    <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
                      {card.subtitle}
                    </p>
                    <div className="mt-3 space-y-1 text-xs tabular-nums-idr">
                      <p>
                        Debt-free:{" "}
                        <strong>
                          {card.sim.debtFreeMonth
                            ? `${formatMonthLabelID(card.sim.debtFreeMonth)} (${card.sim.monthsToPayoff} mo)`
                            : "Not paid off"}
                        </strong>
                      </p>
                      <p>
                        Total interest: <strong>{formatIDR(card.sim.totalInterestPaid, privacyMode)}</strong>
                      </p>
                      <p style={{ color: "var(--status-success)" }}>
                        Saves {formatIDR(card.saved.interestSaved, privacyMode)} and{" "}
                        {card.saved.monthsSaved} months vs minimum payments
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
              className="rounded-lg p-3.5 text-sm font-medium"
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
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Payoff order:
                </span>
                {activeSim.payoffOrder.map((p, idx) => (
                  <span
                    key={p.debtId}
                    className="rounded-full px-2.5 py-1 font-semibold"
                    style={{ backgroundColor: "var(--bg-subtle)" }}
                  >
                    {idx + 1}. {p.debtName} (month {p.paidOffMonth})
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowSchedule((v) => !v)}
                className="btn-secondary min-h-[38px] rounded-full px-4 text-xs"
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
                <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: "var(--border-subtle)" }}>
                  <table className="w-full text-left text-xs sm:text-sm tabular-nums-idr">
                    <thead>
                      <tr style={{ backgroundColor: "var(--bg-subtle)" }}>
                        <th className="p-3 font-semibold">Month</th>
                        <th className="p-3 font-semibold">Total Payment</th>
                        <th className="p-3 font-semibold">Principal</th>
                        <th className="p-3 font-semibold">Interest</th>
                        <th className="p-3 font-semibold">Remaining</th>
                      </tr>
                    </thead>
                    <tbody className="soft-divide">
                      {activeSim.schedule.slice(0, 24).map((row) => (
                        <tr key={row.monthIndex}>
                          <td className="p-3 font-medium">{formatMonthLabelID(row.monthLabel)}</td>
                          <td className="p-3">{formatIDR(row.totalPayment, privacyMode)}</td>
                          <td className="p-3">{formatIDR(row.totalPrincipal, privacyMode)}</td>
                          <td className="p-3">{formatIDR(row.totalInterest, privacyMode)}</td>
                          <td className="p-3 font-bold">{formatIDR(row.totalRemaining, privacyMode)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </BorderGlow>
      )}

      {!loading && activeDebts.length > 0 && (
        <GsapRevealSection className="space-y-3">
          <h2 className="text-lg font-bold">Active Debts</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeDebts.map((debt) => {
              const matchedBank =
                matchBankBrand(debt.paymentBankName || "") ||
                matchBankBrand(debt.creditor || "") ||
                matchBankBrand(debt.name || "");
              return (
              <SpotlightCard
                key={debt.id}
                theme={theme}
                spotlightColor={debt.annualInterestRate > 12 ? "#ef4444" : "#f59e0b"}
                intensity={theme === "dark" ? 0.12 : 0.08}
                className="rounded-[22px] p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    {matchedBank ? (
                      <BankLogoMark bankName={matchedBank.name} size="md" />
                    ) : (
                      <CategoryAvatar name={debt.name} type="debt_payment" size="sm" />
                    )}
                    <div className="min-w-0">
                      <h3 className="text-base font-bold truncate">{debt.name}</h3>
                      <p className="text-xs mt-0.5 truncate" style={{ color: "var(--text-secondary)" }}>
                        {debt.creditor} · {DEBT_TYPE_LABELS[debt.debtType]} · Due day {debt.dueDay}
                      </p>
                    </div>
                  </div>
                  <StatusChip tone={debt.annualInterestRate > 12 ? "danger" : "warning"}>
                    {debt.interestType === "zero"
                      ? "0% APR"
                      : `${debt.annualInterestRate}% APR (${debt.interestType})`}
                  </StatusChip>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm tabular-nums-idr">
                  <div className="rounded-2xl p-3.5" style={{ backgroundColor: "var(--bg-subtle)" }}>
                    <span className="text-xs" style={{ color: "var(--text-secondary)" }}>Remaining principal</span>
                    <p className="mt-0.5 text-lg font-extrabold">{formatIDR(debt.remainingAmount, privacyMode)}</p>
                  </div>
                  <div className="rounded-2xl p-3.5" style={{ backgroundColor: "var(--bg-subtle)" }}>
                    <span className="text-xs" style={{ color: "var(--text-secondary)" }}>Minimum payment</span>
                    <p className="mt-0.5 text-lg font-bold">{formatIDR(debt.minimumPayment, privacyMode)}</p>
                  </div>
                </div>

                <div>
                  <GsapProgressBar percent={debt.progressPercent} heightClass="h-2.5" />
                  <p className="mt-1.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                    Paid off {debt.progressPercent}% of{" "}
                    {formatIDR(debt.principalAmount, privacyMode)}
                  </p>
                </div>

                {debt.paymentAccountNumber && (
                  <div
                    className="rounded-2xl px-3.5 py-3"
                    style={{ backgroundColor: "var(--bg-subtle)" }}
                  >
                    <p className="text-xs mb-1 font-medium" style={{ color: "var(--text-secondary)" }}>
                      Payment account / VA:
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
                    className="btn-primary flex-1 rounded-full text-sm"
                  >
                    Record Payment
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDebt(debt.id)}
                    aria-label={`Delete debt ${debt.name}`}
                    title="Delete debt"
                    className="btn-icon-danger h-11 w-11 rounded-full"
                  >
                    <TrashIcon size={16} />
                  </button>
                </div>
              </SpotlightCard>
              );
            })}
          </div>
        </GsapRevealSection>
      )}

      {paidOffDebts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold" style={{ color: "var(--text-secondary)" }}>
            Paid Off ({paidOffDebts.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {paidOffDebts.map((debt) => {
              const matchedBank =
                matchBankBrand(debt.paymentBankName || "") ||
                matchBankBrand(debt.creditor || "") ||
                matchBankBrand(debt.name || "");
              return (
                <div
                  key={debt.id}
                  className="surface-card rounded-[20px] p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {matchedBank ? (
                      <BankLogoMark bankName={matchedBank.name} size="sm" />
                    ) : (
                      <CategoryAvatar name={debt.name} type="debt_payment" size="sm" />
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">{debt.name}</p>
                      <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                        Original principal {formatIDR(debt.principalAmount, privacyMode)}
                      </p>
                    </div>
                  </div>
                  <StatusChip tone="success">
                    <ShinyText
                      text="Paid off"
                      color={theme === "dark" ? "#90e0ef" : "#023e8a"}
                      shineColor="#ffffff"
                      speed={2.4}
                      delay={2}
                    />
                  </StatusChip>
                </div>
              );
            })}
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
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary rounded-full px-5">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary rounded-full px-6">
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
            <button type="button" onClick={() => setPayDebt(null)} className="btn-secondary rounded-full px-5">
              Cancel
            </button>
            <button type="submit" disabled={paySaving} className="btn-expense rounded-full px-6">
              {paySaving ? "Recording..." : "Confirm Payment"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
