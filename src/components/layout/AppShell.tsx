"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { getInitials } from "@/src/lib/format/currency";
import type { AuthUser } from "@/src/modules/auth/service";
import { PageTransition } from "@/src/components/motion/MotionPrimitives";
import { MobileBottomNav } from "@/src/components/layout/MobileBottomNav";
import { useSmoothScroll } from "@/src/components/motion/SmoothScrollProvider";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import {
  BudgetIcon,
  CashflowIcon,
  ChartIcon,
  ChevronDownIcon,
  CloseIcon,
  DebtIcon,
  EyeIcon,
  EyeOffIcon,
  FinrestLogo,
  HomeIcon,
  LogoutIcon,
  MenuIcon,
  MoonIcon,
  PaydayIcon,
  PlusIcon,
  RecurringIcon,
  ReportIcon,
  SavingsIcon,
  SettingsIcon,
  SunIcon,
  WalletIcon,
} from "@/src/components/ui/Icons";

interface NavItem {
  href: string;
  label: string;
  icon: typeof HomeIcon;
}

const PRIMARY_NAV: NavItem[] = [
  { href: "/dashboard", label: "Beranda", icon: HomeIcon },
  { href: "/transactions", label: "Cashflow", icon: CashflowIcon },
  { href: "/accounts", label: "Rekening", icon: WalletIcon },
  { href: "/budgets", label: "Budget", icon: BudgetIcon },
  { href: "/debts", label: "Cicilan", icon: DebtIcon },
  { href: "/savings", label: "Tabungan", icon: SavingsIcon },
  { href: "/planner", label: "Payday", icon: PaydayIcon },
];

const MORE_NAV: NavItem[] = [
  { href: "/recurring", label: "Tagihan Rutin", icon: RecurringIcon },
  { href: "/analytics", label: "Analitik", icon: ChartIcon },
  { href: "/reports", label: "Export & PDF", icon: ReportIcon },
  { href: "/settings", label: "Pengaturan", icon: SettingsIcon },
];

const DRAWER_GROUPS: { group: string; items: NavItem[] }[] = [
  {
    group: "Utama",
    items: [
      { href: "/dashboard", label: "Beranda", icon: HomeIcon },
      { href: "/transactions", label: "Cashflow", icon: CashflowIcon },
      { href: "/accounts", label: "Rekening", icon: WalletIcon },
    ],
  },
  {
    group: "Atur Keuangan",
    items: [
      { href: "/budgets", label: "Budget Bulanan", icon: BudgetIcon },
      { href: "/debts", label: "Strategi Cicilan", icon: DebtIcon },
      { href: "/savings", label: "Tabungan 1-ke-1", icon: SavingsIcon },
      { href: "/planner", label: "Payday & Smart Split", icon: PaydayIcon },
      { href: "/recurring", label: "Tagihan Rutin", icon: RecurringIcon },
    ],
  },
  {
    group: "Laporan & Akun",
    items: [
      { href: "/analytics", label: "Analitik & Skor", icon: ChartIcon },
      { href: "/reports", label: "Export & PDF", icon: ReportIcon },
      { href: "/settings", label: "Pengaturan Akun", icon: SettingsIcon },
    ],
  },
];

