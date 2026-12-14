"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { getInitials } from "@/src/lib/format/currency";
import type { AuthUser } from "@/src/modules/auth/service";
import { PageTransition } from "@/src/components/motion/MotionPrimitives";
import { SquishSwitch } from "@/src/components/reactbits";
import { MobileBottomNav } from "@/src/components/layout/MobileBottomNav";
import { useSmoothScroll } from "@/src/components/motion/SmoothScrollProvider";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import {
  BudgetIcon,
  CashflowIcon,
  ChartIcon,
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

const AppUserContext = createContext<AuthUser | null>(null);

export function useAppUser(): AuthUser | null {
  return useContext(AppUserContext);
}

interface NavItem {
  href: string;
  label: string;
  icon: typeof HomeIcon;
}

const NAV_GROUPS: { group: string; items: NavItem[] }[] = [
  {
    group: "Utama",
    items: [
      { href: "/dashboard", label: "Beranda", icon: HomeIcon },
      { href: "/transactions", label: "Cashflow", icon: CashflowIcon },
      { href: "/accounts", label: "Kartu & Rekening", icon: WalletIcon },
    ],
  },
  {
    group: "Atur Keuangan",
    items: [
      { href: "/budgets", label: "Budget Bulanan", icon: BudgetIcon },
      { href: "/debts", label: "Strategi Cicilan", icon: DebtIcon },
      { href: "/savings", label: "Tabungan 1-ke-1", icon: SavingsIcon },
      { href: "/planner", label: "Payday Split", icon: PaydayIcon },
      { href: "/recurring", label: "Tagihan Rutin", icon: RecurringIcon },
    ],
  },
  {
    group: "Laporan & Akun",
    items: [
      { href: "/analytics", label: "Analitik & Skor", icon: ChartIcon },
      { href: "/reports", label: "Export & PDF", icon: ReportIcon },
      { href: "/settings", label: "Pengaturan", icon: SettingsIcon },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Beranda",
  "/transactions": "Cashflow",
  "/accounts": "Kartu & Rekening",
  "/budgets": "Budget Bulanan",
  "/debts": "Strategi Cicilan",
  "/savings": "Tabungan 1-ke-1",
  "/planner": "Payday Split",
  "/recurring": "Tagihan Rutin",
  "/analytics": "Analitik & Skor",
  "/reports": "Export & Backup",
  "/settings": "Pengaturan Akun",
};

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
  const [loggingOut, setLoggingOut] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem("finrest_privacy_mode") === null && user.privacyModeDefault) {
        setPrivacyMode(true);
      }
    } catch {}
  }, [user.privacyModeDefault, setPrivacyMode]);

  useEffect(() => {
    setDrawerOpen(false);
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

  const currentTitle =
    Object.entries(ROUTE_TITLES).find(([prefix]) => isActive(prefix))?.[1] ?? "Finrest";

  return (
    <AppUserContext.Provider value={user}>
      <div className="min-h-dvh flex">
        {/* Desktop Modern Slim Left Sidebar */}
        <aside className="fintech-sidebar hidden lg:flex lg:flex-col lg:justify-between sticky top-0 h-dvh w-[248px] shrink-0 p-4 overflow-y-auto thin-scroll">
          <div className="space-y-5">
            <div className="flex items-center justify-between px-1.5 pt-0.5">
              <Link href="/dashboard" aria-label="Beranda Finrest" className="inline-flex items-center">
                <FinrestLogo />
              </Link>
            </div>

            <Link
              href="/transactions?new=1"
              className="w-full inline-flex items-center justify-center gap-2 rounded-full min-h-[44px] px-4 text-[13.5px] font-bold text-white transition-transform duration-150 hover:scale-[1.015] active:scale-[0.98]"
              style={{
                background:
                  "linear-gradient(135deg, #1D4ED8 0%, #2563EB 52%, #0EA5E9 100%)",
                boxShadow:
                  "0 10px 22px -8px rgba(37, 99, 235, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.35)",
              }}
            >
              <PlusIcon size={17} strokeWidth={2.4} />
              <span>Catat Transaksi</span>
            </Link>

            <nav aria-label="Navigasi utama" className="space-y-5">
              {NAV_GROUPS.map((section) => (
                <div key={section.group}>
                  <p
                    className="px-2.5 mb-1.5 text-[11px] font-bold uppercase tracking-[0.07em]"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {section.group}
                  </p>
                  <ul className="space-y-0.5">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const active = isActive(item.href);
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            className="flex items-center gap-2.5 min-h-[38px] bg-transparent px-2.5 text-[13.5px] transition-colors"
                            style={{
                              color: active ? "var(--brand-accent)" : "var(--text-secondary)",
                              fontWeight: active ? 700 : 500,
                            }}
                          >
                            <Icon size={18} strokeWidth={active ? 2.25 : 1.75} className="shrink-0 transition-colors" />
                            <span className="truncate">{item.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
          </div>

          <div className="pt-4 mt-4 border-t space-y-3" style={{ borderColor: "var(--border-subtle)" }}>
            <div
              className="rounded-xl p-2.5 space-y-2"
              style={{ backgroundColor: "var(--bg-subtle)" }}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                <span style={{ color: "var(--text-secondary)" }}>Mode Privasi</span>
                <SquishSwitch
                  checked={privacyMode}
                  onChange={setPrivacyMode}
                  width={36}
                  height={20}
                  ariaLabel="Toggle Mode Privasi"
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                <span style={{ color: "var(--text-secondary)" }}>Tema Gelap</span>
                <SquishSwitch
                  checked={theme === "dark"}
                  onChange={() => toggleTheme()}
                  width={36}
                  height={20}
                  ariaLabel="Toggle Tema Gelap"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 px-1">
              <Link href="/settings" className="flex items-center gap-2.5 min-w-0 group">
                <span
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
                  style={{
                    backgroundColor: "var(--brand-tint)",
                    color: "var(--brand-text-on-tint)",
                  }}
                >
                  {getInitials(user.displayName)}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate group-hover:underline">
                    {user.displayName}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: "var(--text-secondary)" }}>
                    Gajian tgl {user.paydayDate}
                  </p>
                </div>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                aria-label="Keluar dari akun"
                title="Keluar"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors"
                style={{
                  backgroundColor: "var(--status-danger-bg)",
                  color: "var(--status-danger)",
                }}
              >
                <LogoutIcon size={15} />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Clean Minimal Top Utility Bar */}
          <header className="fintech-topbar sticky top-0 z-30 h-[62px]">
            <div className="max-w-[1120px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
              {/* Mobile/Tablet Left */}
              <div className="flex items-center gap-2.5 lg:hidden min-w-0">
                <button
                  ref={menuBtnRef}
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-expanded={drawerOpen}
                  aria-label="Buka menu navigasi"
                  className="glass-pill inline-flex h-10 w-10 items-center justify-center rounded-full"
                  style={{ color: "var(--text-primary)" }}
                >
                  <MenuIcon size={18} />
                </button>
                <Link href="/dashboard" aria-label="Beranda Finrest" className="inline-flex items-center">
                  <FinrestLogo />
                </Link>
              </div>

              {/* Desktop Left Context */}
              <div className="hidden lg:flex items-center gap-2.5 min-w-0">
                <span className="text-sm font-bold tracking-tight">{currentTitle}</span>
                <span
                  className="text-xs rounded-full px-2.5 py-0.5 font-medium"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  Shift + P privasi
                </span>
              </div>

              {/* Right Quick Utility Actions */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePrivacyMode}
                  aria-pressed={privacyMode}
                  title="Mode Privasi (Shift + P)"
                  aria-label={privacyMode ? "Nonaktifkan Mode Privasi" : "Aktifkan Mode Privasi"}
                  className="glass-pill inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors"
                  style={{
                    backgroundColor: privacyMode ? "var(--brand-tint)" : undefined,
                    color: privacyMode ? "var(--brand-text-on-tint)" : "var(--text-primary)",
                  }}
                >
                  {privacyMode ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  title={theme === "light" ? "Tema Gelap" : "Tema Terang"}
                  aria-label={theme === "light" ? "Ubah ke tema gelap" : "Ubah ke tema terang"}
                  className="glass-pill inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors"
                  style={{ color: "var(--text-primary)" }}
                >
                  {theme === "light" ? <MoonIcon size={17} /> : <SunIcon size={17} />}
                </button>

                <Link
                  href="/settings"
                  aria-label="Profil dan pengaturan akun"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full text-xs font-extrabold transition-transform active:scale-95"
                  style={{
                    backgroundColor: "var(--brand-primary)",
                    color: "var(--brand-btn-text)",
                  }}
                >
                  {getInitials(user.displayName)}
                </Link>
              </div>
            </div>
          </header>

          <main
            id="main-content"
            className="flex-1 w-full max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-28 lg:pb-12"
          >
            <PageTransition key={pathname}>{children}</PageTransition>
          </main>
        </div>

        {/* Mobile/Tablet Slide-In Drawer */}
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
                style={{ boxShadow: "var(--shadow-modal)" }}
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
                    style={{ backgroundColor: "var(--brand-primary)", color: "var(--brand-btn-text)" }}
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

                <div
                  className="rounded-[16px] p-3 mb-4 space-y-2.5"
                  style={{ backgroundColor: "var(--bg-subtle)" }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <span style={{ color: "var(--text-secondary)" }}>Mode Privasi</span>
                    <SquishSwitch
                      checked={privacyMode}
                      onChange={setPrivacyMode}
                      width={38}
                      height={22}
                      ariaLabel="Toggle Mode Privasi"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <span style={{ color: "var(--text-secondary)" }}>Tema Gelap</span>
                    <SquishSwitch
                      checked={theme === "dark"}
                      onChange={() => toggleTheme()}
                      width={38}
                      height={22}
                      ariaLabel="Toggle Tema Gelap"
                    />
                  </div>
                </div>

                <nav className="flex-1 space-y-5">
                  {NAV_GROUPS.map((section) => (
                    <div key={section.group}>
                      <p
                        className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider"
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
                                className="flex items-center gap-3 min-h-[42px] bg-transparent px-3 text-sm transition-colors"
                                style={{
                                  color: active ? "var(--brand-accent)" : "var(--text-secondary)",
                                  fontWeight: active ? 700 : 500,
                                }}
                              >
                                <Icon size={18} strokeWidth={active ? 2.25 : 1.75} className="shrink-0 transition-colors" />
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
    </AppUserContext.Provider>
  );
}
