"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  calculateRule503020,
  EMERGENCY_FUND_PROFILES,
  type DependentStatus,
  type EmergencyFundCalculation,
} from "@/src/lib/finance/savings-planner";
import { formatDateID, formatIDR, getTodayISO } from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { SavingsGoalRecord } from "@/src/modules/savings/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import {
  AnimatedIDR,
  GsapBlurStagger,
  GsapProgressBar,
  GsapRevealSection,
} from "@/src/components/motion/GsapPrimitives";
import { MotionTabPill } from "@/src/components/motion/MotionPrimitives";
import { PlusIcon } from "@/src/components/ui/Icons";
import { AccountInlineBadge, BankLogoMark } from "@/src/components/ui/BankLogos";
import {
  FintechDatePicker,
  FintechSelect,
  IDRInput,
  SegmentedControl,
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

interface SavingsApiResponse {
  goals: SavingsGoalRecord[];
  availableAccounts: AccountRecord[];
  accounts: AccountRecord[];
  emergency: {
    dependentStatus: DependentStatus;
    estimatedFromHistory: number;
    historyMonthsCount: number;
    emergencyGoal: SavingsGoalRecord | null;
    calculation: EmergencyFundCalculation;
  };
}

export default function SavingsPage() {
  const { privacyMode } = useAppPreferences();
  const [activeTab, setActiveTab] = useState<"goals" | "calculators">("goals");
  const [data, setData] = useState<SavingsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [overrideEssential, setOverrideEssential] = useState("");
  const [overrideMonths, setOverrideMonths] = useState("");
  const [ruleIncome, setRuleIncome] = useState("10000000");

  const [formOpen, setFormOpen] = useState(false);
  const [goalName, setGoalName] = useState("");
  const [goalType, setGoalType] = useState<"emergency" | "general">("general");
  const [targetAmount, setTargetAmount] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [allocationMode, setAllocationMode] = useState<"percentage" | "fixed" | "target_based">(
    "fixed"
  );
  const [allocationValue, setAllocationValue] = useState("1000000");
  const [priority, setPriority] = useState<"high" | "medium" | "low">("high");
  const [createNewAccount, setCreateNewAccount] = useState(true);
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [newAccName, setNewAccName] = useState("");
  const [newAccBank, setNewAccBank] = useState("Bank Jago");
  const [newAccNumber, setNewAccNumber] = useState("");
  const [newAccBalance, setNewAccBalance] = useState("0");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [contribGoal, setContribGoal] = useState<SavingsGoalRecord | null>(null);
  const [contribSourceId, setContribSourceId] = useState("");
  const [contribAmount, setContribAmount] = useState("");
  const [contribDate, setContribDate] = useState(getTodayISO());
  const [contribNote, setContribNote] = useState("");
  const [contribSaving, setContribSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (overrideEssential) qs.set("monthlyEssential", overrideEssential);
      if (overrideMonths) qs.set("months", overrideMonths);
      const res = await apiRequest<SavingsApiResponse>(`/api/savings?${qs.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load savings goals.");
    } finally {
      setLoading(false);
    }
  }, [overrideEssential, overrideMonths]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openCreateGoal(preset?: { name: string; type: "emergency" | "general"; target: number }) {
    const avail = data?.availableAccounts ?? [];
    setGoalName(preset?.name ?? "");
    setGoalType(preset?.type ?? "general");
    setTargetAmount(preset?.target ? String(preset.target) : "");
    setTargetDate("");
    setAllocationMode("fixed");
    setAllocationValue("1000000");
    setPriority(preset?.type === "emergency" ? "high" : "medium");
    setCreateNewAccount(avail.length === 0);
    setSelectedAccountId(avail[0]?.id ?? "");
    setNewAccName(preset?.name ? `${preset.name} Account` : "");
    setNewAccBank("Bank Jago");
    setNewAccNumber("");
    setNewAccBalance("0");
    setFormError(null);
    setFormOpen(true);
  }

  function openContribute(goal: SavingsGoalRecord) {
    const otherAcc = (data?.accounts ?? []).find((a) => a.id !== goal.accountId);
    setContribGoal(goal);
    setContribSourceId(otherAcc?.id ?? "");
    setContribAmount(goal.allocationMode === "fixed" && goal.allocationValue > 0 ? String(goal.allocationValue) : "500000");
    setContribDate(getTodayISO());
    setContribNote(`Deposit to ${goal.name}`);
  }

  async function handleSaveGoal(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = createNewAccount
        ? {
            name: goalName,
            goalType,
            targetAmount: Math.round(Number(targetAmount) || 0),
            targetDate: targetDate || null,
            allocationMode,
            allocationValue: Math.max(0, Math.round(Number(allocationValue) || 0)),
            priority,
            newAccount: {
              name: newAccName || `${goalName} Savings`,
              bankName: newAccBank,
              accountNumber: newAccNumber,
              accountHolder: "",
              initialBalance: Math.max(0, Math.round(Number(newAccBalance) || 0)),
              color: goalType === "emergency" ? "#023E8A" : "#0096C7",
            },
          }
        : {
            name: goalName,
            goalType,
            accountId: selectedAccountId,
            targetAmount: Math.round(Number(targetAmount) || 0),
            targetDate: targetDate || null,
            allocationMode,
            allocationValue: Math.max(0, Math.round(Number(allocationValue) || 0)),
            priority,
          };

      await apiRequest("/api/savings", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setFormOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not create savings goal.");
    } finally {
      setSaving(false);
    }
  }

  async function handleContribute(e: FormEvent) {
    e.preventDefault();
    if (!contribGoal) return;
    setContribSaving(true);
    try {
      await apiRequest(`/api/savings/${contribGoal.id}/contribute`, {
        method: "POST",
        body: JSON.stringify({
          sourceAccountId: contribSourceId,
          amount: Math.round(Number(contribAmount) || 0),
          adminFee: 0,
          date: contribDate,
          note: contribNote,
        }),
      });
      setContribGoal(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record deposit.");
    } finally {
      setContribSaving(false);
    }
  }

  const rule503020 = calculateRule503020(Number(ruleIncome) || 0);
  const totalSaved = (data?.goals ?? []).reduce((s, g) => s + g.currentAmount, 0);
  const totalTarget = (data?.goals ?? []).reduce((s, g) => s + g.targetAmount, 0);
  const overallSavedPct =
    totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold leading-[1.2] tracking-[-0.025em]">Savings &amp; Emergency Fund</h1>
          <p className="text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Each goal links 1-to-1 to its own bank account so savings stay separate.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openCreateGoal()}
          className="btn-primary min-h-[40px] px-4 text-sm"
        >
          <PlusIcon size={16} />
          <span>Create Goal</span>
        </button>
      </div>

      {/* Clean Data-First Savings Summary Strip */}
      <section className="bento-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
              Total Saved
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-2 tabular-nums-idr">
              <p className="text-[28px] font-bold tracking-[-0.025em] leading-[1.2]">
                <AnimatedIDR value={totalSaved} privacyMode={privacyMode} />
              </p>
              <span className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                / {formatIDR(totalTarget, privacyMode)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusChip tone="success">{overallSavedPct}% reached</StatusChip>
            <span
              className="inline-flex items-center rounded-full px-3 py-1 text-sm font-bold leading-[1.5]"
              style={{
                backgroundColor: "var(--bg-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              {data?.goals.length ?? 0} dedicated {(data?.goals.length ?? 0) === 1 ? "account" : "accounts"}
            </span>
          </div>
        </div>

        {totalTarget > 0 && (
          <GsapProgressBar
            percent={overallSavedPct}
            barColor="var(--brand-accent)"
            heightClass="h-2"
          />
        )}
      </section>

      {/* Clean View Switcher: Dedicated Goals vs Planning Calculators */}
      <div
        className="inline-flex rounded-full p-1"
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
        }}
        role="tablist"
        aria-label="Savings view"
      >
        {(
          [
            { value: "goals" as const, label: `My Goals (${data?.goals.length ?? 0})` },
            { value: "calculators" as const, label: "Calculators & 50/30/20" },
          ]
        ).map((tab) => {
          const active = activeTab === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.value)}
              className="relative min-h-[38px] rounded-full px-4 text-sm font-bold leading-[1.5]"
              style={{
                color: active ? "var(--brand-btn-text)" : "var(--text-secondary)",
              }}
            >
              {active && (
                <MotionTabPill
                  layoutId="savings-view-tab"
                  className="absolute inset-0 rounded-full"
                  style={{ backgroundColor: "var(--brand-primary)" }}
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Loading savings goals and emergency fund target..." />}

      {!loading && data && activeTab === "goals" && (
        <>
          {data.goals.length === 0 ? (
            <EmptyState
              title="No dedicated savings goals yet"
              description="Create goals like Emergency Fund, Home Down Payment, or Travel and link each one to its own bank account."
              actionLabel="Create first goal"
              onAction={() => openCreateGoal()}
            />
          ) : (
            <section aria-label="Savings goals">
              <GsapBlurStagger
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
                refreshKey={data.goals.length}
              >
              {data.goals.map((goal) => (
                <article
                  key={goal.id}
                  className="bento-card bento-card-interactive p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <BankLogoMark bankName={goal.bankName} size="sm" />
                      <div className="min-w-0">
                        <h2 className="text-base font-bold leading-[1.2] truncate">{goal.name}</h2>
                        <p className="text-sm font-normal leading-[1.5] mt-0.5 truncate" style={{ color: "var(--text-secondary)" }}>
                          {goal.accountName} ({goal.bankName})
                        </p>
                      </div>
                    </div>
                    <StatusChip
                      tone={
                        goal.goalType === "emergency" || goal.progress.progressPercent >= 100
                          ? "success"
                          : "neutral"
                      }
                    >
                      {goal.progress.progressPercent >= 100
                        ? "Goal Reached"
                        : goal.goalType === "emergency"
                          ? "Emergency Fund"
                          : `${goal.priority === "high" ? "High" : goal.priority === "low" ? "Low" : "Medium"} priority`}
                    </StatusChip>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2 tabular-nums-idr">
                      <span className="text-xl font-bold leading-[1.2]">
                        {formatIDR(goal.currentAmount, privacyMode)}
                      </span>
                      <span className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                        of {formatIDR(goal.targetAmount, privacyMode)} ({goal.progress.progressPercent}%)
                      </span>
                    </div>
                    <GsapProgressBar percent={goal.progress.progressPercent} heightClass="h-2" />
                  </div>

                  <div
                    className="rounded-[12px] px-3.5 py-2.5"
                    style={{ backgroundColor: "var(--bg-subtle)" }}
                  >
                    <p className="text-sm mb-1 font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                      Dedicated 1-to-1 Account
                    </p>
                    <CopyAccountNumber
                      accountNumber={goal.accountNumber}
                      bankName={goal.bankName}
                    />
                  </div>

                  <div
                    className="pt-3 flex flex-wrap items-center justify-between gap-2"
                    style={{ borderTop: "1px solid var(--border-subtle)" }}
                  >
                    <div className="text-sm font-normal leading-[1.5] tabular-nums-idr space-y-0.5" style={{ color: "var(--text-secondary)" }}>
                      <p>Remaining: {formatIDR(goal.progress.remainingAmount, privacyMode)}</p>
                      {goal.progress.requiredMonthlyContribution !== null && (
                        <p>
                          Needs {formatIDR(goal.progress.requiredMonthlyContribution, privacyMode)}/mo
                          {goal.targetDate ? ` · by ${formatDateID(goal.targetDate)}` : ""}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openContribute(goal)}
                      disabled={data.accounts.length < 2}
                      className="btn-primary min-h-[38px] px-4 text-sm"
                    >
                      Transfer to Goal
                    </button>
                  </div>
                </article>
              ))}
              </GsapBlurStagger>
            </section>
          )}
        </>
      )}

      {!loading && data && activeTab === "calculators" && (
        <GsapRevealSection className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="bento-card p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]">Emergency Fund Calculator</h2>
              <p className="text-sm font-normal leading-[1.5] mt-1" style={{ color: "var(--text-secondary)" }}>
                Profile: {EMERGENCY_FUND_PROFILES[data.emergency.dependentStatus].label}.
                {data.emergency.historyMonthsCount > 0
                  ? ` Average essential spending (${data.emergency.historyMonthsCount} mo): ${formatIDR(data.emergency.estimatedFromHistory, privacyMode)}.`
                  : " Enter your monthly essential estimate below."}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="ef-monthly" className="field-label">
                  Monthly essential costs (IDR)
                </label>
                <IDRInput
                  id="ef-monthly"
                  placeholder={String(data.emergency.calculation.monthlyEssentialExpense || 3000000)}
                  value={overrideEssential}
                  onChange={setOverrideEssential}
                />
              </div>
              <div>
                <label htmlFor="ef-months" className="field-label">
                  Target months (3 to 12)
                </label>
                <input
                  id="ef-months"
                  type="number"
                  min={1}
                  max={24}
                  placeholder={String(data.emergency.calculation.targetMonths)}
                  value={overrideMonths}
                  onChange={(e) => setOverrideMonths(e.target.value)}
                  className="control-input tabular-nums-idr"
                />
              </div>
            </div>

            <div
              className="rounded-[14px] p-4 space-y-1.5 text-sm tabular-nums-idr"
              style={{ backgroundColor: "var(--brand-tint)", color: "var(--brand-text-on-tint)" }}
            >
              <p>
                Recommended target ({data.emergency.calculation.targetMonths}x):{" "}
                <strong>{formatIDR(data.emergency.calculation.recommendedTarget, privacyMode)}</strong>
              </p>
              <p>
                Saved so far:{" "}
                <strong>{formatIDR(data.emergency.calculation.currentEmergencyBalance, privacyMode)}</strong>{" "}
                ({data.emergency.calculation.coverageMonths} months)
              </p>
              <p>
                Remaining gap: <strong>{formatIDR(data.emergency.calculation.shortfall, privacyMode)}</strong>
              </p>
            </div>

            {!data.emergency.emergencyGoal && data.emergency.calculation.recommendedTarget > 0 && (
              <button
                type="button"
                onClick={() =>
                  openCreateGoal({
                    name: "Emergency Fund",
                    type: "emergency",
                    target: data.emergency.calculation.recommendedTarget,
                  })
                }
                className="btn-primary w-full"
              >
                Apply as Dedicated Emergency Fund Goal
              </button>
            )}
          </section>

          <section className="bento-card p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]">50 / 30 / 20 Paycheck Simulator</h2>
              <p className="text-sm font-normal leading-[1.5] mt-1" style={{ color: "var(--text-secondary)" }}>
                Split a monthly paycheck across essentials (50%), wants (30%), and savings or debt (20%).
              </p>
            </div>
            <div>
              <label htmlFor="rule-income" className="field-label">
                Monthly income estimate (IDR)
              </label>
              <IDRInput
                id="rule-income"
                value={ruleIncome}
                onChange={setRuleIncome}
                placeholder="10.000.000"
              />
            </div>

            {/* Visual 50/30/20 Proportion Bar */}
            <div className="flex h-2.5 w-full overflow-hidden rounded-full gap-0.5" aria-hidden="true">
              <span className="h-full w-[50%] rounded-l-full" style={{ backgroundColor: "var(--chart-1)" }} />
              <span className="h-full w-[30%]" style={{ backgroundColor: "var(--chart-2)" }} />
              <span className="h-full w-[20%] rounded-r-full" style={{ backgroundColor: "var(--chart-3)" }} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center tabular-nums-idr">
              <div className="rounded-[12px] p-3" style={{ backgroundColor: "var(--bg-subtle)" }}>
                <p className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                  50% Needs
                </p>
                <p className="mt-1 text-base font-bold leading-[1.2]">{formatIDR(rule503020.needs, privacyMode)}</p>
              </div>
              <div className="rounded-[12px] p-3" style={{ backgroundColor: "var(--bg-subtle)" }}>
                <p className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                  30% Wants
                </p>
                <p className="mt-1 text-base font-bold leading-[1.2]">{formatIDR(rule503020.wants, privacyMode)}</p>
              </div>
              <div
                className="rounded-[12px] p-3"
                style={{ backgroundColor: "var(--brand-tint)", color: "var(--brand-text-on-tint)" }}
              >
                <p className="text-sm font-bold leading-[1.5]">20% Savings</p>
                <p className="mt-1 text-base font-bold leading-[1.2]">
                  {formatIDR(rule503020.savingsAndDebt, privacyMode)}
                </p>
              </div>
            </div>
          </section>
        </GsapRevealSection>
      )}

      <Modal
        open={formOpen}
        title="Create Dedicated Savings Goal"
        description="1-to-1 rule: each active savings goal uses its own bank account."
        onClose={() => setFormOpen(false)}
      >
        {formError && (
          <div
            role="alert"
            className="mb-4 rounded-lg p-3 text-sm"
            style={{ backgroundColor: "var(--status-danger-bg)", color: "var(--status-danger)" }}
          >
            {formError}
          </div>
        )}
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="sg-name" className="field-label">
                Goal name
              </label>
              <input
                id="sg-name"
                required
                placeholder="e.g. Emergency Fund or Home Deposit"
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                className="control-input"
              />
            </div>
            <div>
              <label htmlFor="sg-type" className="field-label">
                Goal type
              </label>
              <FintechSelect
                id="sg-type"
                ariaLabel="Goal type"
                value={goalType}
                onChange={(v) => setGoalType(v as "emergency" | "general")}
                searchable={false}
                options={[
                  { value: "general", label: "General Goal" },
                  { value: "emergency", label: "Emergency Fund" },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="sg-target" className="field-label">
                Target amount (IDR)
              </label>
              <IDRInput
                id="sg-target"
                required
                placeholder="10.000.000"
                value={targetAmount}
                onChange={setTargetAmount}
              />
            </div>
            <div>
              <label htmlFor="sg-date" className="field-label">
                Target date (optional)
              </label>
              <FintechDatePicker
                id="sg-date"
                ariaLabel="Savings target date"
                clearable
                placeholder="Optional"
                value={targetDate}
                onChange={setTargetDate}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="sg-mode" className="field-label">
                Deposit mode
              </label>
              <FintechSelect
                id="sg-mode"
                ariaLabel="Deposit mode"
                value={allocationMode}
                onChange={(v) =>
                  setAllocationMode(v as "percentage" | "fixed" | "target_based")
                }
                searchable={false}
                options={[
                  { value: "fixed", label: "Fixed Amount", description: "Pay yourself first" },
                  { value: "percentage", label: "Percentage (%)", description: "Share of income" },
                  { value: "target_based", label: "Target-Based", description: "Based on target date" },
                ]}
              />
            </div>
            <div>
              <label htmlFor="sg-val" className="field-label">
                {allocationMode === "percentage" ? "Percentage (%)" : "Monthly deposit (IDR)"}
              </label>
              {allocationMode === "percentage" ? (
                <input
                  id="sg-val"
                  type="number"
                  min={0}
                  max={100}
                  value={allocationValue}
                  onChange={(e) => setAllocationValue(e.target.value)}
                  className="control-input tabular-nums-idr"
                />
              ) : (
                <IDRInput
                  id="sg-val"
                  value={allocationValue}
                  onChange={setAllocationValue}
                  placeholder="1.000.000"
                />
              )}
            </div>
            <div>
              <label htmlFor="sg-prio" className="field-label">
                Priority
              </label>
              <FintechSelect
                id="sg-prio"
                ariaLabel="Savings goal priority"
                value={priority}
                onChange={(v) => setPriority(v as "high" | "medium" | "low")}
                searchable={false}
                options={[
                  { value: "high", label: "High" },
                  { value: "medium", label: "Medium" },
                  { value: "low", label: "Low" },
                ]}
              />
            </div>
          </div>

          <div
            className="rounded-2xl p-3.5 space-y-3"
            style={{
              backgroundColor: "var(--bg-subtle)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <SegmentedControl
              layoutId="sg-account-mode"
              size="sm"
              value={createNewAccount ? "new" : "existing"}
              onChange={(v) => {
                if (v === "existing" && (data?.availableAccounts.length ?? 0) === 0) return;
                setCreateNewAccount(v === "new");
              }}
              options={[
                { value: "new", label: "Create New Account", tone: "brand" },
                {
                  value: "existing",
                  label: `Unused Accounts (${data?.availableAccounts.length ?? 0})`,
                  tone: "brand",
                },
              ]}
            />

            {createNewAccount ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-acc-name" className="field-label">
                    New account label
                  </label>
                  <input
                    id="new-acc-name"
                    required
                    placeholder="e.g. Jago Home Deposit"
                    value={newAccName}
                    onChange={(e) => setNewAccName(e.target.value)}
                    className="control-input"
                  />
                </div>
                <div className="sm:col-span-2">
                  <span className="field-label">Quick bank pick</span>
                  <div className="flex flex-wrap gap-1.5">
                    {["Bank Jago", "SeaBank", "Blu by BCA Digital", "BCA", "Mandiri", "BSI", "Superbank"].map(
                      (b) => {
                        const active = newAccBank.toLowerCase() === b.toLowerCase();
                        return (
                          <button
                            key={b}
                            type="button"
                            onClick={() => setNewAccBank(b)}
                            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold leading-[1.5] transition-colors"
                            style={{
                              backgroundColor: active ? "var(--brand-tint)" : "var(--bg-surface)",
                              color: active ? "var(--brand-text-on-tint)" : "var(--text-primary)",
                              border: active
                                ? "1px solid var(--brand-primary)"
                                : "1px solid var(--border-input)",
                            }}
                          >
                            <BankLogoMark bankName={b} size="xs" />
                            <span>{b.replace(" by BCA Digital", "")}</span>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
                <div>
                  <label htmlFor="new-acc-bank" className="field-label">
                    Bank or e-wallet name
                  </label>
                  <input
                    id="new-acc-bank"
                    required
                    value={newAccBank}
                    onChange={(e) => setNewAccBank(e.target.value)}
                    className="control-input"
                  />
                </div>
                <div>
                  <label htmlFor="new-acc-num" className="field-label">
                    Dedicated account number (required)
                  </label>
                  <input
                    id="new-acc-num"
                    required
                    minLength={4}
                    placeholder="e.g. 1029000888"
                    value={newAccNumber}
                    onChange={(e) => setNewAccNumber(e.target.value)}
                    className="control-input font-mono-account"
                  />
                </div>
                <div>
                  <label htmlFor="new-acc-bal" className="field-label">
                    Current balance (IDR)
                  </label>
                  <IDRInput
                    id="new-acc-bal"
                    value={newAccBalance}
                    onChange={setNewAccBalance}
                    placeholder="0"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="sg-acc" className="field-label">
                  Choose an unused dedicated account
                </label>
                <FintechSelect
                  id="sg-acc"
                  ariaLabel="Choose dedicated account"
                  value={selectedAccountId}
                  onChange={setSelectedAccountId}
                  options={buildAccountOptions(data?.availableAccounts ?? [], { privacyMode })}
                  searchPlaceholder="Search accounts..."
                />
              </div>
            )}
          </div>

          <div
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary px-5">
              {saving ? "Saving..." : "Save Savings Goal"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(contribGoal)}
        title={`Transfer to ${contribGoal?.name ?? ""}`}
        description={`Destination: ${contribGoal?.bankName ?? ""} · ${contribGoal?.accountNumber ?? ""}`}
        onClose={() => setContribGoal(null)}
      >
        <form onSubmit={handleContribute} className="space-y-4">
          {(() => {
            const srcAcc = (data?.accounts ?? []).find((a) => a.id === contribSourceId);
            if (!contribGoal) return null;
            return (
              <div
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-sm leading-[1.5]"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                {srcAcc ? (
                  <AccountInlineBadge bankName={srcAcc.bankName} label={srcAcc.name} />
                ) : (
                  <span style={{ color: "var(--text-secondary)" }}>Choose source</span>
                )}
                <span className="font-bold" style={{ color: "var(--brand-primary)" }}>
                  -&gt;
                </span>
                <AccountInlineBadge
                  bankName={contribGoal.bankName}
                  label={contribGoal.accountName || contribGoal.name}
                />
              </div>
            );
          })()}
          <div>
            <label htmlFor="c-src" className="field-label">
              From source account
            </label>
            <FintechSelect
              id="c-src"
              ariaLabel="From source account"
              value={contribSourceId}
              onChange={setContribSourceId}
              options={buildAccountOptions(data?.accounts ?? [], {
                privacyMode,
                excludeId: contribGoal?.accountId,
              })}
              searchPlaceholder="Search source account..."
            />
          </div>
          <div>
            <label htmlFor="c-amt" className="field-label">
              Deposit amount (IDR)
            </label>
            <IDRInput
              id="c-amt"
              variant="hero"
              required
              placeholder="500.000"
              value={contribAmount}
              onChange={setContribAmount}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="c-date" className="field-label">
                Transfer date
              </label>
              <FintechDatePicker
                id="c-date"
                ariaLabel="Transfer date"
                value={contribDate}
                onChange={setContribDate}
              />
            </div>
            <div>
              <label htmlFor="c-note" className="field-label">
                Note
              </label>
              <input
                id="c-note"
                value={contribNote}
                placeholder="e.g. Monthly savings transfer"
                onChange={(e) => setContribNote(e.target.value)}
                className="control-input"
              />
            </div>
          </div>
          <div
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setContribGoal(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={contribSaving} className="btn-primary px-5">
              {contribSaving ? "Recording..." : "Record Transfer"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
