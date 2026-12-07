"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import {
  CashflowIcon,
  HomeIcon,
  PaydayIcon,
  PlusIcon,
  WalletIcon,
} from "@/src/components/ui/Icons";

interface SideNavItem {
  href: string;
  label: string;
  icon: typeof HomeIcon;
}

const LEFT_TABS: readonly SideNavItem[] = [
  { href: "/dashboard", label: "Beranda", icon: HomeIcon },
  { href: "/transactions", label: "Cashflow", icon: CashflowIcon },
];

const RIGHT_TABS: readonly SideNavItem[] = [
  { href: "/planner", label: "Payday", icon: PaydayIcon },
  { href: "/accounts", label: "Rekening", icon: WalletIcon },
];

// Analytical tangent-circle geometry for exact concentric 7px gap around 54px center button:
// Button center at (cx, 6), R_btn = 27 -> Cradle R_c = 34, Shoulder fillet r_s = 16
// dx = sqrt((34 + 16)^2 - (16 - 6)^2) = sqrt(2400) = 48.99
// Tangency points: (cx +/- 33.31, 12.8)
const BAR_MIN_HEIGHT = 66;
const BTN_SIZE = 54;
const BTN_TOP = -21; // center at y = -21 + 27 = +6px
const SHOULDER_DX = 48.99;
const TANGENT_DX = 33.31;
const TANGENT_Y = 12.8;
const SHOULDER_R = 16;
const CRADLE_R = 34;

function buildPrecisionNotchPath(width: number, height: number): string {
  const w = Math.max(240, width);
  const h = Math.max(BAR_MIN_HEIGHT, height);
  const cx = w / 2;

  return [
    "M 0,0",
    `L ${(cx - SHOULDER_DX).toFixed(2)},0`,
    `A ${SHOULDER_R} ${SHOULDER_R} 0 0 1 ${(cx - TANGENT_DX).toFixed(2)},${TANGENT_Y}`,
    `A ${CRADLE_R} ${CRADLE_R} 0 0 0 ${(cx + TANGENT_DX).toFixed(2)},${TANGENT_Y}`,
    `A ${SHOULDER_R} ${SHOULDER_R} 0 0 1 ${(cx + SHOULDER_DX).toFixed(2)},0`,
    `L ${w.toFixed(2)},0`,
    `L ${w.toFixed(2)},${h.toFixed(2)}`,
    `L 0,${h.toFixed(2)}`,
    "Z",
  ].join(" ");
}

function buildTopStrokePath(width: number): string {
  const w = Math.max(240, width);
  const cx = w / 2;

  return [
    "M 0,0.6",
    `L ${(cx - SHOULDER_DX).toFixed(2)},0.6`,
    `A ${SHOULDER_R} ${SHOULDER_R} 0 0 1 ${(cx - TANGENT_DX).toFixed(2)},${(TANGENT_Y + 0.5).toFixed(2)}`,
    `A ${CRADLE_R} ${CRADLE_R} 0 0 0 ${(cx + TANGENT_DX).toFixed(2)},${(TANGENT_Y + 0.5).toFixed(2)}`,
    `A ${SHOULDER_R} ${SHOULDER_R} 0 0 1 ${(cx + SHOULDER_DX).toFixed(2)},0.6`,
    `L ${w.toFixed(2)},0.6`,
  ].join(" ");
}

export function MobileBottomNav({ pathname }: { pathname: string }) {
  const dockRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 375, height: BAR_MIN_HEIGHT });

  useLayoutEffect(() => {
    const el = dockRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const clipPathStr = buildPrecisionNotchPath(size.width, size.height);
  const topRimPath = buildTopStrokePath(size.width);

  return (
    <nav
      aria-label="Navigasi cepat mobile"
      className="sm:hidden fixed bottom-0 inset-x-0 z-30 pointer-events-none"
    >
      <div
        ref={dockRef}
        className="pointer-events-auto relative w-full"
        style={{
          minHeight: BAR_MIN_HEIGHT,
          paddingBottom: "env(safe-area-inset-bottom)",
          filter: "drop-shadow(0 -6px 20px rgba(6, 78, 59, 0.1))",
        }}
      >
        {/* Solid clean bar clipped with exact circular-arc concentric cradle */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundColor: "var(--bg-surface)",
            clipPath: `path('${clipPathStr}')`,
          }}
        />

        {/* Crisp hairline border tracing the flat top edges and center cradle */}
        <svg
          aria-hidden="true"
          width={size.width}
          height={size.height}
          viewBox={`0 0 ${size.width} ${size.height}`}
          className="pointer-events-none absolute inset-0 overflow-visible"
        >
          <path
            d={topRimPath}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="1.25"
          />
        </svg>

        {/* Precision-centered floating Emerald + button with exact 7px concentric gap */}
        <Link
          href="/transactions?new=1"
          aria-label="Catat transaksi baru"
          className="absolute left-1/2 -translate-x-1/2 z-20 inline-flex items-center justify-center rounded-full transition-transform duration-150 active:scale-95"
          style={{
            top: BTN_TOP,
            width: BTN_SIZE,
            height: BTN_SIZE,
            background: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)",
            color: "#ffffff",
            boxShadow: "0 10px 24px -6px rgba(6, 78, 59, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.32)",
            border: "1px solid rgba(255, 255, 255, 0.28)",
          }}
        >
          <PlusIcon size={24} strokeWidth={2.25} />
        </Link>

        {/* Balanced left/right navigation pairs flanking the 98px center cutout */}
        <div className="relative z-10 flex items-center" style={{ height: BAR_MIN_HEIGHT }}>
          <div className="flex-1 grid grid-cols-2 h-full">
            {LEFT_TABS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="flex flex-col items-center justify-center gap-1 min-h-[48px] text-[10.5px] transition-colors"
                  style={{
                    color: active ? "var(--brand-primary)" : "var(--text-secondary)",
                    fontWeight: active ? 700 : 500,
                  }}
                >
                  <Icon size={20} strokeWidth={active ? 2.1 : 1.75} />
                  <span className="leading-none tracking-tight">{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="w-[98px] shrink-0" aria-hidden="true" />

          <div className="flex-1 grid grid-cols-2 h-full">
            {RIGHT_TABS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="flex flex-col items-center justify-center gap-1 min-h-[48px] text-[10.5px] transition-colors"
                  style={{
                    color: active ? "var(--brand-primary)" : "var(--text-secondary)",
                    fontWeight: active ? 700 : 500,
                  }}
                >
                  <Icon size={20} strokeWidth={active ? 2.1 : 1.75} />
                  <span className="leading-none tracking-tight">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
}
