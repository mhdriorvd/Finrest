"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  formatDateID,
  formatIDR,
  formatMonthLabelID,
  formatSignedIDR,
  getInitials,
} from "@/src/lib/format/currency";
import { formatHealthGradeLabel } from "@/src/lib/finance/health-score";
import type { AnalyticsOverview } from "@/src/modules/analytics/service";
import {
  AnimatedIDR,
  GsapHealthRing,
  GsapProgressBar,
  GsapRevealSection,
} from "@/src/components/motion/GsapPrimitives";
import { BorderGlow, SpotlightCard } from "@/src/components/reactbits";
import { useAppUser } from "@/src/components/layout/AppShell";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { AtmBankCard } from "@/src/components/ui/AtmBankCard";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import { AccountInlineBadge, QrisChipBadge } from "@/src/components/ui/BankLogos";
import { parseQrisNote } from "@/src/lib/format/qris";
import {
  CashflowIcon,
  ChartIcon,
  DebtIcon,
  PaydayIcon,
  SavingsIcon,
  TransferIcon,
} from "@/src/components/ui/Icons";
import {
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  StatusChip,
} from "@/src/components/ui/Primitives";

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning,";
  if (hour < 18) return "Good afternoon,";
  return "Good evening,";
}

function CashflowSparkline({ values }: { values: readonly number[] }) {
  const pathData = useMemo(() => {
    const pts = values.length >= 2 ? values : [0, 0];
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = max - min || 1;
    const width = 180;
    const height = 40;
    const coords = pts.map((v, idx) => {
      const x = (idx / Math.max(1, pts.length - 1)) * width;
      const y = height - 6 - ((v - min) / span) * (height - 12);
      return { x, y };
    });
    const line = coords
      .map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");
    const area = `${line} L${width},${height} L0,${height} Z`;
    const last = coords[coords.length - 1] ?? { x: width, y: height / 2 };
    return { line, area, last };
  }, [values]);

  return (
    <svg
      width="180"
      height="40"
      viewBox="0 0 180 40"
      fill="none"
      className="w-36 sm:w-44 h-10 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="finrestSparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#90E0EF" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#0096C7" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={pathData.area} fill="url(#finrestSparkFill)" />
      <path
        d={pathData.line}
        stroke="#90E0EF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={pathData.last.x} cy={pathData.last.y} r="5" fill="#90E0EF" fillOpacity="0.32" />
      <circle cx={pathData.last.x} cy={pathData.last.y} r="2.8" fill="#FFFFFF" />
    </svg>
  );
}

