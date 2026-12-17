"use client";

import type { ReactNode } from "react";
import { AnimatedIDR, GsapProgressBar } from "@/src/components/motion/GsapPrimitives";

/** The one figure a page answers with, over the bar that explains it. */
export function ProgressSummary({
  label,
  value,
  valueColor = "var(--text-primary)",
  percent,
  barColor = "var(--brand-accent)",
  note,
  sideNote,
  privacyMode,
}: {
  label: string;
  value: number;
  valueColor?: string;
  /** Left out when there is nothing to compare the figure with. */
  percent?: number;
  barColor?: string;
  note: ReactNode;
  sideNote?: ReactNode;
  privacyMode: boolean;
}) {
  const hasBar = percent !== undefined;
  return (
    <section
      className={`@container bento-card p-5 ${hasBar ? "lg:flex lg:items-center lg:gap-10" : ""}`}
    >
      <div className="space-y-1 lg:shrink-0">
        <h2 className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
          {label}
        </h2>
        <p
          className="text-[length:min(var(--type-display),11cqw)] font-bold tracking-[-0.03em] leading-[1.2] tabular-nums-idr"
          style={{ color: valueColor }}
        >
          <AnimatedIDR value={value} privacyMode={privacyMode} />
        </p>
      </div>
      <div className={hasBar ? "mt-4 space-y-2 lg:mt-0 lg:min-w-0 lg:flex-1" : "mt-1"}>
        {hasBar && (
          <GsapProgressBar percent={percent} barColor={barColor} heightClass="h-2" />
        )}
        <p
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 whitespace-nowrap text-sm font-normal leading-[1.5] tabular-nums-idr"
          style={{ color: "var(--text-secondary)" }}
        >
          <span>{note}</span>
          {sideNote && <span>{sideNote}</span>}
        </p>
      </div>
    </section>
  );
}

/** A list row that opens its own sheet: name and one figure, a bar, and a small line below it. */
export function ProgressRow({
  icon,
  name,
  amount,
  unit,
  amountColor = "var(--text-primary)",
  percent,
  barColor = "var(--brand-accent)",
  note,
  spokenNote,
  onOpen,
}: {
  icon: ReactNode;
  name: string;
  amount: string;
  /** What the amount is, where the page does not already say it: `left`, `over`. */
  unit?: string;
  amountColor?: string;
  percent: number;
  barColor?: string;
  note: ReactNode;
  /** For screen readers, which cannot see the bar. */
  spokenNote: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className="@container -mx-2.5 flex min-h-[64px] w-[calc(100%+1.25rem)] items-center gap-3 rounded-[12px] px-2.5 py-2.5 text-left transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)]"
    >
      {icon}
      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="max-w-[55cqw] truncate text-base font-bold leading-[1.5]">{name}</span>
          <span
            className="shrink-0 text-sm font-normal leading-[1.5] tabular-nums-idr"
            style={{ color: amountColor }}
          >
            <span className="text-base font-bold">{amount}</span>
            {unit && ` ${unit}`}
          </span>
        </span>
        <GsapProgressBar percent={percent} barColor={barColor} heightClass="h-1.5" />
        <span
          className="block text-sm font-normal leading-[1.5] tabular-nums-idr"
          style={{ color: "var(--text-secondary)" }}
        >
          {note}
        </span>
        <span className="sr-only">{spokenNote}</span>
      </span>
    </button>
  );
}
