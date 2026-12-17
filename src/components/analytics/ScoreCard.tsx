import Link from "next/link";
import {
  describeWeakestPillar,
  formatHealthGradeLabel,
  type HealthPillarScore,
} from "@/src/lib/finance/health-score";
import { monthName, periodShortTitle } from "@/src/lib/format/period";
import type { AnalyticsOverview } from "@/src/modules/analytics/service";
import { GsapHealthRing } from "@/src/components/motion/GsapPrimitives";
import { CheckIcon, ExclamationIcon, MinusIcon } from "@/src/components/ui/Icons";

/** Where each part can be changed. */
const PILLAR_PAGES: Record<HealthPillarScore["key"], string> = {
  savings_rate: "/transactions",
  dti_ratio: "/debts",
  emergency_fund: "/savings",
  budget_adherence: "/budgets",
};

const STATUS_MARKS = {
  good: { Icon: CheckIcon, color: "var(--status-success)", spoken: "Good" },
  warning: { Icon: ExclamationIcon, color: "var(--status-warning)", spoken: "Could be better" },
  critical: { Icon: ExclamationIcon, color: "var(--status-danger)", spoken: "Needs attention" },
  not_configured: { Icon: MinusIcon, color: "var(--text-secondary)", spoken: "Not set up" },
} as const;

/** "November", or "Sep – Nov". */
function monthSpan(months: readonly string[]): string {
  const short = (month: string) => periodShortTitle(month).split(" ")[0];
  return months.length === 1
    ? monthName(months[0])
    : `${short(months[0])} – ${short(months[months.length - 1])}`;
}

/**
 * The score, the one thing to fix first, and the four parts with one figure each. On tablets the
 * parts stand beside the score, level with the list of the donut.
 */
export function ScoreCard({
  overview: { healthScore, scoreMonths },
  className = "",
}: {
  overview: Pick<AnalyticsOverview, "healthScore" | "scoreMonths">;
  className?: string;
}) {
  return (
    <section
      aria-label="Financial score"
      className={`bento-card flex flex-col p-5 md:max-xl:grid md:max-xl:grid-cols-[284px_1fr] md:max-xl:grid-rows-[auto_1fr] ${className}`}
    >
      <div className="flex items-center gap-4">
        <GsapHealthRing score={healthScore.totalScore} className="size-[72px] lg:size-[84px]" />
        <div className="min-w-0">
          <h2 className="text-xl font-bold leading-[1.2] tracking-tight">
            {formatHealthGradeLabel(healthScore.gradeLabel)}
          </h2>
          <p
            className="mt-1 text-sm font-normal leading-[1.5]"
            style={{ color: "var(--text-secondary)" }}
          >
            {describeWeakestPillar(healthScore.pillars)}
          </p>
        </div>
      </div>

      <ul className="mt-3 md:max-xl:row-span-2 md:max-xl:-my-2">
        {healthScore.pillars.map((pillar) => {
          const { Icon, color, spoken } = STATUS_MARKS[pillar.status];
          return (
            <li key={pillar.key}>
              <Link
                href={PILLAR_PAGES[pillar.key]}
                className="-mx-2.5 flex min-h-[44px] items-center gap-2 min-[360px]:gap-3 rounded-[12px] px-2.5 transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)]"
              >
                <Icon size={18} strokeWidth={2.6} className="shrink-0" style={{ color }} />
                <span className="text-base font-bold leading-[1.5]">{pillar.label}</span>
                <span
                  className="ml-auto text-right text-sm font-normal leading-[1.5] tabular-nums-idr"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {pillar.metricText}
                  <span className="sr-only">. {spoken}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* These two do not match the running month, so it says which months they do match. */}
      {scoreMonths.length > 0 && (
        <p
          className="mt-auto pt-2 text-sm font-normal leading-[1.5] md:max-xl:pr-4"
          style={{ color: "var(--text-secondary)" }}
        >
          Savings rate and debt payments: {monthSpan(scoreMonths)}
        </p>
      )}
    </section>
  );
}
