"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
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
    group: "Overview",
    items: [
      { href: "/dashboard", label: "Home", icon: HomeIcon },
      { href: "/transactions", label: "Cashflow", icon: CashflowIcon },
      { href: "/accounts", label: "Cards & Accounts", icon: WalletIcon },
    ],
  },
  {
    group: "Money Plan",
    items: [
      { href: "/budgets", label: "Monthly Budgets", icon: BudgetIcon },
      { href: "/debts", label: "Debt Payoff", icon: DebtIcon },
      { href: "/savings", label: "Savings Goals", icon: SavingsIcon },
      { href: "/planner", label: "Payday Split", icon: PaydayIcon },
      { href: "/recurring", label: "Recurring Bills", icon: RecurringIcon },
    ],
  },
  {
    group: "Reports & Account",
    items: [
      { href: "/analytics", label: "Analytics & Score", icon: ChartIcon },
      { href: "/reports", label: "Exports & PDF", icon: ReportIcon },
      { href: "/settings", label: "Settings", icon: SettingsIcon },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Home",
  "/transactions": "Cashflow",
  "/accounts": "Cards & Accounts",
  "/budgets": "Monthly Budgets",
  "/debts": "Debt Payoff",
  "/savings": "Savings Goals",
  "/planner": "Payday Split",
  "/recurring": "Recurring Bills",
  "/analytics": "Analytics & Score",
  "/reports": "Exports & Backup",
  "/settings": "Account Settings",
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
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem("finrest_privacy_mode") === null && user.privacyModeDefault) {
        setPrivacyMode(true);
      }
    } catch {}
  }, [user.privacyModeDefault, setPrivacyMode]);

  useEffect(() => {
    setDrawerOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!profileOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [profileOpen]);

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
              <Link href="/dashboard" aria-label="Finrest home" className="inline-flex items-center">
                <FinrestLogo />
              </Link>
            </div>

            <Link
              href="/transactions?new=1"
              className="w-full inline-flex items-center justify-center gap-2 rounded-full min-h-[44px] px-4 text-[13.5px] font-bold text-white transition-transform duration-150 hover:scale-[1.015] active:scale-[0.98]"
              style={{
                background:
                  "linear-gradient(135deg, #023E8A 0%, #0077B6 52%, #0096C7 100%)",
                boxShadow:
                  "0 10px 22px -8px rgba(0, 150, 199, 0.56), inset 0 1px 0 rgba(144, 224, 239, 0.5)",
              }}
            >
              <PlusIcon size={17} strokeWidth={2.4} />
              <span>Add Transaction</span>
            </Link>

            <nav aria-label="Main navigation" className="space-y-5">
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

          <div className="pt-4 mt-4 border-t" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="flex items-stretch gap-2">
              <Link
                href="/settings"
                className="flex-1 min-w-0 flex items-center gap-2.5 rounded-[12px] px-2.5 py-2 group transition-opacity hover:opacity-90"
                style={{ backgroundColor: "var(--bg-subtle)" }}
              >
                <span
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                  style={{
                    background: "linear-gradient(135deg, #023E8A 0%, #0077B6 55%, #0096C7 100%)",
                  }}
                >
                  {getInitials(user.displayName)}
                </span>
                <p className="min-w-0 text-xs font-bold truncate group-hover:underline">
                  {user.displayName}
                </p>
              </Link>

              <button
                type="button"
                onClick={toggleTheme}
                aria-pressed={theme === "dark"}
                title={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
                aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
                className="inline-flex w-10 shrink-0 items-center justify-center rounded-[12px] transition-colors"
                style={{
                  backgroundColor: theme === "dark" ? "var(--brand-tint)" : "var(--bg-subtle)",
                  border:
                    theme === "dark"
                      ? "1px solid var(--brand-accent)"
                      : "1px solid transparent",
                  color: theme === "dark" ? "var(--brand-accent)" : "var(--text-secondary)",
                }}
              >
                {theme === "light" ? <MoonIcon size={16} /> : <SunIcon size={16} />}
              </button>
            </div>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Clean Minimal Top Utility Bar */}
          <header className="fintech-topbar sticky top-0 z-30 h-[62px]">
            <div className="w-full h-full px-4 sm:px-6 lg:px-7 flex items-center justify-between gap-3">
              {/* Mobile/Tablet Left */}
              <div className="flex items-center gap-2.5 lg:hidden min-w-0">
                <button
                  ref={menuBtnRef}
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-expanded={drawerOpen}
                  aria-label="Open navigation menu"
                  className="glass-pill inline-flex h-10 w-10 items-center justify-center rounded-full"
                  style={{ color: "var(--text-primary)" }}
                >
                  <MenuIcon size={18} />
                </button>
                <Link href="/dashboard" aria-label="Finrest home" className="inline-flex items-center">
                  <FinrestLogo compact />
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
                  Shift + P privacy
                </span>
              </div>

              {/* Right Privacy Button + Profile Menu */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePrivacyMode}
                  aria-pressed={privacyMode}
                  title="Privacy mode (Shift + P)"
                  aria-label={privacyMode ? "Show balances" : "Hide balances"}
                  className="glass-pill inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors"
                  style={{
                    backgroundColor: privacyMode ? "var(--brand-tint)" : undefined,
                    color: privacyMode ? "var(--brand-text-on-tint)" : "var(--text-primary)",
                  }}
                >
                  {privacyMode ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
                </button>

                <div ref={profileMenuRef} className="relative flex items-center">
                  <button
                    type="button"
                    onClick={() => setProfileOpen((v) => !v)}
                    aria-expanded={profileOpen}
                    aria-haspopup="menu"
                    aria-label="Account menu"
                    className="inline-flex items-center gap-2.5 sm:gap-3 rounded-full bg-transparent pl-1.5 pr-1 py-1 transition-opacity hover:opacity-90"
                  >
                    <span
                      className="hidden sm:inline-block max-w-[168px] truncate text-[13.5px] font-semibold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {user.displayName}
                    </span>
                    <span
                      className="hidden sm:block h-6 w-px shrink-0"
                      style={{ backgroundColor: "var(--border-subtle)" }}
                      aria-hidden="true"
                    />
                    <span
                      className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white transition-transform active:scale-95"
                      style={{
                        background:
                          "linear-gradient(135deg, #023E8A 0%, #0077B6 55%, #0096C7 100%)",
                        boxShadow: profileOpen
                          ? "0 0 0 3px rgba(0, 150, 199, 0.28)"
                          : "0 2px 8px rgba(2, 62, 138, 0.22)",
                      }}
                    >
                      {getInitials(user.displayName)}
                    </span>
                    <ChevronDownIcon
                      size={15}
                      strokeWidth={2.1}
                      className={`shrink-0 transition-transform duration-200 ${
                        profileOpen ? "rotate-180" : ""
                      }`}
                      style={{ color: "var(--text-secondary)" }}
                    />
                  </button>

                  <AnimatePresence>
                    {profileOpen && (
                      <motion.div
                        key="profile-dropdown-card"
                        role="menu"
                        aria-label="Account menu"
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute right-0 top-[calc(100%+10px)] z-50 w-[272px] sm:w-[292px] overflow-hidden rounded-[16px]"
                        style={{
                          backgroundColor: "var(--bg-surface-strong)",
                          border: "1px solid var(--border-subtle)",
                          boxShadow: "var(--shadow-modal)",
                        }}
                      >
                        {/* Ocean Blue Scenic Banner Header */}
                        <div
                          className="relative overflow-hidden px-5 py-5"
                          style={{
                            background:
                              "linear-gradient(135deg, #023E8A 0%, #0068A8 56%, #0096C7 100%)",
                          }}
                        >
                          {/* Subtle Architectural Skyline Silhouette & Aqua Glow */}
                          <svg
                            viewBox="0 0 300 96"
                            preserveAspectRatio="none"
                            className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
                            aria-hidden="true"
                          >
                            <circle cx="255" cy="18" r="54" fill="#90E0EF" fillOpacity="0.45" />
                            <path
                              d="M0 96V42h24v54H0zm28 0V26h30v70H28zm36 0V50h22v46H64zm28 0V18h34v78H92zm40 0V36h26v60h-26zm32 0V22h32v74h-32zm38 0V44h28v52h-28zm34 0V30h34v66h-34zm38 0V48h26v48h-26z"
                              fill="#FFFFFF"
                              fillOpacity="0.35"
                            />
                            <path
                              d="M0 78Q75 64 150 78T300 72V96H0Z"
                              fill="#02285C"
                              fillOpacity="0.45"
                            />
                          </svg>

                          <div className="relative z-10 flex items-center gap-3.5">
                            <span
                              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-extrabold shadow-md"
                              style={{
                                backgroundColor: "#FFFFFF",
                                color: "#023E8A",
                                boxShadow: "0 4px 12px rgba(2, 30, 74, 0.28)",
                              }}
                            >
                              {getInitials(user.displayName)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-[15px] font-bold leading-snug text-white">
                                {user.displayName}
                              </p>
                              <p className="mt-0.5 truncate text-xs text-white/80">
                                {user.email}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Account Actions Body */}
                        <div className="px-5 py-4 space-y-3">
                          <p
                            className="text-[11px] font-extrabold uppercase tracking-[0.08em]"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            My Account
                          </p>

                          <div className="space-y-1">
                            <Link
                              href="/settings"
                              role="menuitem"
                              onClick={() => setProfileOpen(false)}
                              className="flex items-center gap-2.5 py-2 text-[14px] font-medium transition-colors hover:opacity-80"
                              style={{ color: "var(--text-primary)" }}
                            >
                              <SettingsIcon
                                size={16}
                                style={{ color: "var(--text-secondary)" }}
                              />
                              <span>Settings</span>
                            </Link>

                            <button
                              type="button"
                              role="menuitem"
                              disabled={loggingOut}
                              onClick={() => {
                                setProfileOpen(false);
                                void handleLogout();
                              }}
                              className="flex w-full items-center gap-2.5 py-2 text-left text-[14px] font-semibold transition-colors hover:opacity-80 disabled:opacity-50"
                              style={{
                                color: theme === "dark" ? "#90E0EF" : "#006BA6",
                              }}
                            >
                              <LogoutIcon size={16} />
                              <span>{loggingOut ? "Signing out..." : "Log out"}</span>
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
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
              aria-label="Navigation menu"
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
                    aria-label="Close navigation menu"
                    className="btn-icon rounded-full"
                  >
                    <CloseIcon size={18} />
                  </button>
                </div>

                <div className="flex items-stretch gap-2 mb-4">
                  <Link
                    href="/settings"
                    className="flex-1 min-w-0 flex items-center gap-2.5 rounded-[14px] px-2.5 py-2 transition-opacity hover:opacity-90"
                    style={{ backgroundColor: "var(--bg-subtle)" }}
                  >
                    <span
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                      style={{
                        background:
                          "linear-gradient(135deg, #023E8A 0%, #0077B6 55%, #0096C7 100%)",
                      }}
                      aria-hidden="true"
                    >
                      {getInitials(user.displayName)}
                    </span>
                    <p className="min-w-0 text-sm font-bold truncate">{user.displayName}</p>
                  </Link>

                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-pressed={theme === "dark"}
                    title={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
                    aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
                    className="inline-flex w-11 shrink-0 items-center justify-center rounded-[14px] transition-colors"
                    style={{
                      backgroundColor: theme === "dark" ? "var(--brand-tint)" : "var(--bg-subtle)",
                      border:
                        theme === "dark"
                          ? "1px solid var(--brand-accent)"
                          : "1px solid transparent",
                      color: theme === "dark" ? "var(--brand-accent)" : "var(--text-secondary)",
                    }}
                  >
                    {theme === "light" ? <MoonIcon size={17} /> : <SunIcon size={17} />}
                  </button>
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
                  <span>{loggingOut ? "Signing out..." : "Log out"}</span>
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
