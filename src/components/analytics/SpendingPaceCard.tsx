"use client";

import { useState } from "react";
import { runningTotals, spentBy } from "@/src/lib/finance/spending-pace";
import { axisTicks } from "@/src/lib/format/chart-axis";
import { formatAmount, formatIDR, getTodayISO } from "@/src/lib/format/currency";
import { monthName, periodShortTitle, stepPeriod } from "@/src/lib/format/period";
import type { MonthSpending } from "@/src/modules/analytics/spending";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { ChartFrame, PLOT_AREA, PLOT_LABEL } from "./ChartFrame";

const LABELLED_DAYS = [1, 10, 20, 30];
const NOW_COLOR = "var(--chart-2)";
const BEFORE_COLOR = "var(--chart-6)";

const shortMonth = (month: string) => periodShortTitle(month).split(" ")[0];

/** What is spent so far this month, next to the same days of last month. */
export function SpendingPaceCard({
  spending,
  className = "",
}: {
  /** Of the running month. */
  spending: MonthSpending;
  className?: string;
}) {
  const { privacyMode } = useAppPreferences();
  const [chosenDay, setChosenDay] = useState<number | null>(null);
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  const { month, days, previousDays } = spending;
  const previousMonth = stepPeriod(month, -1);
  const today = getTodayISO();
  const lastDay = today.startsWith(month) ? Number(today.slice(8)) : days.length;
  const now = runningTotals(days).slice(0, lastDay);
  const before = runningTotals(previousDays);
  const canCompare = before[before.length - 1] > 0;

  const pointedDay = hoveredDay ?? chosenDay;
  const day = pointedDay ?? lastDay;
  const spent = spentBy(now, day);
  const spentBefore = spentBy(before, day);
  const difference = spent - spentBefore;

  const dayCount = Math.max(days.length, previousDays.length);
  const ticks = axisTicks(Math.max(now[now.length - 1], before[before.length - 1]));
  const left = (ofDay: number) => ((ofDay - 1) / (dayCount - 1)) * 100;
  const height = (amount: number) => (amount / ticks[ticks.length - 1]) * 100;
  const line = (totals: readonly number[]) =>
    totals.map((amount, i) => `${left(i + 1)},${100 - height(amount)}`).join(" ");

  let headline = formatIDR(spent, privacyMode);
  let note =
    pointedDay === null
      ? `spent so far in ${monthName(month)}`
      : `spent by ${shortMonth(month)} ${day}`;
  if (canCompare) {
    headline =
      difference === 0
        ? "Just as much"
        : `${formatIDR(Math.abs(difference), privacyMode)} ${difference < 0 ? "less" : "more"}`;
    note =
      pointedDay === null
        ? `${difference === 0 ? "as" : "than"} by this day in ${monthName(previousMonth)}`
        : [
            `${shortMonth(month)} ${day}: ${formatAmount(spent, privacyMode)}`,
            `${shortMonth(previousMonth)} ${Math.min(day, previousDays.length)}: ${formatAmount(spentBefore, privacyMode)}`,
          ].join(" · ");
  }

  return (
    <section
      aria-labelledby="analytics-pace"
      className={`bento-card @container flex flex-col p-5 ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="analytics-pace" className="text-xl font-bold leading-[1.2] tracking-tight">
          Spending pace
        </h2>
        {canCompare && (
          <p
            className="flex shrink-0 gap-3 text-sm font-normal leading-[1.5]"
            style={{ color: "var(--text-secondary)" }}
            aria-hidden="true"
          >
            <span className="flex items-center gap-1.5">
              <span className="w-4 border-t-2" style={{ borderColor: NOW_COLOR }} />
              {shortMonth(month)}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed" style={{ borderColor: BEFORE_COLOR }} />
              {shortMonth(previousMonth)}
            </span>
          </p>
        )}
      </div>
      <p className="mt-2.5 text-[length:min(var(--type-title),8.6cqw)] font-bold leading-[1.2] tracking-[-0.03em] tabular-nums-idr">
        {headline}
      </p>
      <p
        className="mb-3.5 mt-0.5 text-sm font-normal leading-[1.5] tabular-nums-idr"
        style={{ color: "var(--text-secondary)" }}
      >
        {note}
      </p>

      <div className="mt-auto">
        <ChartFrame
          ticks={ticks}
          layout="points"
          count={dayCount}
          last={lastDay - 1}
          shown={day - 1}
          onPick={(index) => setChosenDay(index + 1 === lastDay ? null : index + 1)}
          onHover={(index) => setHoveredDay(index === null ? null : index + 1)}
          label={`Spending by day in ${monthName(month)}`}
          valueText={
            pointedDay === null
              ? `${shortMonth(month)} ${day}: ${headline} ${note}`
              : `${headline}. ${note}`
          }
          privacyMode={privacyMode}
        >
          <div className={`${PLOT_AREA} inset-x-0`}>
            {pointedDay !== null && (
              <span
                className="absolute inset-y-0 w-px -translate-x-1/2"
                style={{ left: `${left(day)}%`, backgroundColor: "var(--border-control)" }}
              />
            )}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 size-full overflow-visible"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              {canCompare && (
                <polyline
                  points={line(before)}
                  stroke={BEFORE_COLOR}
                  strokeWidth="2"
                  strokeDasharray="5 5"
                  vectorEffect="non-scaling-stroke"
                />
              )}
              <polyline
                points={line(now)}
                stroke={NOW_COLOR}
                strokeWidth="2.5"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {canCompare && pointedDay !== null && (
              <Dot left={left(Math.min(day, previousDays.length))} bottom={height(spentBefore)} color={BEFORE_COLOR} small />
            )}
            <Dot left={left(day)} bottom={height(spent)} color={NOW_COLOR} />
          </div>
          {LABELLED_DAYS.map((labelled) => (
            <span
              key={labelled}
              className={`${PLOT_LABEL} -translate-x-1/2 tabular-nums-idr`}
              style={{ left: `${left(labelled)}%`, color: "var(--text-secondary)" }}
            >
              {labelled}
            </span>
          ))}
        </ChartFrame>
      </div>
    </section>
  );
}

function Dot({
  left,
  bottom,
  color,
  small = false,
}: {
  left: number;
  bottom: number;
  color: string;
  small?: boolean;
}) {
  return (
    <span
      className={`absolute -translate-x-1/2 translate-y-1/2 rounded-full ring-[2.5px] ring-[var(--bg-surface)] ${
        small ? "size-2" : "size-[11px]"
      }`}
      style={{ left: `${left}%`, bottom: `${bottom}%`, backgroundColor: color }}
    />
  );
}
