"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { formatAmount, formatIDR, formatShortDate } from "@/src/lib/format/currency";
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
import { ChevronRightIcon } from "@/src/components/ui/Icons";
import { FintechSelect, type FintechSelectOption } from "@/src/components/ui/FormControls";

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

export default function DashboardPage() {
  const user = useAppUser();
  const { privacyMode } = useAppPreferences();
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chosenAccountId, setChosenAccountId] = useState(ALL_ACCOUNTS);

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

  const { monthlyIncome, monthlyExpense, monthlySurplus, totalAssets } = data.kpi;
  const flowTotal = monthlyIncome + monthlyExpense;
  const displayName = user?.displayName ?? "there";
  const chosenAccount = data.accounts.find((acc) => acc.id === chosenAccountId) ?? null;
  const chosenName = chosenAccount?.name ?? "All accounts";

  const accountOptions: FintechSelectOption[] = [
    {
      value: ALL_ACCOUNTS,
      label: "All accounts",
      trailing: formatIDR(totalAssets, privacyMode),
      leading: (
        <span
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] border border-white/25 text-sm font-bold leading-[1.2] text-white"
          style={{ background: "linear-gradient(135deg, #023E8A 0%, #0077B6 100%)" }}
          aria-hidden="true"
        >
          F
        </span>
      ),
    },
    ...data.accounts.map((acc) => ({
      value: acc.id,
      label: acc.name,
      description: acc.bankName === acc.name ? undefined : acc.bankName,
      trailing: formatIDR(acc.currentBalance, privacyMode),
      leading: <BankLogoMark bankName={acc.bankName} size="xs" />,
      searchText: acc.bankName,
    })),
  ];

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
          <div className="min-h-0 flex-1">
            <AtmBankCard
              variant="hero"
              isMaster={!chosenAccount}
              title={chosenName}
              bankName={chosenAccount?.bankName}
              accountNumber={chosenAccount?.accountNumber}
              balance={chosenAccount ? chosenAccount.currentBalance : totalAssets}
              balanceLabel={chosenAccount ? "Account balance" : "Total balance"}
              privacyMode={privacyMode}
              heading={
                data.accounts.length > 0 ? (
                  <FintechSelect
                    id="dashboard-account"
                    className="min-w-0"
                    onCard
                    ariaLabel={`Account on the card: ${chosenName}`}
                    value={chosenAccount?.id ?? ALL_ACCOUNTS}
                    onChange={setChosenAccountId}
                    options={accountOptions}
                    minPanelWidth={310}
                    searchPlaceholder="Search account or bank..."
                  />
                ) : undefined
              }
            />
          </div>
          {data.accounts.length === 0 && (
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
          )}
        </div>

        <section
          aria-labelledby="home-month"
          className="bento-card @container flex min-w-0 flex-col justify-between gap-4 p-5 lg:col-span-5"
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
              className="text-[length:min(var(--type-display),11cqw)] font-bold tracking-[-0.03em] leading-[1.2] tabular-nums-idr"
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
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 whitespace-nowrap text-sm font-normal leading-[1.5] tabular-nums-idr"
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
                      <CategoryAvatar name={r.title} type={r.type} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block max-w-[55cqw] truncate text-base font-bold leading-[1.5]">
                          {/* Every row here is a payment, so the word only takes room. */}
                          {r.source === "debt" ? r.title.replace(/ payment$/, "") : r.title}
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

          {/* The four parts and what to do about them are at the top of Analytics. */}
          <Link
            href="/analytics"
            className="bento-card bento-card-interactive block p-5"
          >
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
        </div>
      </GsapRevealSection>
    </div>
  );
}
