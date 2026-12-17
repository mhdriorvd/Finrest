"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { getCurrentMonthISO } from "@/src/lib/format/currency";
import { MONTH_PATTERN, monthName } from "@/src/lib/format/period";
import type { AnalyticsOverview } from "@/src/modules/analytics/service";
import type { MonthSpending } from "@/src/modules/analytics/spending";
import { IncomeExpensesCard } from "@/src/components/analytics/IncomeExpensesCard";
import { ScoreCard } from "@/src/components/analytics/ScoreCard";
import { SpendingCard } from "@/src/components/analytics/SpendingCard";
import { SpendingPaceCard } from "@/src/components/analytics/SpendingPaceCard";
import { GsapRevealSection } from "@/src/components/motion/GsapPrimitives";
import { EmptyState, ErrorPanel, LoadingPanel, PageHeader } from "@/src/components/ui/Primitives";

const getSpending = (month: string) =>
  apiRequest<MonthSpending>(`/api/analytics/spending?month=${month}`);

export default function AnalyticsPage() {
  const router = useRouter();
  // The score, the pace and the months are always those of today. Only the donut can look back.
  const [today, setToday] = useState<{
    overview: AnalyticsOverview;
    spending: MonthSpending;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [month, setMonth] = useState(getCurrentMonthISO());
  const [spending, setSpending] = useState<MonthSpending | null>(null);
  const [monthError, setMonthError] = useState<string | null>(null);
  // Stepping through months quickly must not let a slow, older answer replace the newest.
  const latestMonth = useRef(month);

  const loadToday = useCallback(async () => {
    setError(null);
    const thisMonth = getCurrentMonthISO();
    try {
      const [overview, current, chosen] = await Promise.all([
        apiRequest<AnalyticsOverview>(`/api/analytics?month=${thisMonth}&range=12`),
        getSpending(thisMonth),
        latestMonth.current === thisMonth ? null : getSpending(latestMonth.current),
      ]);
      setToday({ overview, spending: current });
      setSpending(chosen ?? current);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your analytics.");
    }
  }, []);

  useEffect(() => {
    const linked = new URLSearchParams(window.location.search).get("month") ?? "";
    if (MONTH_PATTERN.test(linked)) {
      latestMonth.current = linked;
      setMonth(linked);
    }
    void loadToday();
  }, [loadToday]);

  async function showMonth(next: string) {
    latestMonth.current = next;
    setMonth(next);
    setMonthError(null);
    // In the address too, so that Back from Cashflow returns to this month.
    const query = next === getCurrentMonthISO() ? "" : `?month=${next}`;
    window.history.replaceState(null, "", `/analytics${query}`);
    try {
      const loaded = await getSpending(next);
      if (latestMonth.current === next) setSpending(loaded);
    } catch {
      if (latestMonth.current === next) setMonthError(`Could not load ${monthName(next)}.`);
    }
  }

  const hasEntries = today?.overview.trends.some((t) => t.income > 0 || t.expense > 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytics & Score"
        description="Where your money goes, and how this month compares."
      />

      {error && <ErrorPanel message={error} onRetry={loadToday} />}
      {!today && !error && <LoadingPanel label="Loading your analytics..." />}

      {today && spending && (
        <>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <ScoreCard overview={today.overview} className="xl:col-span-5" />
            {hasEntries ? (
              <SpendingCard
                spending={spending}
                month={month}
                onMonthChange={showMonth}
                error={monthError}
                onRetry={() => void showMonth(month)}
                className="xl:col-span-7"
              />
            ) : (
              <div className="xl:col-span-7">
                <EmptyState
                  title="Nothing to show yet"
                  description="Record your income and expenses to see where your money goes each month."
                  actionLabel="Add first transaction"
                  onAction={() => router.push("/transactions?new=1")}
                />
              </div>
            )}
          </div>
          {hasEntries && (
            <GsapRevealSection className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-12">
              <IncomeExpensesCard trends={today.overview.trends} className="xl:col-span-7" />
              <SpendingPaceCard spending={today.spending} className="xl:col-span-5" />
            </GsapRevealSection>
          )}
        </>
      )}
    </div>
  );
}