export function AppShell({
  user,
  children,
}: {
  user: AuthUser;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme, privacyMode, togglePrivacyMode, setPrivacyMode } =
    useAppPreferences();
  const { lockScroll, unlockScroll } = useSmoothScroll();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const userRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem("finrest_privacy_mode") === null && user.privacyModeDefault) {
        setPrivacyMode(true);
      }
    } catch {}
  }, [user.privacyModeDefault, setPrivacyMode]);

  useEffect(() => {
    setDrawerOpen(false);
    setMoreOpen(false);
    setUserMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    lockScroll();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDrawerOpen(false);
        menuBtnRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unlockScroll();
    };
  }, [drawerOpen, lockScroll, unlockScroll]);

  useEffect(() => {
    if (!moreOpen && !userMenuOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMoreOpen(false);
        setUserMenuOpen(false);
      }
    }
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (moreOpen && moreRef.current && !moreRef.current.contains(target)) {
        setMoreOpen(false);
      }
      if (userMenuOpen && userRef.current && !userRef.current.contains(target)) {
        setUserMenuOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [moreOpen, userMenuOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await apiRequest("/api/auth/logout", { method: "POST", body: JSON.stringify({}) });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const isMoreActive = MORE_NAV.some((item) => isActive(item.href));

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="fintech-topbar sticky top-0 z-30 h-[68px]">
        <div className="max-w-[1220px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              ref={menuBtnRef}
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              aria-label="Buka menu navigasi"
              title="Buka menu navigasi"
              className="lg:hidden glass-pill inline-flex h-[42px] w-[42px] items-center justify-center rounded-full transition-colors"
              style={{ color: "var(--text-primary)" }}
            >
              <MenuIcon size={19} />
            </button>

            <Link href="/dashboard" aria-label="Beranda Finrest" className="inline-flex items-center shrink-0">
              <FinrestLogo />
            </Link>
          </div>

          <nav
            aria-label="Navigasi utama"
            className="hidden lg:flex glass-pill items-center gap-1 rounded-full p-1.5"
          >
            {PRIMARY_NAV.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="relative px-3.5 py-2 rounded-full text-[13px] transition-colors whitespace-nowrap"
                  style={{
                    color: active ? "var(--brand-btn-text)" : "var(--text-secondary)",
                    fontWeight: active ? 700 : 600,
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="fintech-topnav-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-full"
                      style={{ backgroundColor: "var(--brand-primary)" }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}

            <div ref={moreRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setMoreOpen((v) => !v);
                  setUserMenuOpen(false);
                }}
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                className="relative inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-[13px] font-semibold whitespace-nowrap"
                style={{
                  color: isMoreActive ? "var(--brand-text-on-tint)" : "var(--text-secondary)",
                  backgroundColor: isMoreActive ? "var(--brand-tint)" : "transparent",
                }}
              >
                <span>Lainnya</span>
                <ChevronDownIcon size={14} />
              </button>

              <AnimatePresence>
                {moreOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    role="menu"
                    className="glass-elevated absolute right-0 mt-2.5 w-60 rounded-[18px] p-2 z-50"
                    style={{
                      boxShadow: "var(--shadow-modal)",
                    }}
                  >
                    {MORE_NAV.map((item) => {
                      const Icon = item.icon;
                      const active = isActive(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          role="menuitem"
                          className="flex items-center gap-3 min-h-[42px] px-3 rounded-[12px] text-sm transition-colors"
                          style={{
                            backgroundColor: active ? "var(--brand-tint)" : "transparent",
                            color: active ? "var(--brand-text-on-tint)" : "var(--text-primary)",
                            fontWeight: active ? 700 : 500,
                          }}
                        >
                          <Icon size={17} />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePrivacyMode}
              aria-pressed={privacyMode}
              title="Mode Privasi (Shift + P)"
              aria-label={privacyMode ? "Nonaktifkan Mode Privasi" : "Aktifkan Mode Privasi"}
              className="glass-pill inline-flex h-[42px] w-[42px] items-center justify-center rounded-full transition-colors"
              style={{
                backgroundColor: privacyMode ? "var(--brand-tint)" : undefined,
                color: privacyMode ? "var(--brand-text-on-tint)" : "var(--text-primary)",
              }}
            >
              {privacyMode ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === "light" ? "Tema Gelap" : "Tema Terang"}
              aria-label={theme === "light" ? "Ubah ke tema gelap" : "Ubah ke tema terang"}
              className="glass-pill inline-flex h-[42px] w-[42px] items-center justify-center rounded-full transition-colors"
              style={{
                color: "var(--text-primary)",
              }}
            >
              {theme === "light" ? <MoonIcon size={18} /> : <SunIcon size={18} />}
            </button>

            <Link
              href="/transactions?new=1"
              className="hidden sm:inline-flex btn-primary rounded-full min-h-[42px] px-4 text-[13px]"
            >
              <PlusIcon size={16} />
              <span>Catat</span>
            </Link>

            <div ref={userRef} className="relative hidden lg:block">
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen((v) => !v);
                  setMoreOpen(false);
                }}
                aria-expanded={userMenuOpen}
                aria-label="Menu akun pengguna"
                className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-full text-xs font-extrabold transition-transform active:scale-95"
                style={{
                  backgroundColor: "var(--brand-tint)",
                  color: "var(--brand-text-on-tint)",
                }}
              >
                {getInitials(user.displayName)}
              </button>

              <AnimatePresence>
                {userMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    role="menu"
                    className="glass-elevated absolute right-0 mt-2.5 w-60 rounded-[18px] p-2 z-50"
                    style={{
                      boxShadow: "var(--shadow-modal)",
                    }}
                  >
                    <div className="px-3 py-2.5 border-b mb-1" style={{ borderColor: "var(--border-subtle)" }}>
                      <p className="text-sm font-bold truncate">{user.displayName}</p>
                      <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                        {user.email}
                      </p>
                    </div>
                    <Link
                      href="/settings"
                      role="menuitem"
                      className="flex items-center gap-2.5 min-h-[42px] px-3 rounded-[12px] text-sm font-medium"
                    >
                      <SettingsIcon size={17} />
                      <span>Pengaturan Akun</span>
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      disabled={loggingOut}
                      className="w-full flex items-center gap-2.5 min-h-[42px] px-3 rounded-[12px] text-sm font-semibold"
                      style={{ color: "var(--status-danger)" }}
                    >
                      <LogoutIcon size={17} />
                      <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-32 sm:pb-14"
      >
        <PageTransition key={pathname}>{children}</PageTransition>
      </main>

      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            key="mobile-nav-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            data-lenis-prevent
            className="fixed inset-0 z-50 lg:hidden flex bg-black/45"
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setDrawerOpen(false);
                menuBtnRef.current?.focus();
              }
            }}
          >
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              data-lenis-prevent
              className="glass-elevated w-[290px] max-w-[85vw] h-full flex flex-col p-5 overflow-y-auto rounded-r-[24px]"
              style={{
                boxShadow: "var(--shadow-modal)",
              }}
            >
              <div className="flex items-center justify-between pb-4">
                <FinrestLogo />
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    menuBtnRef.current?.focus();
                  }}
                  aria-label="Tutup menu"
                  className="btn-icon rounded-full"
                >
                  <CloseIcon size={18} />
                </button>
              </div>

              <div
                className="flex items-center gap-3 rounded-[16px] p-3 mb-4"
                style={{ backgroundColor: "var(--bg-subtle)" }}
              >
                <span
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
                  style={{ backgroundColor: "var(--brand-tint)", color: "var(--brand-text-on-tint)" }}
                  aria-hidden="true"
                >
                  {getInitials(user.displayName)}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{user.displayName}</p>
                  <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                    {user.email}
                  </p>
                </div>
              </div>

              <nav className="flex-1 space-y-5">
                {DRAWER_GROUPS.map((section) => (
                  <div key={section.group}>
                    <p
                      className="px-3 mb-1.5 text-xs font-semibold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {section.group}
                    </p>
                    <ul className="space-y-1">
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.href);
                        return (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              aria-current={active ? "page" : undefined}
                              className="flex items-center gap-3 min-h-[44px] rounded-[14px] px-3 text-sm"
                              style={{
                                backgroundColor: active ? "var(--brand-tint)" : "transparent",
                                color: active ? "var(--brand-text-on-tint)" : "var(--text-primary)",
                                fontWeight: active ? 700 : 500,
                              }}
                            >
                              <Icon size={18} />
                              <span>{item.label}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </nav>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="btn-danger w-full mt-4 rounded-full"
              >
                <LogoutIcon size={17} />
                <span>{loggingOut ? "Keluar..." : "Keluar Akun"}</span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <MobileBottomNav pathname={pathname} />
    </div>
  );
}
