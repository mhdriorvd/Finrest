"use client";

import { motion } from "motion/react";
import Link from "next/link";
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
        className="flex flex-col items-center justify-center gap-1 min-h-[46px] bg-transparent px-1.5 py-1 transition-colors"
        style={{
          color: active ? "var(--brand-accent)" : "var(--text-secondary)",
        }}
      >
        <Icon size={20} strokeWidth={active ? 2.25 : 1.75} className="shrink-0 transition-colors" />
        <span
          className="text-[10.5px] leading-none tracking-tight whitespace-nowrap transition-colors"
          style={{ fontWeight: active ? 700 : 500 }}
        >
          {item.label}
        </span>
      </Link>
    );
  }

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="lg:hidden fixed bottom-3 inset-x-3 z-30 pointer-events-none"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div
        className="pointer-events-auto relative mx-auto max-w-md rounded-full px-2 py-1.5 flex items-center justify-between gap-1 border"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
          boxShadow: "var(--shadow-dock)",
        }}
      >
        {/* Left Pair */}
        <div className="flex-1 grid grid-cols-2 items-center gap-0.5">
          {LEFT_TABS.map(renderTab)}
        </div>

        {/* Prominent Centered + CTA (Catat Transaksi) */}
        <div className="shrink-0 flex items-center justify-center px-1.5">
          <motion.div
            whileHover={{ scale: 1.06, y: -2 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: "spring", stiffness: 450, damping: 24 }}
            className="-mt-6"
          >
            <Link
              href="/transactions?new=1"
              aria-label="Add new transaction"
              title="Add transaction"
              className="relative inline-flex h-[58px] w-[58px] items-center justify-center rounded-full text-white"
              style={{
                background:
                  "linear-gradient(135deg, #023E8A 0%, #0077B6 48%, #0096C7 100%)",
                boxShadow:
                  "0 0 0 4px var(--bg-canvas), 0 14px 28px -6px rgba(0, 150, 199, 0.62), inset 0 1.5px 0 rgba(144, 224, 239, 0.6)",
              }}
            >
              <span
                className="pointer-events-none absolute inset-0 rounded-full opacity-45"
                style={{
                  background:
                    "radial-gradient(circle at 28% 20%, rgba(144, 224, 239, 0.8), transparent 56%)",
                }}
                aria-hidden="true"
              />
              <PlusIcon size={26} strokeWidth={2.7} className="relative z-10" />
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