export default function DashboardPage() {
  const user = useAppUser();
  const { theme, privacyMode, togglePrivacyMode } = useAppPreferences();
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCardIndex, setSelectedCardIndex] = useState(0);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AnalyticsOverview>("/api/analytics?range=6");
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your financial summary.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading) {
    return <LoadingPanel label="Loading your financial overview..." />;
  }
  if (error || !data) {
    return <ErrorPanel message={error ?? "No data available yet."} onRetry={loadData} />;
  }

  const sparkValues = data.trends.map((t) => t.surplus);
  const heroAccounts = data.accounts.slice(0, 4);
  const activeCardAccount =
    selectedCardIndex > 0 ? heroAccounts[selectedCardIndex - 1] ?? null : null;
  const greeting = getTimeGreeting();
  const displayName = user?.displayName ?? "there";

  return (
    <div className="space-y-6">
      {/* Top Personalized Greeting Header (Reference Image 2) */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <span
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-extrabold shadow-sm"
            style={{
              backgroundColor: "var(--brand-tint)",
              color: "var(--brand-text-on-tint)",
              border: "1px solid var(--border-subtle)",
            }}
            aria-hidden="true"
          >
            {getInitials(displayName)}
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-medium" style={{ color: "var(--text-secondary)" }}>
              {greeting}
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight truncate">
              {displayName}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className="hidden sm:inline-flex items-center rounded-full px-3.5 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            {formatMonthLabelID(data.month)}
          </span>
          <Link
            href="/analytics"
            className="btn-secondary rounded-full min-h-[38px] px-3.5 text-xs"
          >
            Analytics
          </Link>
        </div>
      </div>

      {/* Main Row: ATM Card Hero (Left) + Soft Ice-Blue Overview Panel (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Interactive ATM / Debit Card Hero */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          {activeCardAccount ? (
            <AtmBankCard
              variant="hero"
              title={activeCardAccount.name}
              subtitle={activeCardAccount.bankName}
              bankName={activeCardAccount.bankName}
              accountNumber={activeCardAccount.accountNumber}
              holderName={displayName}
              balance={activeCardAccount.currentBalance}
              balanceLabel="Account balance"
              badge="Active"
              privacyMode={privacyMode}
              onTogglePrivacy={togglePrivacyMode}
              className="flex-1"
            />
          ) : (
            <AtmBankCard
              variant="hero"
              isMaster
              title="Finrest Card"
              subtitle={`${data.accounts.length} ${data.accounts.length === 1 ? "account" : "accounts"} · ${formatMonthLabelID(data.month)}`}
              holderName={displayName}
              balance={data.kpi.netWorth}
              balanceLabel="Net worth"
              badge={`DTI ${data.kpi.dtiPercent}%`}
              privacyMode={privacyMode}
              onTogglePrivacy={togglePrivacyMode}
              className="flex-1"
              footerExtra={
                <div className="flex items-center justify-between gap-3 pt-1">
                  <div>
                    <p className="text-[11px] font-medium text-white/75">6-month surplus trend</p>
                    <p className="text-xs font-bold text-white mt-0.5 tabular-nums-idr">
                      Savings rate {data.kpi.savingsRatePercent}%
                    </p>
                  </div>
                  <CashflowSparkline values={sparkValues} />
                </div>
              }
            />
          )}

          {/* Card Switcher Pills (Switch between Master Card & individual ATM Cards) */}
          {heroAccounts.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto thin-scroll pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedCardIndex(0)}
                className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: selectedCardIndex === 0 ? "var(--brand-primary)" : "var(--bg-surface)",
                  color: selectedCardIndex === 0 ? "var(--brand-btn-text)" : "var(--text-secondary)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                All accounts
              </button>
              {heroAccounts.map((acc, idx) => {
                const active = selectedCardIndex === idx + 1;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setSelectedCardIndex(idx + 1)}
                    className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor: active ? "var(--brand-primary)" : "var(--bg-surface)",
                      color: active ? "var(--brand-btn-text)" : "var(--text-secondary)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    {acc.bankName} · {acc.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Soft Ice-Blue "Ringkasan Keuangan" Overview Panel (Exact Ref Image 2 Vibe) */}
        <section className="lg:col-span-5 overview-ice-panel rounded-[24px] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold tracking-tight">Financial Overview</h2>
            <span
              className="rounded-full px-3 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-secondary)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              {formatMonthLabelID(data.month)}
            </span>
          </div>

          {/* 3 Clean Inner Metric Cards */}
          <div className="grid grid-cols-3 gap-2.5">
            <div
              className="rounded-[18px] p-3 sm:p-3.5 flex flex-col justify-between gap-2"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <span className="text-[11px] font-semibold leading-tight" style={{ color: "var(--text-secondary)" }}>
                Total Balance
              </span>
              <p className="text-xs sm:text-sm font-extrabold tabular-nums-idr leading-tight truncate">
                <AnimatedIDR value={data.kpi.totalAssets} privacyMode={privacyMode} />
              </p>
              <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold" style={{ color: "var(--brand-accent)" }}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "var(--brand-accent)" }} aria-hidden="true" />
                {data.accounts.length} {data.accounts.length === 1 ? "bank" : "banks"}
              </span>
            </div>

            <div
              className="rounded-[18px] p-3 sm:p-3.5 flex flex-col justify-between gap-2"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <span className="text-[11px] font-semibold leading-tight" style={{ color: "var(--text-secondary)" }}>
                Total Debt
              </span>
              <p className="text-xs sm:text-sm font-extrabold tabular-nums-idr leading-tight truncate">
                <AnimatedIDR value={data.kpi.totalDebt} privacyMode={privacyMode} />
              </p>
              <span
                className="inline-flex items-center gap-1 text-[10.5px] font-semibold"
                style={{ color: data.kpi.totalDebt > 0 ? "var(--status-warning)" : "var(--status-success)" }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: data.kpi.totalDebt > 0 ? "var(--status-warning)" : "var(--status-success)",
                  }}
                  aria-hidden="true"
                />
                {data.kpi.totalDebt > 0 ? `DTI ${data.kpi.dtiPercent}%` : "Debt-free"}
              </span>
            </div>

            <div
              className="rounded-[18px] p-3 sm:p-3.5 flex flex-col justify-between gap-2"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <span className="text-[11px] font-semibold leading-tight" style={{ color: "var(--text-secondary)" }}>
                Surplus
              </span>
              <p
                className="text-xs sm:text-sm font-extrabold tabular-nums-idr leading-tight truncate"
                style={{
                  color: data.kpi.monthlySurplus >= 0 ? "var(--status-success)" : "var(--status-danger)",
                }}
              >
                <AnimatedIDR value={data.kpi.monthlySurplus} signed privacyMode={privacyMode} />
              </p>
              <span
                className="inline-flex items-center gap-1 text-[10.5px] font-semibold"
                style={{
                  color: data.kpi.monthlySurplus >= 0 ? "var(--status-success)" : "var(--status-danger)",
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor:
                      data.kpi.monthlySurplus >= 0 ? "var(--status-success)" : "var(--status-danger)",
                  }}
                  aria-hidden="true"
                />
                {data.kpi.savingsRatePercent}% rate
              </span>
            </div>
          </div>

          {/* Financial Health Score Compact Highlight Card */}
          <BorderGlow
            borderRadius={20}
            isLight={theme === "light"}
            backgroundColor={theme === "dark" ? "#0b172a" : "#ffffff"}
            colors={["#023e8a", "#0096c7", "#90e0ef"]}
            glowColor="195 100 45"
            glowIntensity={theme === "dark" ? 0.72 : 0.36}
            fillOpacity={theme === "dark" ? 0.2 : 0.1}
            contentClassName="p-4 flex flex-col gap-3"
            animated
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
                  Health Score
                </p>
                <p className="mt-0.5 text-lg font-extrabold tracking-tight truncate">
                  {formatHealthGradeLabel(data.healthScore.gradeLabel)}
                </p>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                  Cash runway: {data.burnRate.runwayMonths} months
                </p>
              </div>
              <GsapHealthRing score={data.healthScore.totalScore} size={62} />
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
              {data.healthScore.pillars.map((p) => {
                const pct =
                  p.status === "not_configured" ? 0 : Math.round((p.score / p.maxScore) * 100);
                return (
                  <div key={p.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate font-medium" style={{ color: "var(--text-secondary)" }}>
                        {p.label}
                      </span>
                      <span className="font-bold tabular-nums-idr">
                        {p.status === "not_configured" ? "-" : `${p.score}/${p.maxScore}`}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: "var(--bg-subtle)" }}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor:
                            p.status === "critical"
                              ? "var(--status-danger)"
                              : p.status === "warning"
                                ? "var(--status-warning)"
                                : "var(--brand-accent)",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </BorderGlow>
        </section>
      </div>

      {/* Quick Access Card (Exact Reference Image 2 "Quick Access" Card) */}
      <section aria-label="Quick access" className="surface-card rounded-[22px] p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold tracking-tight">Quick Access</h2>
          <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Shortcuts
          </span>
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
          {[
            { href: "/transactions?new=1", label: "Add Entry", icon: CashflowIcon, featured: true, mobileShow: true },
            { href: "/accounts", label: "Transfer", icon: TransferIcon, featured: false, mobileShow: true },
            { href: "/planner", label: "Payday", icon: PaydayIcon, featured: false, mobileShow: true },
            { href: "/debts", label: "Debts", icon: DebtIcon, featured: false, mobileShow: true },
            { href: "/savings", label: "Savings", icon: SavingsIcon, featured: false, mobileShow: false },
            { href: "/analytics", label: "Analytics", icon: ChartIcon, featured: false, mobileShow: false },
          ].map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className={`group flex flex-col items-center gap-2 text-center ${
                  action.mobileShow ? "" : "hidden sm:flex"
                }`}
              >
                <span
                  className="inline-flex h-13 w-13 items-center justify-center rounded-full transition-all duration-150 group-hover:-translate-y-0.5 group-active:scale-95"
                  style={
                    action.featured
                      ? {
                          backgroundColor: "var(--brand-tint)",
                          color: "var(--brand-text-on-tint)",
                          border: "1px solid color-mix(in srgb, var(--brand-accent) 22%, transparent)",
                        }
                      : {
                          backgroundColor: "var(--bg-subtle)",
                          color: "var(--text-primary)",
                          border: "1px solid var(--border-subtle)",
                        }
                  }
                >
                  <Icon size={20} />
                </span>
                <span className="text-xs font-semibold">{action.label}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Alerts: Tagihan Dekat & Budget Hampir Penuh */}
      {(data.budgetAlerts.length > 0 || data.reminders.length > 0) && (
        <section
          className={
            data.reminders.length > 0 && data.budgetAlerts.length > 0
              ? "grid grid-cols-1 lg:grid-cols-2 gap-5"
              : "grid grid-cols-1 gap-5"
          }
        >
          {data.reminders.length > 0 && (
            <SpotlightCard theme={theme} className="rounded-[22px] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Upcoming Bills</h2>
                <Link
                  href="/recurring"
                  className="text-xs font-bold hover:underline"
                  style={{ color: "var(--brand-accent)" }}
                >
                  View all
                </Link>
              </div>
              <ul className="space-y-3">
                {data.reminders.slice(0, 4).map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryAvatar name={r.title} type={r.type} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">{r.title}</p>
                        <div
                          className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {r.paymentBankName && (
                            <AccountInlineBadge
                              bankName={r.paymentBankName}
                              label={r.paymentBankName}
                            />
                          )}
                          <span>
                            {r.paymentBankName ? "· " : ""}
                            {formatDateID(r.dueDate)} · {r.urgencyLabel}
                          </span>
                        </div>
                      </div>
                    </div>
                    <span className="text-sm font-extrabold tabular-nums-idr shrink-0">
                      {formatIDR(r.amount, privacyMode)}
                    </span>
                  </li>
                ))}
              </ul>
            </SpotlightCard>
          )}

          {data.budgetAlerts.length > 0 && (
            <SpotlightCard theme={theme} className="rounded-[22px] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Budgets Near Limit</h2>
                <Link
                  href="/budgets"
                  className="text-xs font-bold hover:underline"
                  style={{ color: "var(--brand-accent)" }}
                >
                  Manage budgets
                </Link>
              </div>
              <ul className="space-y-3">
                {data.budgetAlerts.slice(0, 4).map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryAvatar name={b.categoryName} type="expense" size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">{b.categoryName}</p>
                        <p className="text-xs tabular-nums-idr" style={{ color: "var(--text-secondary)" }}>
                          {formatIDR(b.spentAmount, privacyMode)} of {formatIDR(b.limitAmount, privacyMode)}
                        </p>
                      </div>
                    </div>
                    <StatusChip tone={b.status === "overbudget" ? "danger" : "warning"}>
                      {b.usagePercent}%
                    </StatusChip>
                  </li>
                ))}
              </ul>
            </SpotlightCard>
          )}
        </section>
      )}

      {/* Visual ATM Bank Cards Gallery */}
      <GsapRevealSection>
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight">Your Cards &amp; Accounts</h2>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                Copy any account number directly from the card for daily or payday transfers.
              </p>
            </div>
            <Link
              href="/accounts"
              className="text-xs font-bold hover:underline"
              style={{ color: "var(--brand-accent)" }}
            >
              Manage accounts
            </Link>
          </div>
          {data.accounts.length === 0 ? (
            <EmptyState
              title="No accounts added yet"
              description="Add your salary account, e-wallet, or savings account on the Cards & Accounts page."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {data.accounts.slice(0, 6).map((acc) => (
                <AtmBankCard
                  key={acc.id}
                  variant="compact"
                  title={acc.name}
                  subtitle={acc.bankName}
                  bankName={acc.bankName}
                  accountNumber={acc.accountNumber}
                  holderName={displayName}
                  balance={acc.currentBalance}
                  privacyMode={privacyMode}
                />
              ))}
            </div>
          )}
        </section>
      </GsapRevealSection>

      {/* Bottom Split: Tabungan 1-ke-1 + Cashflow Terbaru */}
      <GsapRevealSection delay={0.05} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SpotlightCard theme={theme} className="rounded-[22px] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Dedicated Savings Goals</h2>
            <Link
              href="/savings"
              className="text-xs font-bold hover:underline"
              style={{ color: "var(--brand-accent)" }}
            >
              View all
            </Link>
          </div>
          {data.savingsGoals.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              No savings goals yet. Set up an emergency fund or target goal with its own dedicated account.
            </p>
          ) : (
            <ul className="space-y-4">
              {data.savingsGoals.slice(0, 4).map((g) => (
                <li key={g.id} className="flex items-center gap-3.5">
                  <CategoryAvatar name={g.name} type="saving_contribution" size="sm" />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-bold truncate">{g.name}</span>
                      <span className="font-bold tabular-nums-idr text-xs">
                        {g.progress.progressPercent}%
                      </span>
                    </div>
                    <GsapProgressBar percent={g.progress.progressPercent} heightClass="h-2" />
                    <div className="flex justify-between items-center text-xs tabular-nums-idr" style={{ color: "var(--text-secondary)" }}>
                      <AccountInlineBadge bankName={g.bankName} label={g.bankName} />
                      <span>
                        {formatIDR(g.currentAmount, privacyMode)} / {formatIDR(g.targetAmount, privacyMode)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SpotlightCard>

        <SpotlightCard theme={theme} className="rounded-[22px] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Recent Cashflow</h2>
            <Link
              href="/transactions"
              className="text-xs font-bold hover:underline"
              style={{ color: "var(--brand-accent)" }}
            >
              View all
            </Link>
          </div>
          {data.recentTransactions.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              No transactions this month yet. Tap Add Entry to log income or daily spending.
            </p>
          ) : (
            <ul className="soft-divide">
              {data.recentTransactions.slice(0, 5).map((tx) => {
                const isPos = tx.type === "income";
                const isNeutral = tx.type === "transfer" || tx.type === "saving_contribution";
                const parsedNote = parseQrisNote(tx.note);
                const title = parsedNote.cleanNote || tx.categoryName || tx.type;
                return (
                  <li key={tx.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryAvatar
                        name={tx.categoryName || title}
                        type={tx.type}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="text-sm font-bold truncate">{title}</p>
                          {parsedNote.isQris && <QrisChipBadge />}
                        </div>
                        <div
                          className="mt-1 flex flex-wrap items-center gap-1.5 text-xs"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          <span>{formatDateID(tx.date)}</span>
                          <span>·</span>
                          <AccountInlineBadge
                            bankName={tx.accountBankName}
                            label={tx.accountName}
                          />
                          {tx.destinationAccountName && (
                            <>
                              <span aria-hidden="true">→</span>
                              <AccountInlineBadge
                                bankName={tx.destinationBankName || tx.destinationAccountName}
                                label={tx.destinationAccountName}
                              />
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <span
                      className="text-sm font-extrabold tabular-nums-idr shrink-0"
                      style={{
                        color: isPos
                          ? "var(--status-success)"
                          : isNeutral
                            ? "var(--text-primary)"
                            : "var(--status-danger)",
                      }}
                    >
                      {isNeutral
                        ? formatIDR(tx.amount, privacyMode)
                        : formatSignedIDR(isPos ? tx.amount : -tx.amount, privacyMode)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </SpotlightCard>
      </GsapRevealSection>
    </div>
  );
}
