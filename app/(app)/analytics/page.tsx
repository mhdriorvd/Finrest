"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiRequest } from "@/src/lib/api/client";
import { formatIDR, formatMonthLabelID, getCurrentMonthISO } from "@/src/lib/format/currency";
import { formatShortCategory } from "@/src/lib/format/category";
import { splitTopCategories } from "@/src/lib/format/category-share";
import { formatHealthGradeLabel } from "@/src/lib/finance/health-score";
import type { AnalyticsOverview } from "@/src/modules/analytics/service";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import {
  AnimatedIDR,
  GsapHealthRing,
  GsapRevealSection,
} from "@/src/components/motion/GsapPrimitives";
import { MotionTabPill } from "@/src/components/motion/MotionPrimitives";
import { ErrorPanel, LoadingPanel, PageHeader, StatusChip } from "@/src/components/ui/Primitives";
import {
  CategoryAvatar,
  resolveCategoryMeta,
  type CategoryToneFamily,
} from "@/src/components/ui/CategoryAvatar";
import { FintechMonthPicker } from "@/src/components/ui/FormControls";
import { ChevronDownIcon } from "@/src/components/ui/Icons";

/** The colour of a category in the donut, near the tint of its icon elsewhere. */
const TONE_SLOTS: Record<CategoryToneFamily, number> = {
  ocean: 0,
  amber: 1,
  indigo: 2,
  slate: 3,
  rose: 4,
};

const TOOLTIP_STYLE = {
  backgroundColor: "var(--bg-surface-strong)",
  borderColor: "var(--border-control)",
  borderRadius: "12px",
  boxShadow: "var(--shadow-popover)",
  color: "var(--text-primary)",
  fontSize: "14px",
  lineHeight: 1.5,
};

