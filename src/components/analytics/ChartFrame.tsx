"use client";

import { useRef, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { formatAxisAmount } from "@/src/lib/format/chart-axis";

/** Where a chart draws inside its frame: under the highest line, above the row of labels. */
export const PLOT_AREA = "absolute top-2 bottom-[26px]";
/** A label in the row under the chart. */
export const PLOT_LABEL = "absolute bottom-1 text-sm leading-4 whitespace-nowrap";

/** Days lie on a line, so the first and the last keep room for their dot. */
const LINE_INSET = 6;

/**
 * What the charts over time stand in: an amount and a hairline per step, over a row of months
 * or days to point at. A finger taps or slides, the mouse points, and a hidden range input
 * serves the keyboard and screen readers.
 */
export function ChartFrame({
  ticks,
  layout,
  count,
  last = count - 1,
  shown,
  onPick,
  onHover,
  label,
  valueText,
  privacyMode,
  children,
}: {
  ticks: readonly number[];
  /** A month has a column of its own, a day is a point on a line. */
  layout: "columns" | "points";
  count: number;
  /** The last one that can be pointed at, where the rest is still to come. */
  last?: number;
  shown: number;
  onPick: (index: number) => void;
  onHover: (index: number | null) => void;
  label: string;
  valueText: string;
  privacyMode: boolean;
  children: ReactNode;
}) {
  const touch = useRef({ x: 0, y: 0, sliding: false });

  function indexAt(event: MouseEvent<HTMLDivElement>): number {
    const box = event.currentTarget.getBoundingClientRect();
    const inset = layout === "points" ? LINE_INSET : 0;
    const share = (event.clientX - box.left - inset) / (box.width - 2 * inset);
    const index = layout === "points" ? Math.round(share * (count - 1)) : Math.floor(share * count);
    return Math.min(last, Math.max(0, index));
  }

  function follow(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "touch") {
      onHover(indexAt(event));
      return;
    }
    // The first move of a finger that scrolls the page arrives here too.
    const { x, y, sliding } = touch.current;
    const across = Math.abs(event.clientX - x);
    if (!sliding && across <= Math.max(6, Math.abs(event.clientY - y))) return;
    touch.current.sliding = true;
    onPick(indexAt(event));
  }

  return (
    <div className="relative flex h-[198px] gap-2 rounded-[8px] outline-offset-4 outline-[var(--brand-focus)] has-[:focus-visible]:outline-2 lg:h-[238px]">
      {/* The first and last amount stand level with their line, half of each beyond the plot. */}
      <div
        className="flex flex-col-reverse justify-between pb-[18px] text-right text-sm leading-4 tabular-nums-idr"
        style={{ color: "var(--text-secondary)" }}
        aria-hidden="true"
      >
        {ticks.map((tick) => (
          <span key={tick}>{privacyMode ? "•••" : formatAxisAmount(tick)}</span>
        ))}
      </div>
      <div
        className="@container relative isolate min-w-0 flex-1 cursor-pointer touch-pan-y select-none"
        onPointerDown={(event) => {
          touch.current = { x: event.clientX, y: event.clientY, sliding: false };
        }}
        onPointerMove={follow}
        onPointerLeave={() => onHover(null)}
        onClick={(event) => onPick(indexAt(event))}
        aria-hidden="true"
      >
        <div className={`${PLOT_AREA} inset-x-0 flex flex-col-reverse justify-between`}>
          {ticks.map((tick) => (
            <span key={tick} className="h-px" style={{ backgroundColor: "var(--border-subtle)" }} />
          ))}
        </div>
        {layout === "points" ? (
          <div className="absolute inset-y-0" style={{ left: LINE_INSET, right: LINE_INSET }}>
            {children}
          </div>
        ) : (
          children
        )}
      </div>
      <input
        type="range"
        className="sr-only"
        min={0}
        max={last}
        value={shown}
        onChange={(event) => onPick(Number(event.target.value))}
        aria-label={label}
        aria-valuetext={valueText}
      />
    </div>
  );
}
