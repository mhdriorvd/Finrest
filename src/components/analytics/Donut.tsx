"use client";

import type { MouseEvent, ReactNode } from "react";

export interface DonutSlice {
  id: string;
  color: string;
  amount: number;
}

// In a picture 100 wide. A gap is a part of the whole turn, about 3px.
const RADIUS = 43.75;
const WIDTH = 11.5;
const GAP = 0.005;

function pointAt(turn: number): string {
  const angle = turn * 2 * Math.PI;
  return `${50 + RADIUS * Math.sin(angle)} ${50 - RADIUS * Math.cos(angle)}`;
}

function arc(from: number, to: number): string {
  return `M${pointAt(from)}A${RADIUS} ${RADIUS} 0 ${to - from > 0.5 ? 1 : 0} 1 ${pointAt(to)}`;
}

/**
 * The slices in the order of the list beside them, clockwise from the top. The list says the same
 * in words and takes the keyboard, so the picture itself is hidden from screen readers.
 */
export function Donut({
  slices,
  shownId,
  onPick,
  onHover,
  children,
}: {
  slices: readonly DonutSlice[];
  /** The others step back while one is shown. */
  shownId: string | null;
  onPick: (id: string) => void;
  onHover: (id: string | null) => void;
  /** What stands in the middle. */
  children: ReactNode;
}) {
  const total = slices.reduce((sum, slice) => sum + slice.amount, 0);
  let turned = 0;
  const arcs = slices.map((slice) => {
    const from = turned;
    turned += slice.amount / total;
    return { ...slice, from, to: turned };
  });

  function sliceAt(event: MouseEvent<SVGCircleElement>): string {
    const box = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    const turn = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
    return (arcs.find((slice) => turn < slice.to) ?? arcs[arcs.length - 1]).id;
  }

  return (
    <div className="relative size-[208px] shrink-0 @min-[560px]:size-[236px]">
      <svg viewBox="0 0 100 100" className="size-full" fill="none" aria-hidden="true">
        {arcs.map((slice) => (
          <path
            key={slice.id}
            // Two halves draw a whole circle, which one arc cannot.
            d={
              arcs.length === 1
                ? `${arc(0, 0.5)}${arc(0.5, 1)}`
                : arc(slice.from + GAP / 2, Math.max(slice.to - GAP / 2, slice.from + GAP))
            }
            stroke={slice.color}
            strokeWidth={WIDTH}
            className="transition-opacity duration-150"
            opacity={shownId === null || shownId === slice.id ? 1 : 0.25}
          />
        ))}
        {/* One ring takes every touch, so a thin slice is as easy to reach as its neighbours. */}
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          stroke="transparent"
          strokeWidth={WIDTH + 8}
          className="cursor-pointer"
          style={{ pointerEvents: "stroke" }}
          onClick={(event) => onPick(sliceAt(event))}
          onPointerMove={(event) => {
            if (event.pointerType !== "touch") onHover(sliceAt(event));
          }}
          onPointerLeave={() => onHover(null)}
        />
      </svg>
      <div
        className="@container pointer-events-none absolute inset-[14%] flex flex-col items-center justify-center text-center"
        aria-live="polite"
      >
        {children}
      </div>
    </div>
  );
}
