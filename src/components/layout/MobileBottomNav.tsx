"use client";

import { motion } from "motion/react";
import Link from "next/link";
import {
  SPRING_NAV_INDICATOR,
  SPRING_TACTILE_TAP,
} from "@/src/components/motion/motionTokens";
import {
  CashflowIcon,
  HomeIcon,
  PaydayIcon,
  PlusIcon,
  WalletIcon,
} from "@/src/components/ui/Icons";

interface NavTab {
  href: string;
  label: string;
  icon: typeof HomeIcon;
}

const LEFT_TABS: readonly NavTab[] = [
  { href: "/dashboard", label: "Home", icon: HomeIcon },
  { href: "/transactions", label: "Cashflow", icon: CashflowIcon },
];

const RIGHT_TABS: readonly NavTab[] = [
  { href: "/planner", label: "Payday", icon: PaydayIcon },
  { href: "/accounts", label: "Cards", icon: WalletIcon },
];

export function MobileBottomNav({ pathname }: { pathname: string }) {
  function isActive(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function renderTab(item: NavTab) {
    const Icon = item.icon;
    const active = isActive(item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className="relative flex flex-col items-center justify-center gap-1 min-h-[46px] bg-transparent px-1.5 py-1 transition-colors"
        style={{
          color: active ? "var(--brand-accent)" : "var(--text-secondary)",
        }}
      >
        {active && (
          <motion.span
            layoutId="mobile-nav-active-pill"
            transition={SPRING_NAV_INDICATOR}
            className="absolute top-0.5 h-[2.5px] w-5 rounded-full"
            style={{ backgroundColor: "var(--brand-accent)" }}
            aria-hidden="true"
          />
        )}
        <motion.span
          whileTap={{ scale: 0.9 }}
          transition={SPRING_TACTILE_TAP}
          className="inline-flex flex-col items-center justify-center gap-1"
        >
          <Icon size={20} strokeWidth={active ? 2.25 : 1.75} className="shrink-0 transition-colors" />
          <span
            className="text-xs leading-[1.2] tracking-tight whitespace-nowrap transition-colors"
            style={{ fontWeight: active ? 700 : 400 }}
          >
            {item.label}
          </span>
        </motion.span>
      </Link>
    );
  }

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="lg:hidden fixed inset-x-3 z-30 pointer-events-none"
      style={{
        bottom: "calc(12px + env(safe-area-inset-bottom, 0px))",
        transform: "translate3d(0, 0, 0)",
        WebkitTransform: "translate3d(0, 0, 0)",
        willChange: "transform",
      }}
    >
      <div
        className="pointer-events-auto relative mx-auto max-w-md rounded-[22px] px-2 py-1 flex items-center justify-between gap-1 border backdrop-blur-xl"
        style={{
          backgroundColor: "color-mix(in srgb, var(--bg-surface) 88%, transparent)",
          borderColor: "var(--border-control)",
          boxShadow: "var(--shadow-dock)",
        }}
      >
        {/* Left Pair */}
        <div className="flex-1 grid grid-cols-2 items-center gap-0.5">
          {LEFT_TABS.map(renderTab)}
        </div>

        {/* Prominent Centered + CTA */}
        <div className="shrink-0 flex items-center justify-center px-1.5">
          <motion.div
            whileHover={{ scale: 1.05, y: -1 }}
            whileTap={{ scale: 0.93 }}
            transition={{ type: "spring", stiffness: 450, damping: 24 }}
            className="-mt-5"
          >
            <Link
              href="/transactions?new=1"
              aria-label="Add new transaction"
              title="Add transaction"
              className="relative inline-flex h-[54px] w-[54px] items-center justify-center rounded-full text-white"
              style={{
                background:
                  "linear-gradient(135deg, #023E8A 0%, #0068A8 54%, #0077B6 100%)",
                boxShadow:
                  "0 0 0 3.5px var(--bg-canvas), 0 12px 24px -6px rgba(2, 62, 138, 0.56), inset 0 1px 0 rgba(144, 224, 239, 0.55)",
              }}
            >
              <PlusIcon size={24} strokeWidth={2.6} className="relative z-10" />
            </Link>
          </motion.div>
        </div>

        {/* Right Pair */}
        <div className="flex-1 grid grid-cols-2 items-center gap-0.5">
          {RIGHT_TABS.map(renderTab)}
        </div>
      </div>
    </nav>
  );
}
