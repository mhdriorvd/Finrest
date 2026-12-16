"use client";

import { motion } from "motion/react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import type { SmartSplitResult } from "@/src/lib/finance/smart-split";
import {
  formatIDR,
  formatMonthLabelID,
  getCurrentMonthISO,
  getTodayISO,
} from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { PaydayChecklistRecord } from "@/src/modules/planner/service";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { GsapProgressBar, GsapRevealSection } from "@/src/components/motion/GsapPrimitives";
import { HoldButton, SpringCheck } from "@/src/components/reactbits";
import { CheckIcon } from "@/src/components/ui/Icons";
import { AccountInlineBadge, BankLogoMark } from "@/src/components/ui/BankLogos";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import {
  FintechMonthPicker,
  FintechSelect,
  FintechSwitch,
  IDRInput,
  buildAccountOptions,
} from "@/src/components/ui/FormControls";
import {
  CopyAccountNumber,
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  StatusChip,
} from "@/src/components/ui/Primitives";

export default function PlannerPage() {
  const { privacyMode } = useAppPreferences();
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [checklists, setChecklists] = useState<PaydayChecklistRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [month, setMonth] = useState(getCurrentMonthISO());
  const [sourceAccountId, setSourceAccountId] = useState("");
  const [incomeAmount, setIncomeAmount] = useState("10000000");
  const [essentialExpenseAmount, setEssentialExpenseAmount] = useState("3500000");
  const [debtStrategy, setDebtStrategy] = useState<"avalanche" | "snowball" | "custom">("avalanche");
  const [useOverride, setUseOverride] = useState(false);
  const [efPct, setEfPct] = useState("40");
  const [debtPct, setDebtPct] = useState("30");
  const [goalsPct, setGoalsPct] = useState("30");

  const [preview, setPreview] = useState<SmartSplitResult | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [executingItemId, setExecutingItemId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [accRes, clRes] = await Promise.all([
        apiRequest<{ accounts: AccountRecord[] }>("/api/accounts"),
        apiRequest<{ checklists: PaydayChecklistRecord[] }>("/api/planner/checklists"),
      ]);
      setAccounts(accRes.accounts);
      setChecklists(clRes.checklists);
      if (!sourceAccountId && accRes.accounts.length > 0) {
        const op = accRes.accounts.find((a) => a.role === "operational") ?? accRes.accounts[0];
        setSourceAccountId(op.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Payday Split planner.");
    } finally {
      setLoading(false);
    }
  }, [sourceAccountId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handlePreview(e?: FormEvent) {
    e?.preventDefault();
    setError(null);
    setPreviewing(true);
    try {
      const override = useOverride
        ? {
            emergencyPercent: Math.max(0, Math.round(Number(efPct) || 0)),
            extraDebtPercent: Math.max(0, Math.round(Number(debtPct) || 0)),
            goalsPercent: Math.max(0, Math.round(Number(goalsPct) || 0)),
          }
        : undefined;
      if (override && override.emergencyPercent + override.extraDebtPercent + override.goalsPercent > 100) {
        throw new Error("Custom split percentages cannot exceed 100%.");
      }

      const res = await apiRequest<{ split: SmartSplitResult }>("/api/planner/preview", {
        method: "POST",
        body: JSON.stringify({
          incomeAmount: Math.max(0, Math.round(Number(incomeAmount) || 0)),
          essentialExpenseAmount: Math.max(0, Math.round(Number(essentialExpenseAmount) || 0)),
          debtStrategy,
          override,
        }),
      });
      setPreview(res.split);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not calculate Smart Split.");
    } finally {
      setPreviewing(false);
    }
  }

  async function handleCreateChecklist() {
    if (!sourceAccountId) return;
    setError(null);
    setNotice(null);
    setCreating(true);
    try {
      const override = useOverride
        ? {
            emergencyPercent: Math.max(0, Math.round(Number(efPct) || 0)),
            extraDebtPercent: Math.max(0, Math.round(Number(debtPct) || 0)),
            goalsPercent: Math.max(0, Math.round(Number(goalsPct) || 0)),
          }
        : undefined;
      await apiRequest("/api/planner/checklists", {
        method: "POST",
        body: JSON.stringify({
          month,
          sourceAccountId,
          incomeAmount: Math.round(Number(incomeAmount) || 0),
          essentialExpenseAmount: Math.max(0, Math.round(Number(essentialExpenseAmount) || 0)),
          debtStrategy,
          override,
        }),
      });
      setNotice("Payday checklist created. Copy each destination account number and mark transfers done as you send them.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create Payday checklist.");
    } finally {
      setCreating(false);
    }
  }

  async function handleMarkDone(itemId: string, title: string) {
    setExecutingItemId(itemId);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/planner/checklists/${itemId}/execute`, {
        method: "POST",
        body: JSON.stringify({ date: getTodayISO() }),
      });
      setNotice(`Marked "${title}" as transferred. Your account balances are updated.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record this checklist transfer.");
    } finally {
      setExecutingItemId(null);
    }
  }

  const overrideSum =
    (Number(efPct) || 0) + (Number(debtPct) || 0) + (Number(goalsPct) || 0);

  const numericIncome = Math.max(0, Math.round(Number(incomeAmount) || 0));
  const numericEssential = Math.min(
    numericIncome,
    Math.max(0, Math.round(Number(essentialExpenseAmount) || 0))
  );
  const liveSurplus = Math.max(0, numericIncome - numericEssential);
  const essShare = numericIncome > 0 ? Math.round((numericEssential / numericIncome) * 100) : 0;
  const surShare = Math.max(0, 100 - essShare);

  const liveEfShare = preview
    ? Math.round((preview.amounts.emergencyAmount / Math.max(1, numericIncome)) * 100)
    : useOverride
      ? Math.round((surShare * (Number(efPct) || 0)) / 100)
      : Math.round(surShare * 0.4);
  const liveDebtShare = preview
    ? Math.round((preview.amounts.extraDebtAmount / Math.max(1, numericIncome)) * 100)
    : useOverride
      ? Math.round((surShare * (Number(debtPct) || 0)) / 100)
      : Math.round(surShare * 0.3);
  const liveGoalsShare = Math.max(0, 100 - essShare - liveEfShare - liveDebtShare);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[length:var(--type-title)] font-bold leading-[1.2] tracking-[-0.025em]">Payday Split</h1>
        <p className="hidden sm:block text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
          Allocate your paycheck across essentials, debt payoff, and dedicated 1-to-1 savings accounts.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-[14px] p-3.5 text-sm font-bold leading-[1.5]"
          style={{ backgroundColor: "var(--status-success-bg)", color: "var(--status-success)" }}
        >
          {notice}
        </div>
      )}
      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Loading Payday Split planner..." />}

      {!loading && (
        <>
          <section className="bento-card p-5 sm:p-6 space-y-5">
            {/* Live Interactive Allocation Visualizer Bar */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]">Smart Split Simulator</h2>
                  <p className="text-sm font-normal leading-[1.5] mt-0.5 tabular-nums-idr" style={{ color: "var(--text-secondary)" }}>
                    Paycheck {formatIDR(numericIncome, privacyMode)} · Distributable surplus{" "}
                    <strong className="font-bold" style={{ color: "var(--brand-accent)" }}>
                      {formatIDR(preview ? preview.surplusAmount : liveSurplus, privacyMode)}
                    </strong>
                  </p>
                </div>
                {preview && (
                  <StatusChip tone="success">Phase {preview.phase}</StatusChip>
                )}
              </div>

              <div
                className="flex h-3 w-full overflow-hidden rounded-full gap-0.5 p-0.5"
                style={{ backgroundColor: "var(--bg-subtle)" }}
                aria-hidden="true"
              >
                {essShare > 0 && (
                  <span
                    className="h-full rounded-l-full transition-all duration-300"
                    style={{ width: `${essShare}%`, backgroundColor: "var(--chart-6)" }}
                  />
                )}
                {liveEfShare > 0 && (
                  <span
                    className="h-full transition-all duration-300"
                    style={{ width: `${liveEfShare}%`, backgroundColor: "var(--chart-1)" }}
                  />
                )}
                {liveDebtShare > 0 && (
                  <span
                    className="h-full transition-all duration-300"
                    style={{ width: `${liveDebtShare}%`, backgroundColor: "var(--chart-5)" }}
                  />
                )}
                {liveGoalsShare > 0 && (
                  <span
                    className="h-full rounded-r-full transition-all duration-300"
                    style={{ width: `${liveGoalsShare}%`, backgroundColor: "var(--chart-3)" }}
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--chart-6)" }} aria-hidden="true" />
                  Essentials {essShare}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--chart-1)" }} aria-hidden="true" />
                  Emergency {liveEfShare}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--chart-5)" }} aria-hidden="true" />
                  Debt {liveDebtShare}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--chart-3)" }} aria-hidden="true" />
                  Goals {liveGoalsShare}%
                </span>
              </div>
            </div>

            <form onSubmit={handlePreview} className="space-y-4 pt-3 border-t" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div>
                  <label htmlFor="pl-month" className="field-label">
                    Payday month
                  </label>
                  <FintechMonthPicker
                    id="pl-month"
                    ariaLabel="Payday month"
                    value={month}
                    onChange={setMonth}
                  />
                </div>
                <div>
                  <label htmlFor="pl-src" className="field-label">
                    Source account (salary)
                  </label>
                  <FintechSelect
                    id="pl-src"
                    ariaLabel="Salary source account"
                    value={sourceAccountId}
                    onChange={setSourceAccountId}
                    options={buildAccountOptions(accounts, { privacyMode })}
                    searchPlaceholder="Search accounts..."
                  />
                </div>
                <div>
                  <label htmlFor="pl-inc" className="field-label">
                    Paycheck amount (IDR)
                  </label>
                  <IDRInput
                    id="pl-inc"
                    required
                    value={incomeAmount}
                    onChange={setIncomeAmount}
                    placeholder="10.000.000"
                  />
                </div>
                <div>
                  <label htmlFor="pl-ess" className="field-label">
                    Monthly essential costs (IDR)
                  </label>
                  <IDRInput
                    id="pl-ess"
                    value={essentialExpenseAmount}
                    onChange={setEssentialExpenseAmount}
                    placeholder="3.500.000"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="w-full sm:w-60">
                    <label htmlFor="pl-strat" className="field-label">
                      Debt payoff order
                    </label>
                    <FintechSelect
                      id="pl-strat"
                      ariaLabel="Debt payoff order"
                      value={debtStrategy}
                      onChange={(v) => setDebtStrategy(v as "avalanche" | "snowball" | "custom")}
                      searchable={false}
                      options={[
                        { value: "avalanche", label: "Debt Avalanche", description: "Highest interest rate first" },
                        { value: "snowball", label: "Debt Snowball", description: "Smallest balance first" },
                        { value: "custom", label: "Custom Priority", description: "Use your manual order" },
                      ]}
                    />
                  </div>

                  <div
                    className="inline-flex items-center gap-3 rounded-[12px] px-3.5 min-h-[44px]"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    <label htmlFor="pl-override-switch" className="cursor-pointer text-sm font-bold leading-[1.5]">
                      Custom ratios
                    </label>
                    <FintechSwitch
                      id="pl-override-switch"
                      size="sm"
                      checked={useOverride}
                      onChange={setUseOverride}
                      ariaLabel="Use custom split percentages"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button type="submit" disabled={previewing} className="btn-secondary min-h-[44px] px-4">
                    {previewing ? "Calculating..." : "Preview Split"}
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateChecklist}
                    disabled={creating || accounts.length === 0}
                    className="btn-primary min-h-[44px] px-5"
                  >
                    {creating ? "Creating..." : "Create Checklist"}
                  </button>
                </div>
              </div>

              {useOverride && (
                <div
                  className="rounded-[14px] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3"
                  style={{ backgroundColor: "var(--bg-subtle)" }}
                >
                  <div>
                    <label htmlFor="ov-ef" className="field-label">
                      Emergency fund (%)
                    </label>
                    <input
                      id="ov-ef"
                      type="number"
                      min={0}
                      max={100}
                      value={efPct}
                      onChange={(e) => setEfPct(e.target.value)}
                      className="control-input tabular-nums-idr"
                    />
                  </div>
                  <div>
                    <label htmlFor="ov-debt" className="field-label">
                      Extra debt payment (%)
                    </label>
                    <input
                      id="ov-debt"
                      type="number"
                      min={0}
                      max={100}
                      value={debtPct}
                      onChange={(e) => setDebtPct(e.target.value)}
                      className="control-input tabular-nums-idr"
                    />
                  </div>
                  <div>
                    <label htmlFor="ov-goals" className="field-label">
                      Savings goals (%)
                    </label>
                    <input
                      id="ov-goals"
                      type="number"
                      min={0}
                      max={100}
                      value={goalsPct}
                      onChange={(e) => setGoalsPct(e.target.value)}
                      className="control-input tabular-nums-idr"
                    />
                  </div>
                  <p
                    className="sm:col-span-3 text-sm font-bold leading-[1.5]"
                    style={{
                      color: overrideSum > 100 ? "var(--status-danger)" : "var(--text-secondary)",
                    }}
                  >
                    Total custom allocation: {overrideSum}% {overrideSum > 100 ? "(exceeds 100%)" : ""}
                  </p>
                </div>
              )}
            </form>

            {preview && (
              <div className="pt-4 border-t space-y-4" style={{ borderColor: "var(--border-subtle)" }}>
                <div
                  className="rounded-[14px] p-4"
                  style={{ backgroundColor: "var(--brand-tint)", color: "var(--brand-text-on-tint)" }}
                >
                  <p className="text-base font-bold leading-[1.2]">{preview.phaseTitle}</p>
                  <p className="text-sm font-normal leading-[1.5] mt-1">{preview.phaseReason}</p>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums-idr">
                  <div className="rounded-[14px] p-3.5" style={{ backgroundColor: "var(--bg-subtle)" }}>
                    <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                      Available Surplus
                    </p>
                    <p className="mt-1 text-base sm:text-xl font-bold leading-[1.2]">
                      {formatIDR(preview.surplusAmount, privacyMode)}
                    </p>
                  </div>
                  <div className="rounded-[14px] p-3.5" style={{ backgroundColor: "var(--bg-subtle)" }}>
                    <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                      Emergency ({preview.ratios.emergencyPercent}%)
                    </p>
                    <p className="mt-1 text-base sm:text-xl font-bold leading-[1.2]">
                      {formatIDR(preview.amounts.emergencyAmount, privacyMode)}
                    </p>
                  </div>
                  <div className="rounded-[14px] p-3.5" style={{ backgroundColor: "var(--bg-subtle)" }}>
                    <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                      Extra Debt ({preview.ratios.extraDebtPercent}%)
                    </p>
                    <p className="mt-1 text-base sm:text-xl font-bold leading-[1.2]">
                      {formatIDR(preview.amounts.extraDebtAmount, privacyMode)}
                    </p>
                  </div>
                  <div className="rounded-[14px] p-3.5" style={{ backgroundColor: "var(--bg-subtle)" }}>
                    <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                      Goals ({preview.ratios.goalsPercent}%)
                    </p>
                    <p className="mt-1 text-base sm:text-xl font-bold leading-[1.2]">
                      {formatIDR(preview.amounts.goalsAmount, privacyMode)}
                    </p>
                  </div>
                </div>

                {preview.checklistItems.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                      Transfer preview ({preview.checklistItems.length}{" "}
                      {preview.checklistItems.length === 1 ? "item" : "items"})
                    </p>
                    <ul className="neo-list-group soft-divide">
                      {preview.checklistItems.map((it, idx) => (
                        <li
                          key={`${it.title}-${idx}`}
                          className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {it.bankName && <BankLogoMark bankName={it.bankName} size="sm" />}
                            <div className="min-w-0">
                              <p className="text-base font-bold leading-[1.2] truncate">{it.title}</p>
                              <p className="text-sm font-normal leading-[1.5] font-mono-account truncate" style={{ color: "var(--text-secondary)" }}>
                                {it.bankName} {it.accountNumber ? `· ${it.accountNumber}` : ""}
                              </p>
                            </div>
                          </div>
                          <span className="text-base font-bold leading-[1.2] tabular-nums-idr">
                            {formatIDR(it.amount, privacyMode)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>

          <GsapRevealSection className="space-y-4">
            <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]">Active Payday Checklists</h2>
            {checklists.length === 0 ? (
              <EmptyState
                title="No Payday Checklist yet"
                description="Run Smart Split above and select Create Checklist to generate a transfer checklist organized by account number."
              />
            ) : (
              checklists.map((cl) => {
                const pct =
                  cl.totalCount > 0 ? Math.round((cl.completedCount / cl.totalCount) * 100) : 0;
                return (
                  <article key={cl.id} className="bento-card p-5 sm:p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold leading-[1.2]">
                            {formatMonthLabelID(cl.month)} Payday Split
                          </h3>
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold leading-[1.5]"
                            style={{ backgroundColor: "var(--bg-subtle)" }}
                          >
                            <AccountInlineBadge
                              bankName={cl.sourceBankName}
                              label={cl.sourceAccountName}
                            />
                          </span>
                        </div>
                        <p className="text-sm font-normal leading-[1.5] mt-1 tabular-nums-idr" style={{ color: "var(--text-secondary)" }}>
                          Income {formatIDR(cl.incomeAmount, privacyMode)} · Surplus{" "}
                          {formatIDR(cl.surplusAmount, privacyMode)} · Phase {cl.phase}
                        </p>
                      </div>
                      <StatusChip tone={cl.completedCount === cl.totalCount ? "success" : "warning"}>
                        {cl.completedCount} of {cl.totalCount} transfers done ({pct}%)
                      </StatusChip>
                    </div>

                    <GsapProgressBar percent={pct} heightClass="h-2.5" />

                    <ul className="soft-divide">
                      {cl.items.map((item) => {
                        const done = item.status === "completed";
                        return (
                          <motion.li
                            layout
                            key={item.id}
                            className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              {item.bankName ? (
                                <BankLogoMark bankName={item.bankName} size="md" />
                              ) : (
                                <CategoryAvatar
                                  name={item.title}
                                  type={item.itemType === "debt_payment" ? "debt_payment" : "saving_contribution"}
                                  size="sm"
                                />
                              )}
                              <div className="space-y-1.5 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <SpringCheck
                                    checked={done || executingItemId === item.id}
                                    disabled={done || executingItemId === item.id}
                                    onChange={(next) => {
                                      if (next && !done && executingItemId !== item.id) {
                                        void handleMarkDone(item.id, item.title);
                                      }
                                    }}
                                    label={item.title}
                                    boxSize={22}
                                    boxRadius={7}
                                    fontSize={14}
                                    strike="left"
                                    ariaLabel={`Mark ${item.title} as done`}
                                  />
                                  <StatusChip
                                    tone={item.itemType === "debt_payment" ? "warning" : "success"}
                                  >
                                    {item.itemType === "debt_payment" ? "Debt" : "1-to-1 Savings"}
                                  </StatusChip>
                                </div>
                                <CopyAccountNumber
                                  accountNumber={item.accountNumber}
                                  bankName={item.bankName}
                                />
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-3">
                              <span className="text-base font-bold leading-[1.2] tabular-nums-idr">
                                {formatIDR(item.amount, privacyMode)}
                              </span>
                              {done ? (
                                <motion.span
                                  initial={{ opacity: 0, scale: 0.9 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  transition={{ duration: 0.2 }}
                                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold leading-[1.5]"
                                  style={{
                                    backgroundColor: "var(--status-success-bg)",
                                    color: "var(--status-success)",
                                  }}
                                >
                                  <CheckIcon size={14} />
                                  <span>Transferred</span>
                                </motion.span>
                              ) : (
                                <HoldButton
                                  size="sm"
                                  holdTime={700}
                                  backgroundColor="var(--brand-tint)"
                                  fillColor="var(--brand-primary)"
                                  textColor="var(--brand-text-on-tint)"
                                  fillTextColor="var(--brand-btn-text)"
                                  doneLabel="Recorded"
                                  doneIcon={<CheckIcon size={14} />}
                                  disabled={executingItemId === item.id}
                                  onHold={() => void handleMarkDone(item.id, item.title)}
                                  onTap={() =>
                                    setNotice(
                                      `Hold for 0.7 seconds (or check the box) to confirm "${item.title}".`
                                    )
                                  }
                                  ariaLabel={`Hold to confirm transfer for ${item.title}`}
                                >
                                  {executingItemId === item.id
                                    ? "Recording..."
                                    : "Hold: Mark Transferred"}
                                </HoldButton>
                              )}
                            </div>
                          </motion.li>
                        );
                      })}
                    </ul>
                  </article>
                );
              })
            )}
          </GsapRevealSection>
        </>
      )}
    </div>
  );
}
