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
import { formatHealthGradeLabel } from "@/src/lib/finance/health-score";
import type { AnalyticsOverview } from "@/src/modules/analytics/service";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import {
  AnimatedIDR,
  GsapHealthRing,
  GsapRevealSection,
} from "@/src/components/motion/GsapPrimitives";
import { MotionTabPill } from "@/src/components/motion/MotionPrimitives";
import { ErrorPanel, LoadingPanel, StatusChip } from "@/src/components/ui/Primitives";
import {
  CategoryAvatar,
  resolveCategoryChartColor,
  resolveCategoryMeta,
  type CategoryToneFamily,
} from "@/src/components/ui/CategoryAvatar";
import { FintechMonthPicker } from "@/src/components/ui/FormControls";

export default function AnalyticsPage() {
  const { theme, privacyMode } = useAppPreferences();
  const isDark = theme === "dark";
  const barIncomeColor = isDark ? "#34D399" : "#059669";
  const barExpenseColor = isDark ? "#FB7185" : "#E11D48";
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [range, setRange] = useState<6 | 12>(6);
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

  const formattedCategoryBreakdown = useMemo(() => {
    const familyCounts: Record<CategoryToneFamily, number> = {
      ocean: 0,
      indigo: 0,
      amber: 0,
      rose: 0,
      slate: 0,
    };
    return (data?.categoryBreakdown ?? []).map((c) => {
      const { tone } = resolveCategoryMeta(c.categoryName, "expense");
      const shadeIdx = familyCounts[tone];
      familyCounts[tone] = shadeIdx + 1;
      return {
        ...c,
        displayName: formatShortCategory(c.categoryName),
        chartColor: resolveCategoryChartColor(c.categoryName, theme, shadeIdx, "expense"),
      };
    });
  }, [data, theme]);

  const totalCategorySpent = useMemo(
    () => formattedCategoryBreakdown.reduce((s, c) => s + c.amount, 0),
    [formattedCategoryBreakdown]
  );

  return (
    <div className="space-y-5">
      {/* Compact Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold leading-[1.2] tracking-[-0.025em]">Analytics &amp; Score</h1>
          <p className="text-sm font-normal leading-[1.5] mt-1" style={{ color: "var(--text-secondary)" }}>
            Cashflow trends, category breakdown, burn rate, and 4-pillar financial health.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FintechMonthPicker
            id="an-month"
            ariaLabel="Select analytics month"
            value={month}
            onChange={setMonth}
            className="w-[196px]"
          />
          <div
            className="inline-flex rounded-full p-1"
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
                className="relative min-h-[34px] rounded-full px-3.5 text-sm font-bold leading-[1.5]"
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
        </div>
      </div>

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
                    <p className="text-[28px] font-bold tracking-[-0.03em] tabular-nums-idr leading-[1.2]">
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

              {/* 4 Pillar Mini Tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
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
                      className="rounded-[14px] p-3 space-y-1.5"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        border: "1px solid var(--border-subtle)",
                      }}
                    >
                      <p className="text-sm font-normal leading-[1.5] truncate" style={{ color: "var(--text-secondary)" }}>
                        {p.label}
                      </p>
                      <p className="text-base font-bold tabular-nums-idr leading-[1.2]">
                        {p.status === "not_configured" ? "-" : `${p.score}/${p.maxScore}`}
                      </p>
                      <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: "var(--bg-surface)" }}>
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
                    <p className="mt-1 text-[28px] font-bold tracking-[-0.025em] leading-[1.2]">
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
                      style={{ backgroundColor: barIncomeColor }}
                      aria-hidden="true"
                    />
                    <span style={{ color: "var(--text-secondary)" }}>Income</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: barExpenseColor }}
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
                    margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                    barGap={6}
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
                      contentStyle={{
                        backgroundColor: "var(--bg-surface-strong)",
                        borderColor: "var(--border-control)",
                        borderRadius: "12px",
                        boxShadow: "var(--shadow-popover)",
                        color: "var(--text-primary)",
                        fontSize: "14px",
                        lineHeight: 1.5,
                      }}
                    />
                    <Bar
                      dataKey="income"
                      name="Income"
                      fill={barIncomeColor}
                      barSize={18}
                      radius={[6, 6, 2, 2]}
                    />
                    <Bar
                      dataKey="expense"
                      name="Expenses"
                      fill={barExpenseColor}
                      barSize={18}
                      radius={[6, 6, 2, 2]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </GsapRevealSection>

          {/* Row 3: Split Donut with Center Total KPI + Horizontal Breakdown Bars */}
          <GsapRevealSection delay={0.05}>
            <section className="bento-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold leading-[1.2] tracking-tight">
                    Spending by Category ({formatMonthLabelID(data.month)})
                  </h2>
                  <p className="text-sm font-normal leading-[1.5] mt-1" style={{ color: "var(--text-secondary)" }}>
                    Proportional share compared against your recent 3-month average.
                  </p>
                </div>
                <span className="text-sm font-bold leading-[1.5] tabular-nums-idr" style={{ color: "var(--text-secondary)" }}>
                  {data.categoryBreakdown.length}{" "}
                  {data.categoryBreakdown.length === 1 ? "category" : "categories"}
                </span>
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
                          data={formattedCategoryBreakdown}
                          dataKey="amount"
                          nameKey="displayName"
                          innerRadius={70}
                          outerRadius={100}
                          paddingAngle={2.5}
                          stroke="none"
                        >
                          {formattedCategoryBreakdown.map((entry) => (
                            <Cell key={entry.categoryId} fill={entry.chartColor} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value: unknown) => formatIDR(Number(value) || 0, privacyMode)}
                          contentStyle={{
                            backgroundColor: "var(--bg-surface-strong)",
                            borderColor: "var(--border-control)",
                            borderRadius: "12px",
                            boxShadow: "var(--shadow-popover)",
                            color: "var(--text-primary)",
                            fontSize: "14px",
                            lineHeight: 1.5,
                          }}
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
                    {formattedCategoryBreakdown.slice(0, 6).map((c) => (
                      <li key={c.categoryId} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CategoryAvatar name={c.categoryName} size="xs" />
                            <span className="truncate font-bold">{c.displayName}</span>
                          </div>
                          <div className="shrink-0 text-right">
                            <strong className="font-bold">{formatIDR(c.amount, privacyMode)}</strong>{" "}
                            <span className="text-sm font-normal" style={{ color: "var(--text-secondary)" }}>
                              ({c.sharePercent}%)
                            </span>
                          </div>
                        </div>
                        <div
                          className="h-1.5 w-full rounded-full overflow-hidden"
                          style={{ backgroundColor: "var(--bg-subtle)" }}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.min(100, c.sharePercent)}%`,
                              backgroundColor: c.chartColor,
                            }}
                          />
                        </div>
                      </li>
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
