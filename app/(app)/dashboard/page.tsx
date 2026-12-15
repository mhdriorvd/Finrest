"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  formatDateID,
  formatIDR,
  formatMonthLabelID,
} from "@/src/lib/format/currency";
import { formatHealthGradeLabel } from "@/src/lib/finance/health-score";
import type { AnalyticsOverview } from "@/src/modules/analytics/service";
import {
  AnimatedIDR,
  GsapBlurStagger,
  GsapHealthRing,
  GsapProgressBar,
  GsapRevealSection,
} from "@/src/components/motion/GsapPrimitives";
import { useAppUser } from "@/src/components/layout/AppShell";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { AtmBankCard } from "@/src/components/ui/AtmBankCard";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import {
  AccountInlineBadge,
  BankLogoMark,
} from "@/src/components/ui/BankLogos";
import { parseQrisNote } from "@/src/lib/format/qris";
import { formatShortCategory } from "@/src/lib/format/category";
import {
  CashflowIcon,
  ChartIcon,
  DebtIcon,
  PaydayIcon,
  SavingsIcon,
  TransferIcon,
} from "@/src/components/ui/Icons";
import {
  CopyAccountNumber,
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  StatusChip,
} from "@/src/components/ui/Primitives";
import { FintechSelect, type FintechSelectOption } from "@/src/components/ui/FormControls";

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

const QUICK_ACTIONS = [
  { href: "/transactions?new=1", label: "Add Entry", icon: CashflowIcon, featured: true, mobileShow: true },
  { href: "/accounts", label: "Transfer", icon: TransferIcon, featured: false, mobileShow: true },
  { href: "/planner", label: "Payday", icon: PaydayIcon, featured: false, mobileShow: true },
  { href: "/debts", label: "Debts", icon: DebtIcon, featured: false, mobileShow: true },
  { href: "/savings", label: "Savings", icon: SavingsIcon, featured: false, mobileShow: false },
  { href: "/analytics", label: "Analytics", icon: ChartIcon, featured: false, mobileShow: false },
] as const;