export default function AnalyticsPage() {
  const { privacyMode } = useAppPreferences();
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [range, setRange] = useState<6 | 12>(6);
  const [restOpen, setRestOpen] = useState(false);
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AnalyticsOverview>(
        `/api/analytics?month=${month}&range=${range}`
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load analytics.");
    } finally {
      setLoading(false);
    }
  }, [month, range]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const categories = useMemo(() => {
    const { top, rest } = splitTopCategories(
      data?.categoryBreakdown ?? [],
      (c) => TONE_SLOTS[resolveCategoryMeta(c.categoryName, "expense").tone]
    );
    return {
      top: top.map((c) => ({
        ...c,
        name: formatShortCategory(c.categoryName),
        color: `var(--series-${c.slot + 1})`,
      })),
      rest: rest.map((c) => ({
        ...c,
        name: formatShortCategory(c.categoryName),
        color: "var(--series-rest)",
      })),
    };
  }, [data]);

  const totalCategorySpent = data?.categoryBreakdown.reduce((s, c) => s + c.amount, 0) ?? 0;
  const restAmount = categories.rest.reduce((s, c) => s + c.amount, 0);
  // One small category left over is shown by its name; more are folded into one row.
  const restFolded = categories.rest.length > 1;
  const donutSlices = restFolded
    ? [
        ...categories.top,
        {
          categoryId: "rest",
          name: `${categories.rest.length} more categories`,
          color: "var(--series-rest)",
          amount: restAmount,
        },
      ]
    : [...categories.top, ...categories.rest];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytics & Score"
        description="Cashflow trends, category breakdown, burn rate, and 4-pillar financial health."
      >
        <FintechMonthPicker
          id="an-month"
          ariaLabel="Select analytics month"
          value={month}
          onChange={setMonth}
          className="min-w-0 flex-1 sm:w-[168px] sm:flex-none"
        />
        <div
          className="inline-flex shrink-0 rounded-full p-1"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
          }}
          role="tablist"
          aria-label="Trend range"
        >
          {([6, 12] as const).map((r) => (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={range === r}
              onClick={() => setRange(r)}
              className="tap-target relative min-h-[34px] rounded-full px-3.5 text-sm font-bold leading-[1.5]"
              style={{
                color: range === r ? "var(--brand-btn-text)" : "var(--text-secondary)",
              }}
            >
              {range === r && (
                <MotionTabPill
                  layoutId="analytics-range-pill"
                  className="absolute inset-0 rounded-full"
                  style={{ backgroundColor: "var(--brand-primary)" }}
                />
              )}
              <span className="relative z-10">{r}M</span>
            </button>
          ))}
        </div>
      </PageHeader>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Calculating trends and financial score..." />}

      {!loading && data && (
        <>
          {/* Row 1: Asymmetric Bento Row — Financial Score (7 cols) + Burn Rate & Ratios (5 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <section className="lg:col-span-7 bento-card p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p
                    className="text-sm font-normal leading-[1.5]"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Financial Score · {formatMonthLabelID(data.month)}
                  </p>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <p className="text-[length:var(--type-title)] font-bold tracking-[-0.03em] tabular-nums-idr leading-[1.2]">
                      {data.healthScore.totalScore}
                      <span className="text-base font-bold" style={{ color: "var(--text-secondary)" }}>
                        /100
                      </span>
                    </p>
                    <StatusChip
                      tone={
                        data.healthScore.totalScore >= 75
                          ? "success"
                          : data.healthScore.totalScore >= 50
                            ? "warning"
                            : "danger"
                      }
                    >
                      {formatHealthGradeLabel(data.healthScore.gradeLabel)}
                    </StatusChip>
                  </div>
                </div>
                <GsapHealthRing score={data.healthScore.totalScore} size={66} />
              </div>

              {/* 4 Pillars */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-4">
                {data.healthScore.pillars.map((p) => {
                  const pct =
                    p.status === "not_configured" ? 0 : Math.round((p.score / p.maxScore) * 100);
                  const barColor =
                    p.status === "critical"
                      ? "var(--status-danger)"
                      : p.status === "warning"
                        ? "var(--status-warning)"
                        : "var(--brand-accent)";
                  return (
                    <div
                      key={p.key}
                      className="space-y-1.5"
                    >
                      <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                        {p.label}
                      </p>
                      <p className="text-base font-bold tabular-nums-idr leading-[1.2]">
                        {p.status === "not_configured" ? "-" : `${p.score}/${p.maxScore}`}
                      </p>
                      <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: "var(--bg-subtle)" }}>
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: barColor }}
                        />
                      </div>
                      <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                        {p.metricText}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Compact Inline Next Steps */}
              {data.healthScore.recommendations.length > 0 && (
                <div
                  className="pt-4 space-y-2"
                  style={{ borderTop: "1px solid var(--border-subtle)" }}
                >
                  <p
                    className="text-sm font-bold leading-[1.5]"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Suggested Next Steps
                  </p>
                  <ul className="space-y-1.5 text-sm font-normal leading-[1.5]" style={{ color: "var(--text-primary)" }}>
                    {data.healthScore.recommendations.map((rec, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span
                          className="mt-2 h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: "var(--brand-accent)" }}
                          aria-hidden="true"
                        />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {/* Right 5 Cols: Burn Rate & Cash Runway Bento Tile */}
            <section className="lg:col-span-5 bento-card p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div>
                <p
                  className="text-sm font-normal leading-[1.5]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Burn Rate &amp; Runway
                </p>
                <div className="mt-3 grid grid-cols-2 gap-4 tabular-nums-idr">
                  <div>
                    <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                      Cash runway
                    </p>
                    <p className="mt-1 text-[length:var(--type-title)] font-bold tracking-[-0.025em] leading-[1.2]">
                      {data.burnRate.runwayMonths}{" "}
                      <span className="text-sm font-bold" style={{ color: "var(--text-secondary)" }}>
                        mo
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                      Avg monthly spend
                    </p>
                    <p className="mt-1 text-xl font-bold tracking-[-0.02em] leading-[1.2]">
                      <AnimatedIDR value={data.burnRate.averageMonthlyExpense} privacyMode={privacyMode} />
                    </p>
                  </div>
                </div>
              </div>

              <div
                className="pt-4 space-y-3 text-sm font-normal leading-[1.5]"
                style={{ borderTop: "1px solid var(--border-subtle)" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: "var(--text-secondary)" }}>Liquid balance</span>
                  <strong className="font-bold tabular-nums-idr">
                    {formatIDR(data.burnRate.liquidAssets, privacyMode)}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: "var(--text-secondary)" }}>Debt-to-income (DTI)</span>
                  <StatusChip tone={data.kpi.dtiPercent <= 30 ? "success" : "danger"}>
                    {data.kpi.dtiPercent}%
                  </StatusChip>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: "var(--text-secondary)" }}>Savings rate</span>
                  <StatusChip tone={data.kpi.savingsRatePercent >= 20 ? "success" : "warning"}>
                    {data.kpi.savingsRatePercent}%
                  </StatusChip>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: "var(--text-secondary)" }}>Net worth</span>
                  <strong className="font-bold tabular-nums-idr" style={{ color: "var(--brand-accent)" }}>
                    {formatIDR(data.kpi.netWorth, privacyMode)}
                  </strong>
                </div>
              </div>
            </section>
          </div>

          {/* Row 2: Clean Income vs Expenses Bar Chart */}
          <GsapRevealSection>
            <section className="bento-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold leading-[1.2] tracking-tight">
                    Income vs Expenses (Last {range} Months)
                  </h2>
                  <p className="text-sm font-normal leading-[1.5] mt-1" style={{ color: "var(--text-secondary)" }}>
                    Compare monthly inflows and spending side by side.
                  </p>
                </div>
                <div className="flex items-center gap-4 text-sm font-bold leading-[1.5]">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: "var(--chart-income)" }}
                      aria-hidden="true"
                    />
                    <span style={{ color: "var(--text-secondary)" }}>Income</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: "var(--chart-expense)" }}
                      aria-hidden="true"
                    />
                    <span style={{ color: "var(--text-secondary)" }}>Expenses</span>
                  </span>
                </div>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.trends}
                    margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
                    // The two bars of a month sit together, with clear space before the next.
                    barGap={2}
                    barCategoryGap="16%"
                    maxBarSize={18}
                  >
                    <CartesianGrid
                      vertical={false}
                      strokeDasharray="3 3"
                      stroke="var(--border-subtle)"
                    />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "var(--text-secondary)", fontSize: 14 }}
                    />
                    <YAxis
                      width={44}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "var(--text-secondary)", fontSize: 14 }}
                      tickFormatter={(v: number) =>
                        privacyMode ? "•••" : `${Math.round(v / 1_000_000)}M`
                      }
                    />
                    <Tooltip
                      cursor={{ fill: "var(--bg-subtle)", opacity: 0.6 }}
                      formatter={(value: unknown) => formatIDR(Number(value) || 0, privacyMode)}
                      contentStyle={TOOLTIP_STYLE}
                      itemStyle={{ color: "var(--text-primary)" }}
                    />
                    <Bar
                      dataKey="income"
                      name="Income"
                      fill="var(--chart-income)"
                      radius={[6, 6, 2, 2]}
                    />
                    <Bar
                      dataKey="expense"
                      name="Expenses"
                      fill="var(--chart-expense)"
                      radius={[6, 6, 2, 2]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </GsapRevealSection>

          {/* Row 3: The month's spending by category, the largest in colour and the rest as one */}
          <GsapRevealSection delay={0.05}>
            <section className="bento-card p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-xl font-bold leading-[1.2] tracking-tight">
                  Spending by Category
                </h2>
                <p className="text-sm font-normal leading-[1.5] mt-1" style={{ color: "var(--text-secondary)" }}>
                  The month&apos;s spending, transfer fees included.
                </p>
              </div>

              {data.categoryBreakdown.length === 0 ? (
                <p className="text-sm font-normal leading-[1.5] py-8 text-center" style={{ color: "var(--text-secondary)" }}>
                  No expense entries recorded for this period.
                </p>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  {/* Donut with Center KPI */}
                  <div className="lg:col-span-5 relative h-64 w-full flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutSlices}
                          dataKey="amount"
                          nameKey="name"
                          innerRadius={70}
                          outerRadius={100}
                          paddingAngle={2.5}
                          stroke="none"
                        >
                          {donutSlices.map((slice) => (
                            <Cell key={slice.categoryId} fill={slice.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value: unknown) => formatIDR(Number(value) || 0, privacyMode)}
                          contentStyle={TOOLTIP_STYLE}
                          itemStyle={{ color: "var(--text-primary)" }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                      <span
                        className="text-sm font-normal leading-[1.5]"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        Total Spent
                      </span>
                      <span className="mt-0.5 text-base font-bold tabular-nums-idr leading-[1.2]">
                        {formatIDR(totalCategorySpent, privacyMode)}
                      </span>
                    </div>
                  </div>

                  {/* Ranked Horizontal Category Breakdown Bars */}
                  <ul className="lg:col-span-7 space-y-3.5 text-sm leading-[1.5] tabular-nums-idr">
                    {categories.top.map((c) => (
                      <CategoryShareRow key={c.categoryId} {...c} privacyMode={privacyMode} />
                    ))}
                    {restFolded && (
                      <li>
                        <button
                          type="button"
                          aria-expanded={restOpen}
                          onClick={() => setRestOpen((open) => !open)}
                          className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-[10px] text-left lg:min-h-[36px]"
                        >
                          <span className="flex min-w-0 items-center gap-2.5 font-bold">
                            <span
                              className="flex h-7 w-7 shrink-0 items-center justify-center"
                              style={{ color: "var(--text-secondary)" }}
                              aria-hidden="true"
                            >
                              <ChevronDownIcon
                                size={16}
                                className={`transition-transform ${restOpen ? "rotate-180" : ""}`}
                              />
                            </span>
                            {categories.rest.length} more categories
                          </span>
                          <span className="shrink-0">
                            <strong className="font-bold">{formatIDR(restAmount, privacyMode)}</strong>{" "}
                            <span className="font-normal" style={{ color: "var(--text-secondary)" }}>
                              ({Math.round((restAmount / totalCategorySpent) * 100)}%)
                            </span>
                          </span>
                        </button>
                      </li>
                    )}
                    {(!restFolded || restOpen) &&
                      categories.rest.map((c) => (
                        <CategoryShareRow key={c.categoryId} {...c} privacyMode={privacyMode} />
                      ))}
                  </ul>
                </div>
              )}
            </section>
          </GsapRevealSection>
        </>
      )}
    </div>
  );
}

function CategoryShareRow({
  categoryName,
  name,
  amount,
  sharePercent,
  color,
  privacyMode,
}: {
  categoryName: string;
  name: string;
  amount: number;
  sharePercent: number;
  color: string;
  privacyMode: boolean;
}) {
  return (
    <li className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <CategoryAvatar name={categoryName} size="xs" />
          <span className="truncate font-bold">{name}</span>
        </div>
        <div className="shrink-0 text-right">
          <strong className="font-bold">{formatIDR(amount, privacyMode)}</strong>{" "}
          <span className="text-sm font-normal" style={{ color: "var(--text-secondary)" }}>
            ({sharePercent > 0 ? `${sharePercent}%` : "<1%"})
          </span>
        </div>
      </div>
      <div
        className="h-1.5 w-full rounded-full overflow-hidden"
        style={{ backgroundColor: "var(--bg-subtle)" }}
      >
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${Math.min(100, sharePercent)}%`, backgroundColor: color }}
        />
      </div>
    </li>
  );
}
