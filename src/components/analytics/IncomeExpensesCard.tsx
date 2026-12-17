"use client";

import { useState } from "react";
import { axisTicks } from "@/src/lib/format/chart-axis";
import { formatAmount } from "@/src/lib/format/currency";
import { monthName } from "@/src/lib/format/period";
import type { MonthlyTrendPoint } from "@/src/modules/analytics/service";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { MotionTabPill } from "@/src/components/motion/MotionPrimitives";
import { ChartFrame, PLOT_AREA, PLOT_LABEL } from "./ChartFrame";

const RANGES = [6, 12] as const;
/** One or two months alone look lost, so the empty ones before them fill up to this. */
const MIN_MONTHS = 3;

const SERIES = [
  { key: "income", label: "Income", color: "var(--chart-income)" },
  { key: "expense", label: "Expenses", color: "var(--chart-expense)" },
] as const;

/** What came in and what went out per month. Pointing at a month shows its two amounts. */
export function IncomeExpensesCard({
  trends,
  className = "",
}: {
  /** Twelve months, the running one last. */
  trends: readonly MonthlyTrendPoint[];
  className?: string;
}) {
  const { privacyMode } = useAppPreferences();
  const [range, setRange] = useState<(typeof RANGES)[number]>(6);
  const [chosenMonth, setChosenMonth] = useState<string | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);

  const firstUsed = trends.findIndex((t) => t.income > 0 || t.expense > 0);
  const start = Math.min(firstUsed < 0 ? trends.length : firstUsed, trends.length - MIN_MONTHS);
  const months = trends.slice(Math.max(start, trends.length - range));
  // Twelve months would look the same as six while there is nothing older to show.
  const hasOlder = start < trends.length - RANGES[0];

  const chosen = months.findIndex((t) => t.month === chosenMonth);
  const shown = hovered ?? (chosen < 0 ? months.length - 1 : chosen);
  const point = months[shown];
  const ticks = axisTicks(Math.max(...months.flatMap((t) => [t.income, t.expense])));
  const highest = ticks[ticks.length - 1];
  const totals = SERIES.map((series) => ({
    ...series,
    amount: formatAmount(point[series.key], privacyMode),
  }));
  const longest = Math.max(...totals.map(({ amount }) => amount.length));

  return (
    <section
      aria-labelledby="analytics-trend"
      className={`bento-card flex flex-col p-5 ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="analytics-trend" className="text-xl font-bold leading-[1.2] tracking-tight">
            Income and expenses
          </h2>
          <p
            className="mt-1 text-sm font-normal leading-[1.5]"
            style={{ color: "var(--text-secondary)" }}
          >
            {monthName(point.month)}
          </p>
        </div>
        {hasOlder && (
          <div
            role="group"
            aria-label="How far back"
            className="-my-1.5 inline-flex shrink-0 rounded-full border border-[var(--border-subtle)] p-1"
          >
            {RANGES.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={range === option}
                aria-label={`${option} months`}
                onClick={() => {
                  setRange(option);
                  setHovered(null);
                }}
                className="tap-target relative min-h-[34px] rounded-full px-3.5 text-sm font-bold leading-[1.5]"
                style={{
                  color: range === option ? "var(--brand-btn-text)" : "var(--text-secondary)",
                }}
              >
                {range === option && (
                  <MotionTabPill
                    layoutId="analytics-range-pill"
                    className="absolute inset-0 rounded-full"
                    style={{ backgroundColor: "var(--brand-primary)" }}
                  />
                )}
                <span className="relative z-10">{option}M</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <dl className="mb-3.5 mt-3 flex gap-4">
        {totals.map((series) => (
          <div key={series.key} className="@container min-w-0 flex-1">
            <dt
              className="flex items-center gap-2 text-sm font-normal leading-[1.5]"
              style={{ color: "var(--text-secondary)" }}
            >
              <span
                className="size-2.5 rounded-[3px]"
                style={{ backgroundColor: series.color }}
                aria-hidden="true"
              />
              {series.label}
            </dt>
            <dd
              className="whitespace-nowrap font-bold leading-[calc(1.35*var(--type-subtitle))] tabular-nums-idr"
              // Long amounts shrink together instead of being cut off.
              style={{
                fontSize: `min(var(--type-subtitle), ${Math.round(170 / longest)}cqw)`,
              }}
            >
              {series.amount}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-auto">
        <ChartFrame
          ticks={ticks}
          layout="columns"
          count={months.length}
          shown={shown}
          onPick={(index) => setChosenMonth(months[index].month)}
          onHover={setHovered}
          label="Income and expenses per month"
          valueText={`${monthName(point.month)}: ${totals.map((s) => `${s.label} ${s.amount}`).join(", ")}`}
          privacyMode={privacyMode}
        >
          <div className="absolute inset-0 flex">
            {months.map((month, index) => (
              <div key={month.month} className="relative flex-1">
                {index === shown && (
                  <span className="absolute inset-x-0.5 inset-y-0 -z-10 rounded-[12px] bg-[var(--bg-subtle)]" />
                )}
                <div className={`${PLOT_AREA} inset-x-0 flex items-end justify-center gap-0.5`}>
                  {SERIES.map((series) => (
                    <span
                      key={series.key}
                      className="w-[30%] max-w-4 rounded-t-[4px]"
                      style={{
                        height: `${(month[series.key] / highest) * 100}%`,
                        minHeight: month[series.key] > 0 ? 2 : 0,
                        backgroundColor: series.color,
                      }}
                    />
                  ))}
                </div>
                <span
                  className={`${PLOT_LABEL} inset-x-0 text-center ${index === shown ? "font-bold" : ""}`}
                  style={{
                    color: index === shown ? "var(--text-primary)" : "var(--text-secondary)",
                  }}
                >
                  {months.length > 7 ? (
                    <>
                      <span className="@min-[420px]:hidden">{month.label.slice(0, 1)}</span>
                      <span className="hidden @min-[420px]:inline">{month.label}</span>
                    </>
                  ) : (
                    month.label
                  )}
                </span>
              </div>
            ))}
          </div>
        </ChartFrame>
      </div>
    </section>
  );
}
