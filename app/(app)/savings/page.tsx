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
  GsapProgressBar,
  GsapRevealSection,
} from "@/src/components/motion/GsapPrimitives";
import { BorderGlow, GlareHover, ShinyText, SpotlightCard } from "@/src/components/reactbits";
import { PlusIcon } from "@/src/components/ui/Icons";
import { AccountInlineBadge, BankLogoMark } from "@/src/components/ui/BankLogos";
import { BankMonogramBadge } from "@/src/components/ui/CategoryAvatar";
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
  const { theme, privacyMode } = useAppPreferences();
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dedicated Savings &amp; Emergency Fund</h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            Each savings goal links to its own bank account so target money stays separate from daily spending.
          </p>
        </div>
        <button type="button" onClick={() => openCreateGoal()} className="btn-primary rounded-full px-5">
          <PlusIcon size={17} />
          <span>Create Savings Goal</span>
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
            <p className="text-xs font-semibold text-white/80">Total Saved</p>
            <p className="mt-1 text-2xl sm:text-3xl font-extrabold tabular-nums-idr">
              <AnimatedIDR value={totalSaved} privacyMode={privacyMode} />
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-white/80">Combined Targets</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums-idr">
              <AnimatedIDR value={totalTarget} privacyMode={privacyMode} />
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-white/80">Active Goals (1-to-1)</p>
            <p className="mt-1 text-2xl font-extrabold">
              {data?.goals.length ?? 0} dedicated {(data?.goals.length ?? 0) === 1 ? "account" : "accounts"}
            </p>
          </div>
        </div>
      </GlareHover>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Loading savings goals and emergency fund target..." />}

      {!loading && data && (
        <>
          {data.goals.length === 0 ? (
            <EmptyState
              title="No dedicated savings goals yet"
              description="Create goals like Emergency Fund, Home Down Payment, or Travel and link each one to its own bank account."
              actionLabel="Create first goal"
              onAction={() => openCreateGoal()}
            />
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.goals.map((goal) => (
                <SpotlightCard
                  key={goal.id}
                  theme={theme}
                  spotlightColor={goal.goalType === "emergency" ? (theme === "dark" ? "#90e0ef" : "#0096c7") : "#0077b6"}
                  className="rounded-[22px] p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <BankMonogramBadge
                        bankName={goal.bankName}
                        color={goal.goalType === "emergency" ? "#023E8A" : "#0096C7"}
                      />
                      <div className="min-w-0">
                        <h2 className="text-base font-bold truncate">{goal.name}</h2>
                        <p className="text-xs mt-0.5 truncate" style={{ color: "var(--text-secondary)" }}>
                          {goal.accountName} ({goal.bankName})
                        </p>
                      </div>
                    </div>
                    <StatusChip tone={goal.goalType === "emergency" || goal.progress.progressPercent >= 100 ? "success" : "neutral"}>
                      {goal.progress.progressPercent >= 100 ? (
                        <ShinyText
                          text="Goal Reached"
                          color={theme === "dark" ? "#90e0ef" : "#023e8a"}
                          shineColor="#ffffff"
                          speed={2.4}
                          delay={1.8}
                        />
                      ) : goal.goalType === "emergency" ? (
                        <ShinyText
                          text="Emergency Fund"
                          color={theme === "dark" ? "#90e0ef" : "#023e8a"}
                          shineColor="#ffffff"
                          speed={2.6}
                          delay={2.2}
                        />
                      ) : (
                        `${goal.priority === "high" ? "High" : goal.priority === "low" ? "Low" : "Medium"} priority`
                      )}
                    </StatusChip>
                  </div>

                  <div
                    className="rounded-2xl px-3.5 py-3"
                    style={{ backgroundColor: "var(--bg-subtle)" }}
                  >
                    <p className="text-xs mb-1 font-medium" style={{ color: "var(--text-secondary)" }}>
                      Destination account (1-to-1):
                    </p>
                    <CopyAccountNumber
                      accountNumber={goal.accountNumber}
                      bankName={goal.bankName}
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs sm:text-sm tabular-nums-idr mb-1.5">
                      <span className="font-extrabold">
                        {formatIDR(goal.currentAmount, privacyMode)}
                      </span>
                      <span style={{ color: "var(--text-secondary)" }}>
                        Target {formatIDR(goal.targetAmount, privacyMode)} ({goal.progress.progressPercent}%)
                      </span>
                    </div>
                    <GsapProgressBar percent={goal.progress.progressPercent} heightClass="h-2.5" />
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                    <span>
                      Remaining: {formatIDR(goal.progress.remainingAmount, privacyMode)}
                    </span>
                    {goal.targetDate && <span>Target date: {formatDateID(goal.targetDate)}</span>}
                    {goal.progress.requiredMonthlyContribution !== null && (
                      <span>
                        Needs {formatIDR(goal.progress.requiredMonthlyContribution, privacyMode)}/mo
                      </span>
                    )}
                  </div>

                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => openContribute(goal)}
                      disabled={data.accounts.length < 2}
                      className="btn-primary rounded-full px-5 text-sm"
                    >
                      Transfer to Goal
                    </button>
                  </div>
                </SpotlightCard>
              ))}
            </section>
          )}

          <GsapRevealSection className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <BorderGlow
              borderRadius={22}
              isLight={theme === "light"}
              backgroundColor={theme === "dark" ? "#0b172a" : "#ffffff"}
              colors={["#023e8a", "#0096c7", "#90e0ef"]}
              glowColor="195 100 45"
              glowIntensity={theme === "dark" ? 0.72 : 0.36}
              fillOpacity={theme === "dark" ? 0.2 : 0.1}
              contentClassName="p-5 sm:p-6 space-y-4"
              animated
            >
              <div>
                <h2 className="text-lg font-bold">Emergency Fund Calculator</h2>
                <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
                  Your profile: {EMERGENCY_FUND_PROFILES[data.emergency.dependentStatus].label}.
                  {data.emergency.historyMonthsCount > 0
                    ? ` Average essential spending over the last ${data.emergency.historyMonthsCount} months: ${formatIDR(data.emergency.estimatedFromHistory, privacyMode)}.`
                    : " No essential spending history yet; enter an estimate below."}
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
                className="rounded-2xl p-4 space-y-1.5 text-sm tabular-nums-idr"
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
                  className="btn-primary w-full rounded-full"
                >
                  Apply as Dedicated Emergency Fund Goal
                </button>
              )}
            </BorderGlow>

            <SpotlightCard theme={theme} className="rounded-[22px] p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold">50 / 30 / 20 Budget Simulator</h2>
                <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
                  See how a monthly paycheck splits across essentials (50%), wants (30%), and savings or debt (20%).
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
              <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums-idr">
                <div className="rounded-xl p-3" style={{ backgroundColor: "var(--bg-subtle)" }}>
                  <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                    50% Needs
                  </p>
                  <p className="mt-1 text-sm font-extrabold">{formatIDR(rule503020.needs, privacyMode)}</p>
                </div>
                <div className="rounded-xl p-3" style={{ backgroundColor: "var(--bg-subtle)" }}>
                  <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                    30% Wants
                  </p>
                  <p className="mt-1 text-sm font-extrabold">{formatIDR(rule503020.wants, privacyMode)}</p>
                </div>
                <div
                  className="rounded-xl p-3"
                  style={{ backgroundColor: "var(--brand-tint)", color: "var(--brand-text-on-tint)" }}
                >
                  <p className="text-xs font-semibold">20% Savings/Debt</p>
                  <p className="mt-1 text-sm font-extrabold">
                    {formatIDR(rule503020.savingsAndDebt, privacyMode)}
                  </p>
                </div>
              </div>
            </SpotlightCard>
          </GsapRevealSection>
        </>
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
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors"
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
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary rounded-full px-5">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary rounded-full px-6">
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
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs"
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
              quickAmounts={[100_000, 500_000, 1_000_000]}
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
            <button type="button" onClick={() => setContribGoal(null)} className="btn-secondary rounded-full px-5">
              Cancel
            </button>
            <button type="submit" disabled={contribSaving} className="btn-primary rounded-full px-6">
              {contribSaving ? "Recording..." : "Record Transfer"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