export default function DashboardPage() {
  const user = useAppUser();
  const { privacyMode, togglePrivacyMode } = useAppPreferences();
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string>("all");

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
  const activeCardAccount =
    selectedCardId !== "all"
      ? data.accounts.find((acc) => acc.id === selectedCardId) ?? null
      : null;

  const cardDropdownOptions: FintechSelectOption[] = [
    {
      value: "all",
      label: "Finrest Card · All accounts",
      description: `${data.accounts.length} ${data.accounts.length === 1 ? "account" : "accounts"} · Net worth`,
      trailing: formatIDR(data.kpi.netWorth, privacyMode),
      leading: (
        <span
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] text-sm font-bold leading-[1.2] text-white"
          style={{ background: "linear-gradient(135deg, #023E8A 0%, #0077B6 100%)" }}
          aria-hidden="true"
        >
          F
        </span>
      ),
      searchText: "finrest all accounts net worth master",
    },
    ...data.accounts.map((acc) => ({
      value: acc.id,
      label: acc.name,
      description: acc.bankName,
      trailing: formatIDR(acc.currentBalance, privacyMode),
      leading: <BankLogoMark bankName={acc.bankName} size="xs" />,
      searchText: `${acc.name} ${acc.bankName}`,
    })),
  ];
  const greeting = getTimeGreeting();
  const displayName = user?.displayName ?? "there";

  const flowTotal = Math.max(1, data.kpi.monthlyIncome + data.kpi.monthlyExpense);
  const incomeSharePct =
    data.kpi.monthlyIncome === 0 && data.kpi.monthlyExpense === 0
      ? 50
      : Math.round((data.kpi.monthlyIncome / flowTotal) * 100);
  const expenseSharePct = 100 - incomeSharePct;

  return (
    <div className="space-y-5">
      {/* Compact Greeting Bar (no duplicate avatar) */}
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
            {greeting}
          </p>
          <h1 className="text-[28px] font-bold leading-[1.2] tracking-[-0.025em] truncate">
            {displayName}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className="inline-flex items-center rounded-full px-3 py-1.5 text-sm font-bold leading-[1.5]"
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
            className="hidden sm:inline-flex btn-secondary min-h-[38px] px-3.5 text-sm"
          >
            Full Analytics
          </Link>
        </div>
      </div>

      {/* Primary Asymmetric Bento Showcase Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols: Card Dropdown + Hero ATM Card + Frameless Quick Actions */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="space-y-2.5">
            {/* Card Selector Dropdown */}
            {data.accounts.length > 0 && (
              <FintechSelect
                id="dashboard-card-switcher"
                ariaLabel="Select card preview"
                value={activeCardAccount ? activeCardAccount.id : "all"}
                onChange={setSelectedCardId}
                options={cardDropdownOptions}
                searchPlaceholder="Search card or bank..."
              />
            )}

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
                footerExtra={
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div>
                      <p className="text-xs font-normal leading-[1.5] text-white/80">6-month surplus trend</p>
                      <p className="text-xs font-bold leading-[1.2] text-white mt-0.5 tabular-nums-idr">
                        Savings rate {data.kpi.savingsRatePercent}%
                      </p>
                    </div>
                    <CashflowSparkline values={sparkValues} />
                  </div>
                }
              />
            )}
          </div>

          {/* Frameless Quick Actions directly on canvas (no redundant card box) */}
          <nav aria-label="Quick actions" className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
            {QUICK_ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className={`group flex flex-col items-center gap-1.5 rounded-[16px] px-2 py-3 text-center transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.97] ${
                    action.mobileShow ? "" : "hidden sm:flex"
                  }`}
                  style={
                    action.featured
                      ? {
                          backgroundColor: "var(--brand-tint)",
                          color: "var(--brand-text-on-tint)",
                          border: "1px solid color-mix(in srgb, var(--brand-accent) 26%, transparent)",
                        }
                      : {
                          backgroundColor: "var(--bg-surface)",
                          color: "var(--text-primary)",
                          border: "1px solid var(--border-subtle)",
                        }
                  }
                >
                  <Icon
                    size={19}
                    strokeWidth={action.featured ? 2.2 : 1.85}
                    className="shrink-0"
                  />
                  <span className="text-sm font-bold leading-[1.2]">
                    {action.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right 5 Cols: Two Clean Flat Bento Tiles (zero nested card-in-card) */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Bento Tile 1: Monthly Pulse + Live Income/Expense Ratio */}
          <section className="bento-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-bold leading-[1.2] tracking-tight">Monthly Pulse</h2>
              <StatusChip tone={data.kpi.monthlySurplus >= 0 ? "success" : "danger"}>
                {data.kpi.savingsRatePercent}% saved
              </StatusChip>
            </div>

            {/* Bold Untruncated Primary KPI Pair */}
            <div className="grid grid-cols-2 gap-4">
              <div className="min-w-0">
                <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                  Total Balance
                </p>
                <p className="mt-1 text-xl font-bold tracking-[-0.02em] tabular-nums-idr leading-[1.2]">
                  <AnimatedIDR value={data.kpi.totalAssets} privacyMode={privacyMode} />
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                  Monthly Surplus
                </p>
                <p
                  className="mt-1 text-xl font-bold tracking-[-0.02em] tabular-nums-idr leading-[1.2]"
                  style={{
                    color:
                      data.kpi.monthlySurplus > 0
                        ? "var(--money-income)"
                        : data.kpi.monthlySurplus < 0
                          ? "var(--money-expense)"
                          : "var(--text-primary)",
                  }}
                >
                  <AnimatedIDR value={Math.abs(data.kpi.monthlySurplus)} privacyMode={privacyMode} />
                </p>
              </div>
            </div>

            {/* Segmented Cashflow Proportion Bar */}
            <div className="space-y-2 pt-1">
              <div
                className="flex h-2 w-full overflow-hidden rounded-full gap-0.5"
                style={{ backgroundColor: "var(--bg-subtle)" }}
                aria-hidden="true"
              >
                <span
                  className="h-full rounded-l-full transition-all duration-500"
                  style={{
                    width: `${incomeSharePct}%`,
                    backgroundColor: "var(--chart-income)",
                  }}
                />
                <span
                  className="h-full rounded-r-full transition-all duration-500"
                  style={{
                    width: `${expenseSharePct}%`,
                    backgroundColor: "var(--chart-expense)",
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-sm leading-[1.5] tabular-nums-idr">
                <span className="inline-flex items-center gap-1.5 font-normal" style={{ color: "var(--text-secondary)" }}>
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--chart-income)" }} aria-hidden="true" />
                  In {formatIDR(data.kpi.monthlyIncome, privacyMode)}
                </span>
                <span className="inline-flex items-center gap-1.5 font-normal" style={{ color: "var(--text-secondary)" }}>
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--chart-expense)" }} aria-hidden="true" />
                  Out {formatIDR(data.kpi.monthlyExpense, privacyMode)}
                </span>
              </div>
            </div>

            {/* Clean Hairline Footer: Total Debt */}
            <div
              className="pt-3 flex items-center justify-between gap-2 text-sm leading-[1.5]"
              style={{ borderTop: "1px solid var(--border-subtle)" }}
            >
              <span style={{ color: "var(--text-secondary)" }} className="font-normal">
                Active Debt
              </span>
              <div className="flex items-center gap-2 tabular-nums-idr">
                <span className="font-bold">
                  {formatIDR(data.kpi.totalDebt, privacyMode)}
                </span>
                <span
                  className="font-bold"
                  style={{
                    color:
                      data.kpi.totalDebt > 0 ? "var(--status-warning)" : "var(--status-success)",
                  }}
                >
                  {data.kpi.totalDebt > 0 ? `DTI ${data.kpi.dtiPercent}%` : "Debt-free"}
                </span>
              </div>
            </div>
          </section>

          {/* Bento Tile 2: Clean Financial Health Tile (no nested BorderGlow) */}
          <section className="bento-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p
                  className="text-sm font-normal leading-[1.5]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Financial Health
                </p>
                <p className="mt-0.5 text-xl font-bold leading-[1.2] tracking-tight truncate">
                  {formatHealthGradeLabel(data.healthScore.gradeLabel)}
                </p>
                <p className="text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                  Cash runway: {data.burnRate.runwayMonths} months
                </p>
              </div>
              <GsapHealthRing score={data.healthScore.totalScore} size={58} />
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm leading-[1.5]">
              {data.healthScore.pillars.map((p) => {
                const pct =
                  p.status === "not_configured" ? 0 : Math.round((p.score / p.maxScore) * 100);
                return (
                  <div key={p.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate font-normal" style={{ color: "var(--text-secondary)" }}>
                        {p.label}
                      </span>
                      <span className="font-bold tabular-nums-idr">
                        {p.status === "not_configured" ? "-" : `${p.score}/${p.maxScore}`}
                      </span>
                    </div>
                    <div
                      className="h-1.5 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: "var(--bg-subtle)" }}
                    >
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
          </section>
        </div>
      </div>

      {/* Conditional Smart Alerts Strip */}
      {(data.budgetAlerts.length > 0 || data.reminders.length > 0) && (
        <GsapRevealSection blur={8} y={16}>
          <section
            className={
              data.reminders.length > 0 && data.budgetAlerts.length > 0
                ? "grid grid-cols-1 lg:grid-cols-2 gap-5"
                : "grid grid-cols-1 gap-5"
            }
          >
          {data.reminders.length > 0 && (
            <div className="bento-card p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold leading-[1.2] tracking-tight">Upcoming Bills</h2>
                <Link
                  href="/recurring"
                  className="text-sm font-bold leading-[1.5] hover:underline"
                  style={{ color: "var(--brand-accent)" }}
                >
                  View all
                </Link>
              </div>
              <ul className="soft-divide">
                {data.reminders.slice(0, 4).map((r) => (
                  <li key={r.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryAvatar name={r.title} type={r.type} size="sm" />
                      <div className="min-w-0">
                        <p className="text-base font-bold leading-[1.5] truncate">{r.title}</p>
                        <div
                          className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm font-normal leading-[1.5]"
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
                    <span className="text-base font-bold leading-[1.5] tabular-nums-idr shrink-0">
                      {formatIDR(r.amount, privacyMode)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data.budgetAlerts.length > 0 && (
            <div className="bento-card p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold leading-[1.2] tracking-tight">Budgets Near Limit</h2>
                <Link
                  href="/budgets"
                  className="text-sm font-bold leading-[1.5] hover:underline"
                  style={{ color: "var(--brand-accent)" }}
                >
                  Manage budgets
                </Link>
              </div>
              <ul className="soft-divide">
                {data.budgetAlerts.slice(0, 4).map((b) => (
                  <li key={b.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryAvatar name={b.categoryName} type="expense" icon={b.categoryIcon} size="sm" />
                      <div className="min-w-0">
                        <p className="text-base font-bold leading-[1.5] truncate">
                          {formatShortCategory(b.categoryName)}
                        </p>
                        <p className="text-sm font-normal leading-[1.5] tabular-nums-idr" style={{ color: "var(--text-secondary)" }}>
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
            </div>
          )}
          </section>
        </GsapRevealSection>
      )}

      {/* Compact Accounts Balances Strip (distinct from full ATM gallery on /accounts) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold leading-[1.2] tracking-tight">Account Balances</h2>
          <Link
            href="/accounts"
            className="text-sm font-bold leading-[1.5] hover:underline"
            style={{ color: "var(--brand-accent)" }}
          >
            All cards &amp; accounts
          </Link>
        </div>
        {data.accounts.length === 0 ? (
          <EmptyState
            title="No accounts added yet"
            description="Add your salary account, e-wallet, or savings account on the Cards & Accounts page."
          />
        ) : (
          <GsapBlurStagger
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5"
            refreshKey={data.accounts.length}
          >
              {data.accounts.slice(0, 6).map((acc) => (
                <article
                  key={acc.id}
                  className="bento-card bento-card-interactive p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <BankLogoMark bankName={acc.bankName} size="sm" />
                      <div className="min-w-0">
                        <h3 className="text-base font-bold leading-[1.2] truncate">{acc.name}</h3>
                        <p className="text-sm font-normal leading-[1.5] truncate" style={{ color: "var(--text-secondary)" }}>
                          {acc.bankName}
                        </p>
                      </div>
                    </div>
                    <p className="text-base font-bold leading-[1.2] tabular-nums-idr shrink-0">
                      {formatIDR(acc.currentBalance, privacyMode)}
                    </p>
                  </div>

                  {acc.accountNumber.trim() && (
                    <div
                      className="pt-2.5 flex items-center justify-between"
                      style={{ borderTop: "1px solid var(--border-subtle)" }}
                    >
                      <CopyAccountNumber accountNumber={acc.accountNumber} compact />
                    </div>
                  )}
                </article>
              ))}
          </GsapBlurStagger>
        )}
      </section>

      {/* Bottom Asymmetric Bento Split: Recent Cashflow (7 cols) + Dedicated Savings (5 cols) */}
      <GsapRevealSection delay={0.04} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-7 bento-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold leading-[1.2] tracking-tight">Recent Cashflow</h2>
            <Link
              href="/transactions"
              className="text-sm font-bold leading-[1.5] hover:underline"
              style={{ color: "var(--brand-accent)" }}
            >
              View ledger
            </Link>
          </div>
          {data.recentTransactions.length === 0 ? (
            <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
              No transactions this month yet. Tap Add Entry to log income or daily spending.
            </p>
          ) : (
            <ul className="soft-divide">
              {data.recentTransactions.slice(0, 6).map((tx) => {
                const isPos = tx.type === "income";
                const isNeutral = tx.type === "transfer" || tx.type === "saving_contribution";
                const parsedNote = parseQrisNote(tx.note);
                const shortCat = tx.categoryName ? formatShortCategory(tx.categoryName) : tx.type;
                const title = parsedNote.cleanNote || shortCat;
                return (
                  <li key={tx.id} className="py-3 first:pt-0 last:pb-0 flex items-center gap-3">
                    <CategoryAvatar
                      name={tx.categoryName || title}
                      type={tx.type}
                      icon={tx.categoryIcon}
                      size="sm"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="text-base font-bold leading-[1.5] tracking-[-0.01em] truncate min-w-0">
                          {title}
                        </p>
                        <span
                          className="text-base font-bold leading-[1.5] tabular-nums-idr shrink-0"
                          style={{
                            color: isPos
                              ? "var(--money-income)"
                              : isNeutral
                                ? "var(--text-secondary)"
                                : "var(--money-expense)",
                          }}
                        >
                          {formatIDR(tx.amount, privacyMode)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 min-h-[21px]">
                        <div
                          className="flex items-center gap-1.5 min-w-0 overflow-hidden text-sm font-normal leading-[1.5]"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          <span className="shrink-0">{formatDateID(tx.date)}</span>
                          <span className="opacity-45 shrink-0" aria-hidden="true">
                            ·
                          </span>
                          <span className="min-w-0 truncate">
                            {tx.accountName}
                            {tx.destinationAccountName ? ` → ${tx.destinationAccountName}` : ""}
                          </span>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="lg:col-span-5 bento-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold leading-[1.2] tracking-tight">Dedicated Savings</h2>
            <Link
              href="/savings"
              className="text-sm font-bold leading-[1.5] hover:underline"
              style={{ color: "var(--brand-accent)" }}
            >
              View goals
            </Link>
          </div>
          {data.savingsGoals.length === 0 ? (
            <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
              No savings goals yet. Set up an emergency fund or target goal with its own dedicated account.
            </p>
          ) : (
            <ul className="space-y-4">
              {data.savingsGoals.slice(0, 4).map((g) => (
                <li key={g.id} className="flex items-center gap-3">
                  <CategoryAvatar name={g.name} type="saving_contribution" size="sm" />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-base leading-[1.5]">
                      <span className="font-bold truncate">{g.name}</span>
                      <span className="font-bold tabular-nums-idr text-sm">
                        {g.progress.progressPercent}%
                      </span>
                    </div>
                    <GsapProgressBar percent={g.progress.progressPercent} heightClass="h-1.5" />
                    <div
                      className="flex justify-between items-center gap-2 text-sm font-normal leading-[1.5] tabular-nums-idr"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <AccountInlineBadge bankName={g.bankName} label={g.bankName} />
                      <span className="truncate">
                        {formatIDR(g.currentAmount, privacyMode)} / {formatIDR(g.targetAmount, privacyMode)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </GsapRevealSection>
    </div>
  );
}
