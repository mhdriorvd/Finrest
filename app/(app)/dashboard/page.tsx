"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  formatAmount,
  formatMonthLabelID,
  formatShortDate,
  getCurrentMonthISO,
} from "@/src/lib/format/currency";
import { describeWeakestPillar, formatHealthGradeLabel } from "@/src/lib/finance/health-score";
import type { AnalyticsOverview } from "@/src/modules/analytics/service";
import {
  AnimatedIDR,
  GsapProgressBar,
  GsapRevealSection,
} from "@/src/components/motion/GsapPrimitives";
import { useAppUser } from "@/src/components/layout/AppShell";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { AtmBankCard } from "@/src/components/ui/AtmBankCard";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import { AccountInlineBadge, BankLogoMark } from "@/src/components/ui/BankLogos";
import { netColor, otherAccountLabel } from "@/src/lib/format/ledger";
import { LedgerRow } from "@/src/components/transactions/LedgerRow";
import { formatShortCategory } from "@/src/lib/format/category";
import { urgencyColor } from "@/src/lib/format/reminder";
import { ErrorPanel, LoadingPanel, StatusChip } from "@/src/components/ui/Primitives";
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, FinrestMark } from "@/src/components/ui/Icons";

const ALL_ACCOUNTS = "all";

/** A row that opens a page: as wide as its card, so the pressed colour reaches the edges. */
const ROW_LINK =
  "@container -mx-2.5 flex min-h-[56px] items-center gap-3 rounded-[12px] px-2.5 py-2 transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)]";

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning,";
  if (hour < 18) return "Good afternoon,";
  return "Good evening,";
}

function SectionHeading({
  title,
  href,
  linkLabel,
}: {
  title: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-xl font-bold leading-[1.2] tracking-tight">{title}</h2>
      <Link
        href={href}
        className="tap-target shrink-0 text-sm font-bold leading-[1.5] hover:underline"
        style={{ color: "var(--brand-accent)" }}
      >
        {linkLabel}
      </Link>
    </div>
  );
}

function FlowAmount({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
      {children}
    </span>
  );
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
  const { privacyMode, togglePrivacyMode } = useAppPreferences();
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chosenAccountId, setChosenAccountId] = useState(ALL_ACCOUNTS);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const accountsRef = useRef<HTMLDivElement | null>(null);
  const accountsToggleRef = useRef<HTMLButtonElement | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AnalyticsOverview>(
        `/api/analytics?month=${getCurrentMonthISO()}&range=6`
      );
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

  useEffect(() => {
    if (!accountsOpen) return;
    function handleOutside(e: Event) {
      if (!accountsRef.current?.contains(e.target as Node)) setAccountsOpen(false);
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setAccountsOpen(false);
      accountsToggleRef.current?.focus();
    }
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("focusin", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("focusin", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountsOpen]);

  if (loading) {
    return <LoadingPanel label="Loading your financial overview..." />;
  }
  if (error || !data) {
    return <ErrorPanel message={error ?? "No data available yet."} onRetry={loadData} />;
  }

  const { monthlyIncome, monthlyExpense, monthlySurplus, totalAssets } = data.kpi;
  const flowTotal = monthlyIncome + monthlyExpense;
  const displayName = user?.displayName ?? "there";
  const chosenAccount = data.accounts.find((acc) => acc.id === chosenAccountId) ?? null;

  const accountChoices = [
    {
      id: ALL_ACCOUNTS,
      name: "Finrest Card",
      logo: (
        <span
          className="inline-flex h-6 w-9 shrink-0 items-center justify-center rounded-[7px]"
          style={{ background: "linear-gradient(135deg, #023E8A 0%, #0077B6 100%)" }}
          aria-hidden="true"
        >
          <FinrestMark size={18} onBlue />
        </span>
      ),
    },
    ...data.accounts.map((acc) => ({
      id: acc.id,
      name: acc.name,
      logo: <BankLogoMark bankName={acc.bankName} size="xs" />,
    })),
  ];

  function chooseAccount(id: string) {
    setChosenAccountId(id);
    setAccountsOpen(false);
    accountsToggleRef.current?.focus({ preventScroll: true });
  }

  // The four parts and what to do about them are at the top of Analytics.
  const health = (
    <Link href="/analytics" className="bento-card bento-card-interactive block p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold leading-[1.2] tracking-tight">Financial Health</h2>
        <ChevronRightIcon size={18} className="shrink-0" style={{ color: "var(--brand-accent)" }} />
      </div>
      <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 text-base font-bold leading-[1.5]">
        <span>{formatHealthGradeLabel(data.healthScore.gradeLabel)}</span>
        <span className="text-sm tabular-nums-idr">{data.healthScore.totalScore} of 100</span>
      </p>
      <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
        {describeWeakestPillar(data.healthScore.pillars)}
      </p>
    </Link>
  );

  return (
    <div className="space-y-5">
      <div className="min-w-0">
        <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
          {getTimeGreeting()}
        </p>
        <h1 className="text-[length:var(--type-title)] font-bold leading-[1.2] tracking-[-0.025em] truncate">
          {displayName}
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-3 lg:col-span-7">
          <section aria-label="Your accounts">
            {data.accounts.length === 0 ? (
              <Link
                href="/accounts"
                className="bento-card bento-card-interactive flex items-center justify-between gap-3 p-4"
              >
                <span className="min-w-0">
                  <span className="block text-base font-bold leading-[1.2]">No accounts added yet</span>
                  <span
                    className="mt-0.5 block text-sm font-normal leading-[1.5]"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Add a debit card or e-wallet to track balances.
                  </span>
                </span>
                <span
                  className="shrink-0 text-sm font-bold leading-[1.5]"
                  style={{ color: "var(--brand-accent)" }}
                >
                  Add card
                </span>
              </Link>
            ) : (
              <div ref={accountsRef} className="relative">
                <button
                  ref={accountsToggleRef}
                  type="button"
                  onClick={() => setAccountsOpen((open) => !open)}
                  aria-expanded={accountsOpen}
                  aria-controls="home-account-list"
                  className="bento-card bento-card-interactive flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left"
                >
                  <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
                    {data.accounts.slice(0, 3).map((acc) => (
                      <BankLogoMark key={acc.id} bankName={acc.bankName} size="xs" />
                    ))}
                    {data.accounts.length > 3 && (
                      <span
                        className="pl-1 text-sm font-bold leading-[1.5]"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        +{data.accounts.length - 3}
                      </span>
                    )}
                  </span>
                  <span
                    className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-bold leading-[1.5]"
                    style={{ color: "var(--brand-accent)" }}
                  >
                    View cards
                    <ChevronDownIcon
                      size={16}
                      className={`transition-transform duration-200 ${accountsOpen ? "rotate-180" : ""}`}
                    />
                  </span>
                </button>
                {/* Small and over the page, so nothing below moves. The card shows the balance. */}
                <ul
                  id="home-account-list"
                  hidden={!accountsOpen}
                  data-lenis-prevent
                  className="fintech-popover thin-scroll absolute right-0 top-full z-30 mt-1.5 max-h-[246px] w-[220px] overflow-y-auto p-1.5"
                >
                  {accountChoices.map((choice) => {
                    const active = (chosenAccount?.id ?? ALL_ACCOUNTS) === choice.id;
                    return (
                      <li key={choice.id}>
                        <button
                          type="button"
                          onClick={() => chooseAccount(choice.id)}
                          aria-pressed={active}
                          className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-[11px] px-2.5 text-left text-sm leading-[1.5] transition-colors focus-visible:outline-offset-[-2px] ${
                            active
                              ? "bg-[var(--brand-tint)] font-bold text-[var(--brand-text-on-tint)]"
                              : "font-normal hover:bg-[var(--bg-subtle)]"
                          }`}
                        >
                          <span className="flex w-9 shrink-0 justify-center">{choice.logo}</span>
                          <span className="min-w-0 flex-1 truncate">{choice.name}</span>
                          {active && <CheckIcon size={15} className="shrink-0" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>

          {chosenAccount ? (
            <AtmBankCard
              variant="hero"
              title={chosenAccount.name}
              subtitle={chosenAccount.bankName}
              bankName={chosenAccount.bankName}
              accountNumber={chosenAccount.accountNumber}
              holderName={displayName}
              balance={chosenAccount.currentBalance}
              balanceLabel="Account balance"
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
              balance={totalAssets}
              balanceLabel="Total balance"
              badge={`DTI ${data.healthScore.dtiPercent}%`}
              privacyMode={privacyMode}
              onTogglePrivacy={togglePrivacyMode}
              footerExtra={
                <div className="flex items-center justify-between gap-3 pt-1">
                  <div>
                    <p className="text-xs font-normal leading-[1.5] text-white/80">
                      6-month surplus trend
                    </p>
                    <p className="mt-0.5 text-xs font-bold leading-[1.2] text-white tabular-nums-idr">
                      Savings rate {data.healthScore.savingsRatePercent}%
                    </p>
                  </div>
                  <CashflowSparkline values={data.trends.map((t) => t.surplus)} />
                </div>
              }
            />
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-5 lg:col-span-5">
          <section
            aria-labelledby="home-month"
            className="bento-card @container flex min-w-0 flex-col gap-4 p-5"
          >
            <div>
              <h2
                id="home-month"
                className="text-sm font-normal leading-[1.5]"
                style={{ color: "var(--text-secondary)" }}
              >
                {monthlySurplus < 0 ? "Overspent this month" : "Left this month"}
              </h2>
              <p
                className="text-[length:min(calc(var(--type-display)_-_0.25rem),11cqw)] font-bold tracking-[-0.03em] leading-[1.2] tabular-nums-idr"
                style={{ color: netColor(monthlySurplus) }}
              >
                <AnimatedIDR value={Math.abs(monthlySurplus)} privacyMode={privacyMode} />
              </p>
            </div>

            <div className="space-y-2">
              <div
                className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full"
                style={{ backgroundColor: "var(--bg-subtle)" }}
                aria-hidden="true"
              >
                {monthlyIncome > 0 && (
                  <span
                    className="h-full min-w-1 transition-all duration-500"
                    style={{
                      width: `${(monthlyIncome / flowTotal) * 100}%`,
                      backgroundColor: "var(--chart-income)",
                    }}
                  />
                )}
                {monthlyExpense > 0 && (
                  <span
                    className="h-full min-w-1 transition-all duration-500"
                    style={{
                      width: `${(monthlyExpense / flowTotal) * 100}%`,
                      backgroundColor: "var(--chart-expense)",
                    }}
                  />
                )}
              </div>
              <div
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 whitespace-nowrap text-sm font-bold leading-[1.5] tabular-nums-idr"
                style={{ color: "var(--text-secondary)" }}
              >
                <FlowAmount color="var(--chart-income)">
                  In {formatAmount(monthlyIncome, privacyMode)}
                </FlowAmount>
                <FlowAmount color="var(--chart-expense)">
                  Out {formatAmount(monthlyExpense, privacyMode)}
                </FlowAmount>
              </div>
            </div>
          </section>
          <div className="max-lg:hidden lg:flex lg:flex-1 lg:flex-col [&>*]:lg:flex-1">{health}</div>
        </div>
      </div>

      {(data.reminders.length > 0 || data.budgetAlerts.length > 0) && (
        <GsapRevealSection
          blur={8}
          y={16}
          className={`grid grid-cols-1 items-start gap-5 ${
            data.reminders.length > 0 && data.budgetAlerts.length > 0 ? "lg:grid-cols-2" : ""
          }`}
        >
          {data.reminders.length > 0 && (
            <section className="bento-card min-w-0 space-y-2 p-5 pb-3">
              <SectionHeading title="Upcoming Bills" href="/recurring" linkLabel="View all" />
              <ul>
                {data.reminders.slice(0, 4).map((r) => (
                  <li key={r.id}>
                    <Link href="/recurring" className={ROW_LINK}>
                      <CategoryAvatar
                        name={r.categoryName ?? r.title}
                        type={r.type}
                        icon={r.categoryIcon}
                        size="sm"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block max-w-[55cqw] truncate text-base font-bold leading-[1.5]">
                          {r.title}
                        </span>
                        <span
                          className="block text-sm font-bold leading-[1.5]"
                          style={{ color: urgencyColor(r.urgency) }}
                        >
                          {r.urgencyLabel}
                        </span>
                      </span>
                      <span className="shrink-0 text-base font-bold leading-[1.5] tabular-nums-idr">
                        {formatAmount(r.amount, privacyMode)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {data.budgetAlerts.length > 0 && (
            <section className="bento-card min-w-0 space-y-2 p-5 pb-3">
              <SectionHeading title="Budgets Near Limit" href="/budgets" linkLabel="View all" />
              <ul>
                {data.budgetAlerts.slice(0, 4).map((b) => (
                  <li key={b.id}>
                    <Link href="/budgets" className={ROW_LINK}>
                      <CategoryAvatar name={b.categoryName} type="expense" icon={b.categoryIcon} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block max-w-[55cqw] truncate text-base font-bold leading-[1.5]">
                          {formatShortCategory(b.categoryName)}
                        </span>
                        <span
                          className="block text-sm font-normal leading-[1.5] tabular-nums-idr"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {formatAmount(b.spentAmount, privacyMode)} of{" "}
                          {formatAmount(b.limitAmount, privacyMode)}
                        </span>
                      </span>
                      <StatusChip tone={b.status === "overbudget" ? "danger" : "warning"}>
                        {b.usagePercent}%
                      </StatusChip>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </GsapRevealSection>
      )}

      <GsapRevealSection delay={0.04} className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <section className="bento-card min-w-0 space-y-4 p-5 lg:col-span-7">
          <SectionHeading title="Recent Cashflow" href="/transactions" linkLabel="View ledger" />
          {data.recentTransactions.length === 0 ? (
            <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
              No transactions this month yet. Use the + button to add your first one.
            </p>
          ) : (
            <ul className="space-y-5">
              {data.recentTransactions.slice(0, 4).map((tx) => (
                <li key={tx.id} className="@container flex items-center gap-3">
                  <LedgerRow
                    tx={tx}
                    detail={`${formatShortDate(tx.date)} · ${otherAccountLabel(tx, "")}`}
                    privacyMode={privacyMode}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex min-w-0 flex-col gap-5 lg:col-span-5">
          <section className="bento-card space-y-4 p-5">
            <SectionHeading title="Savings Goals" href="/savings" linkLabel="View goals" />
            {data.savingsGoals.length === 0 ? (
              <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                No savings goals yet. Set up an emergency fund or target goal with its own dedicated account.
              </p>
            ) : (
              <ul className="space-y-4">
                {data.savingsGoals.slice(0, 4).map((g) => (
                  <li key={g.id} className="flex items-center gap-3">
                    <CategoryAvatar name={g.name} type="saving_contribution" size="sm" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-base leading-[1.5]">
                        <span className="truncate font-bold">{g.name}</span>
                        <span className="text-sm font-bold tabular-nums-idr">
                          {g.progress.progressPercent}%
                        </span>
                      </div>
                      <GsapProgressBar percent={g.progress.progressPercent} heightClass="h-1.5" />
                      <div
                        className="flex flex-wrap items-center justify-between gap-x-2 text-sm font-normal leading-[1.5] tabular-nums-idr"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        <AccountInlineBadge bankName={g.bankName} label={g.bankName} />
                        <span className="whitespace-nowrap">
                          {formatAmount(g.currentAmount, privacyMode)} of{" "}
                          {formatAmount(g.targetAmount, privacyMode)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="lg:hidden">{health}</div>
        </div>
      </GsapRevealSection>
    </div>
  );
}
