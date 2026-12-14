"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { formatDateID, formatIDR, getTodayISO } from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { CategoryRecord, TransactionRecord } from "@/src/modules/transactions/repository";
import { useSmoothScroll } from "@/src/components/motion/SmoothScrollProvider";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { BankLogoMark } from "@/src/components/ui/BankLogos";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import { FintechDatePicker } from "@/src/components/ui/FormControls";
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  CheckIcon,
  CloseIcon,
  EditIcon,
  SearchIcon,
} from "@/src/components/ui/Icons";

const QUICK_AMOUNTS = [20_000, 50_000, 100_000, 500_000] as const;

function formatGroupedDigits(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (!digits) return "";
  const normalized = digits.replace(/^0+(?=\d)/, "");
  return normalized.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function getYesterdayISO(): string {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatCompactIDR(value: number, privacyMode: boolean): string {
  if (privacyMode) return "Rp •••";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)}k`;
  }
  return `${sign}Rp ${abs}`;
}

export interface TransactionSheetProps {
  open: boolean;
  editingTx: TransactionRecord | null;
  txType: "income" | "expense";
  onChangeTxType: (next: "income" | "expense") => void;
  amount: string;
  onChangeAmount: (rawDigits: string) => void;
  accountId: string;
  onChangeAccountId: (id: string) => void;
  date: string;
  onChangeDate: (iso: string) => void;
  categoryId: string;
  onChangeCategoryId: (id: string) => void;
  note: string;
  onChangeNote: (val: string) => void;
  paidViaQris: boolean;
  onChangePaidViaQris: (val: boolean) => void;
  accounts: AccountRecord[];
  categories: CategoryRecord[];
  saving: boolean;
  formError: string | null;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function TransactionSheet({
  open,
  editingTx,
  txType,
  onChangeTxType,
  amount,
  onChangeAmount,
  accountId,
  onChangeAccountId,
  date,
  onChangeDate,
  categoryId,
  onChangeCategoryId,
  note,
  onChangeNote,
  paidViaQris,
  onChangePaidViaQris,
  accounts,
  categories,
  saving,
  formError,
  onClose,
  onSubmit,
}: TransactionSheetProps) {
  const { theme, privacyMode } = useAppPreferences();
  const { lockScroll, unlockScroll } = useSmoothScroll();
  const amountInputRef = useRef<HTMLInputElement | null>(null);

  const [showAllCategories, setShowAllCategories] = useState(false);
  const [catSearch, setCatSearch] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);

  const todayIso = useMemo(() => getTodayISO(), []);
  const yesterdayIso = useMemo(() => getYesterdayISO(), []);

  useEffect(() => {
    if (!open) {
      setShowAllCategories(false);
      setCatSearch("");
      setShowDatePicker(false);
      return;
    }
    lockScroll();
    const focusTimer = window.setTimeout(() => {
      if (!editingTx && window.innerWidth >= 640) {
        amountInputRef.current?.focus();
      }
    }, 180);

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKey);
      unlockScroll();
    };
  }, [open, editingTx, onClose, lockScroll, unlockScroll]);

  const numericAmount = useMemo(() => Number(amount.replace(/[^0-9]/g, "")) || 0, [amount]);
  const displayAmount = useMemo(() => formatGroupedDigits(amount), [amount]);
  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === accountId) ?? null,
    [accounts, accountId]
  );

  const visibleCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    const list = q
      ? categories.filter((c) => c.name.toLowerCase().includes(q))
      : categories;

    if (showAllCategories || q) {
      return list;
    }

    const preview = list.slice(0, 6);
    if (categoryId && !preview.some((c) => c.id === categoryId)) {
      const selected = list.find((c) => c.id === categoryId);
      if (selected) {
        return [selected, ...preview.slice(0, 5)];
      }
    }
    return preview;
  }, [categories, catSearch, showAllCategories, categoryId]);

  const isToday = date === todayIso;
  const isYesterday = date === yesterdayIso;
  const isCustomDate = !isToday && !isYesterday;
  const isExpense = txType === "expense";

  function handleAmountInput(raw: string) {
    const digits = raw.replace(/[^0-9]/g, "").replace(/^0+(?=\d)/, "");
    onChangeAmount(digits);
  }

  function addQuickAmount(delta: number) {
    onChangeAmount(String(numericAmount + delta));
  }

  const ctaLabel = saving
    ? "Saving..."
    : editingTx
      ? numericAmount > 0
        ? `Save changes · ${formatIDR(numericAmount)}`
        : "Save changes"
      : isExpense
        ? numericAmount > 0
          ? `Save expense · ${formatIDR(numericAmount)}`
          : "Save expense"
        : numericAmount > 0
          ? `Save income · ${formatIDR(numericAmount)}`
          : "Save income";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="finrest-tx-sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          data-lenis-prevent
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[3px] p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tx-sheet-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.985 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            data-lenis-prevent
            className="glass-elevated flex flex-col w-full sm:max-w-[468px] max-h-[92dvh] overflow-hidden rounded-t-[28px] sm:rounded-[26px]"
            style={{
              boxShadow: "var(--shadow-modal)",
              border: "1px solid var(--border-input)",
            }}
          >
            {/* Mobile Drag Indicator */}
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
              <span
                className="h-1 w-10 rounded-full"
                style={{ backgroundColor: "var(--border-input-hover)" }}
              />
            </div>

            {/* Compact Header: Type Switcher Pill + Close */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-2 sm:pt-4 pb-2 shrink-0">
              <h2 id="tx-sheet-title" className="sr-only">
                {editingTx ? "Edit transaction" : "Add transaction"}
              </h2>

              {!editingTx ? (
                <div
                  role="tablist"
                  aria-label="Transaction type"
                  className="inline-flex flex-1 max-w-[270px] items-center rounded-full p-1"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  {(
                    [
                      {
                        value: "expense" as const,
                        label: "Expense",
                        icon: <ArrowUpRightIcon size={14} />,
                      },
                      {
                        value: "income" as const,
                        label: "Income",
                        icon: <ArrowDownLeftIcon size={14} />,
                      },
                    ] as const
                  ).map((opt) => {
                    const active = txType === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onChangeTxType(opt.value)}
                        className="relative flex-1 inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 px-3 text-[13px] font-bold transition-colors"
                        style={{
                          color: active ? "#ffffff" : "var(--text-secondary)",
                        }}
                      >
                        {active && (
                          <motion.span
                            layoutId="tx-sheet-type-pill"
                            transition={{ type: "spring", stiffness: 480, damping: 36 }}
                            className="absolute inset-0 rounded-full"
                            style={{
                              background:
                                opt.value === "expense"
                                  ? "linear-gradient(135deg, #C81E1E 0%, #991B1B 100%)"
                                  : "linear-gradient(135deg, #023E8A 0%, #015A9B 55%, #0077B6 100%)",
                              boxShadow:
                                opt.value === "expense"
                                  ? "0 4px 12px -2px rgba(200, 30, 30, 0.42)"
                                  : "0 4px 12px -2px rgba(0, 119, 182, 0.42)",
                            }}
                          />
                        )}
                        <span className="relative z-10 inline-flex items-center gap-1.5">
                          {opt.icon}
                          <span>{opt.label}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span
                    className="text-base font-bold tracking-tight"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Edit transaction
                  </span>
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: isExpense
                        ? "var(--status-danger-bg)"
                        : "var(--brand-tint)",
                      color: isExpense ? "var(--status-danger)" : "var(--brand-accent)",
                    }}
                  >
                    {isExpense ? "Expense" : "Income"}
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <CloseIcon size={16} />
              </button>
            </div>

            {/* Form Container with Scrollable Body + Sticky Bottom CTA */}
            <form onSubmit={onSubmit} className="flex flex-1 min-h-0 flex-col">
              <div className="flex-1 overflow-y-auto thin-scroll px-4 sm:px-5 pb-4 pt-1 space-y-4">
                {formError && (
                  <div
                    role="alert"
                    className="rounded-2xl px-3.5 py-2.5 text-xs font-semibold"
                    style={{
                      backgroundColor: "var(--status-danger-bg)",
                      color: "var(--status-danger)",
                    }}
                  >
                    {formError}
                  </div>
                )}

                {/* Hero Amount Stage */}
                <div
                  className="rounded-[22px] px-4 py-4 sm:py-5 text-center transition-colors"
                  style={{
                    background: isExpense
                      ? theme === "dark"
                        ? "linear-gradient(180deg, rgba(220, 38, 38, 0.12) 0%, rgba(11, 23, 42, 0.5) 100%)"
                        : "linear-gradient(180deg, #FEF2F2 0%, #FFF7F7 100%)"
                      : theme === "dark"
                        ? "linear-gradient(180deg, rgba(0, 150, 199, 0.16) 0%, rgba(11, 23, 42, 0.5) 100%)"
                        : "linear-gradient(180deg, #E4F5FB 0%, #F2FAFD 100%)",
                    border: isExpense
                      ? theme === "dark"
                        ? "1px solid rgba(248, 113, 113, 0.22)"
                        : "1px solid rgba(220, 38, 38, 0.14)"
                      : theme === "dark"
                        ? "1px solid rgba(144, 224, 239, 0.22)"
                        : "1px solid rgba(0, 150, 199, 0.2)",
                  }}
                >
                  <label
                    htmlFor="tx-hero-amount"
                    className="block text-[11px] font-bold uppercase tracking-[0.08em]"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {isExpense ? "Expense amount" : "Income amount"}
                  </label>

                  <div className="mt-1.5 relative flex items-baseline justify-center gap-1.5 px-8">
                    <span
                      className="text-lg sm:text-xl font-extrabold select-none shrink-0"
                      style={{
                        color: isExpense
                          ? "var(--status-danger)"
                          : theme === "dark"
                            ? "#90E0EF"
                            : "#023E8A",
                        opacity: 0.72,
                      }}
                    >
                      Rp
                    </span>
                    <input
                      ref={amountInputRef}
                      id="tx-hero-amount"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      required
                      placeholder="0"
                      value={displayAmount}
                      onChange={(e) => handleAmountInput(e.target.value)}
                      className={`w-full max-w-[280px] rounded-xl bg-transparent text-center font-extrabold leading-none tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-focus)] tabular-nums-idr placeholder:opacity-35 ${
                        displayAmount.length > 9
                          ? "text-[1.7rem] sm:text-[2rem]"
                          : "text-[2.15rem] sm:text-[2.45rem]"
                      }`}
                      style={{
                        color: displayAmount
                          ? isExpense
                            ? "var(--status-danger)"
                            : theme === "dark"
                              ? "#90E0EF"
                              : "#023E8A"
                          : "var(--text-primary)",
                      }}
                    />
                    {displayAmount && (
                      <button
                        type="button"
                        onClick={() => onChangeAmount("")}
                        aria-label="Clear amount"
                        className="absolute right-0 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full transition-opacity hover:opacity-80"
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          border: "1px solid var(--border-subtle)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        <CloseIcon size={12} />
                      </button>
                    )}
                  </div>

                  {/* Quick Amount Preset Pills */}
                  <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
                    {QUICK_AMOUNTS.map((amt) => {
                      const label =
                        amt >= 1_000_000 ? `+${amt / 1_000_000}M` : `+${amt / 1_000}k`;
                      return (
                        <motion.button
                          key={amt}
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => addQuickAmount(amt)}
                          className="rounded-full px-3 py-1 text-[11.5px] font-bold tabular-nums-idr transition-colors"
                          style={{
                            backgroundColor: "var(--bg-surface)",
                            border: "1px solid var(--border-subtle)",
                            color: "var(--text-primary)",
                            boxShadow: "0 1px 3px rgba(2, 62, 138, 0.05)",
                          }}
                        >
                          {label}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* 1-Tap Account Horizontal Selector */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-xs font-bold tracking-tight"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {isExpense ? "From account" : "Deposit to account"}
                    </span>
                    {selectedAccount && (
                      <span
                        className="text-[11.5px] font-semibold tabular-nums-idr"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        Balance {formatIDR(selectedAccount.currentBalance, privacyMode)}
                      </span>
                    )}
                  </div>

                  <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 no-scrollbar">
                    {accounts.map((acc) => {
                      const active = acc.id === accountId;
                      return (
                        <motion.button
                          key={acc.id}
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={() => onChangeAccountId(acc.id)}
                          aria-pressed={active}
                          className="shrink-0 flex items-center gap-2.5 rounded-2xl px-3 py-2 text-left transition-all"
                          style={{
                            backgroundColor: active
                              ? "var(--brand-tint)"
                              : "var(--bg-surface)",
                            border: active
                              ? theme === "dark"
                                ? "1.5px solid #90E0EF"
                                : "1.5px solid #0096C7"
                              : "1px solid var(--border-subtle)",
                            boxShadow: active
                              ? "0 4px 12px -4px rgba(0, 150, 199, 0.25)"
                              : "none",
                          }}
                        >
                          <BankLogoMark bankName={acc.bankName} fallbackColor={acc.color} size="xs" />
                          <div className="min-w-0">
                            <p
                              className="text-[12.5px] font-bold leading-tight truncate max-w-[120px]"
                              style={{
                                color: active
                                  ? theme === "dark"
                                    ? "#90E0EF"
                                    : "#023E8A"
                                  : "var(--text-primary)",
                              }}
                            >
                              {acc.name}
                            </p>
                            <p
                              className="text-[10.5px] font-medium tabular-nums-idr mt-0.5"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {formatCompactIDR(acc.currentBalance, privacyMode)}
                            </p>
                          </div>
                          {active && (
                            <span
                              className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-white"
                              style={{
                                backgroundColor: theme === "dark" ? "#0096C7" : "#023E8A",
                              }}
                            >
                              <CheckIcon size={10} strokeWidth={2.8} />
                            </span>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* 1-Tap Category Visual Chips */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-xs font-bold tracking-tight"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Category
                    </span>
                    {categories.length > 6 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAllCategories((v) => !v);
                          if (showAllCategories) setCatSearch("");
                        }}
                        className="text-[11.5px] font-bold transition-opacity hover:opacity-80"
                        style={{ color: "var(--brand-accent)" }}
                      >
                        {showAllCategories ? "Show fewer" : `All (${categories.length})`}
                      </button>
                    )}
                  </div>

                  {showAllCategories && categories.length > 6 && (
                    <div
                      className="flex items-center gap-2 rounded-xl px-3 py-1.5 transition-shadow focus-within:ring-2 focus-within:ring-[var(--brand-focus)]"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        border: "1px solid var(--border-subtle)",
                      }}
                    >
                      <SearchIcon size={14} style={{ color: "var(--text-secondary)" }} />
                      <input
                        type="text"
                        value={catSearch}
                        onChange={(e) => setCatSearch(e.target.value)}
                        aria-label="Search categories"
                        placeholder="Search categories..."
                        className="w-full bg-transparent text-xs outline-none placeholder:text-[var(--text-placeholder)]"
                        style={{ color: "var(--text-primary)" }}
                      />
                      {catSearch && (
                        <button
                          type="button"
                          onClick={() => setCatSearch("")}
                          aria-label="Clear category search"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          <CloseIcon size={12} />
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {visibleCategories.map((cat) => {
                      const active = cat.id === categoryId;
                      return (
                        <motion.button
                          key={cat.id}
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => onChangeCategoryId(cat.id)}
                          aria-pressed={active}
                          className="inline-flex items-center gap-2 rounded-full pl-1.5 pr-3 py-1.5 text-xs font-semibold transition-all max-w-full"
                          style={{
                            backgroundColor: active
                              ? "var(--brand-tint)"
                              : "var(--bg-surface)",
                            border: active
                              ? theme === "dark"
                                ? "1.5px solid #90E0EF"
                                : "1.5px solid #0096C7"
                              : "1px solid var(--border-subtle)",
                            color: active
                              ? theme === "dark"
                                ? "#90E0EF"
                                : "#023E8A"
                              : "var(--text-primary)",
                          }}
                        >
                          <CategoryAvatar name={cat.name} type={txType} size="xs" />
                          <span className="truncate">{cat.name}</span>
                        </motion.button>
                      );
                    })}

                    {showAllCategories && !catSearch && (
                      <button
                        type="button"
                        onClick={() => onChangeCategoryId("")}
                        aria-pressed={categoryId === ""}
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all"
                        style={{
                          backgroundColor:
                            categoryId === "" ? "var(--brand-tint)" : "var(--bg-subtle)",
                          border:
                            categoryId === ""
                              ? "1.5px solid var(--brand-accent)"
                              : "1px solid var(--border-subtle)",
                          color:
                            categoryId === ""
                              ? theme === "dark"
                                ? "#90E0EF"
                                : "#023E8A"
                              : "var(--text-secondary)",
                        }}
                      >
                        Uncategorized
                      </button>
                    )}

                    {!showAllCategories && categories.length > 6 && (
                      <button
                        type="button"
                        onClick={() => setShowAllCategories(true)}
                        className="inline-flex items-center rounded-full px-3 py-1.5 text-xs font-bold transition-colors"
                        style={{
                          backgroundColor: "var(--bg-subtle)",
                          border: "1px dashed var(--border-input-hover)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        +{categories.length - 6} more
                      </button>
                    )}
                  </div>
                </div>

                {/* Quick Date Pills + On-demand Calendar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-xs font-bold tracking-tight"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Date
                    </span>
                    <span
                      className="text-[11.5px] font-semibold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {formatDateID(date)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeDate(todayIso);
                        setShowDatePicker(false);
                      }}
                      className="rounded-full px-3.5 py-1.5 text-xs font-bold transition-all"
                      style={{
                        backgroundColor: isToday ? "var(--brand-tint)" : "var(--bg-surface)",
                        border: isToday
                          ? theme === "dark"
                            ? "1.5px solid #90E0EF"
                            : "1.5px solid #0096C7"
                          : "1px solid var(--border-subtle)",
                        color: isToday
                          ? theme === "dark"
                            ? "#90E0EF"
                            : "#023E8A"
                          : "var(--text-secondary)",
                      }}
                    >
                      Today
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onChangeDate(yesterdayIso);
                        setShowDatePicker(false);
                      }}
                      className="rounded-full px-3.5 py-1.5 text-xs font-bold transition-all"
                      style={{
                        backgroundColor: isYesterday ? "var(--brand-tint)" : "var(--bg-surface)",
                        border: isYesterday
                          ? theme === "dark"
                            ? "1.5px solid #90E0EF"
                            : "1.5px solid #0096C7"
                          : "1px solid var(--border-subtle)",
                        color: isYesterday
                          ? theme === "dark"
                            ? "#90E0EF"
                            : "#023E8A"
                          : "var(--text-secondary)",
                      }}
                    >
                      Yesterday
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowDatePicker((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all"
                      style={{
                        backgroundColor:
                          isCustomDate || showDatePicker
                            ? "var(--brand-tint)"
                            : "var(--bg-surface)",
                        border:
                          isCustomDate || showDatePicker
                            ? theme === "dark"
                              ? "1.5px solid #90E0EF"
                              : "1.5px solid #0096C7"
                            : "1px solid var(--border-subtle)",
                        color:
                          isCustomDate || showDatePicker
                            ? theme === "dark"
                              ? "#90E0EF"
                              : "#023E8A"
                            : "var(--text-secondary)",
                      }}
                    >
                      <CalendarIcon size={13} />
                      <span>{isCustomDate ? formatDateID(date) : "Pick date"}</span>
                    </button>
                  </div>

                  {showDatePicker && (
                    <div className="pt-1">
                      <FintechDatePicker
                        id="tx-date-custom"
                        ariaLabel="Select transaction date"
                        value={date}
                        onChange={(nextIso) => {
                          onChangeDate(nextIso);
                          setShowDatePicker(false);
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* Unified Note Input + Inline QRIS Toggle Pill */}
                <div
                  className="flex items-center gap-2 rounded-2xl px-3.5 py-2 transition-colors focus-within:ring-2 focus-within:ring-[var(--brand-focus)]"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  <EditIcon
                    size={15}
                    className="shrink-0"
                    style={{ color: "var(--text-secondary)" }}
                  />
                  <label htmlFor="tx-sheet-note" className="sr-only">
                    Short note
                  </label>
                  <input
                    id="tx-sheet-note"
                    type="text"
                    placeholder="Add a note (optional)..."
                    value={note}
                    onChange={(e) => onChangeNote(e.target.value)}
                    className="min-w-0 flex-1 bg-transparent py-1 text-[13.5px] font-medium outline-none placeholder:text-[var(--text-placeholder)]"
                    style={{ color: "var(--text-primary)" }}
                  />
                  {isExpense && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => onChangePaidViaQris(!paidViaQris)}
                      aria-pressed={paidViaQris}
                      aria-label="Mark as paid via QRIS"
                      className="shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold transition-all"
                      style={{
                        backgroundColor: paidViaQris
                          ? "var(--brand-tint)"
                          : "var(--bg-surface)",
                        border: paidViaQris
                          ? theme === "dark"
                            ? "1.5px solid #90E0EF"
                            : "1.5px solid #0096C7"
                          : "1px solid var(--border-subtle)",
                        color: paidViaQris
                          ? theme === "dark"
                            ? "#90E0EF"
                            : "#023E8A"
                          : "var(--text-secondary)",
                      }}
                    >
                      <BankLogoMark bankName="QRIS" size="xxs" />
                      <span>QRIS</span>
                      {paidViaQris && <CheckIcon size={11} strokeWidth={2.6} />}
                    </motion.button>
                  )}
                </div>
              </div>

              {/* Sticky Full-Width Bottom Action Bar (Safe-Area Protected) */}
              <div
                className="shrink-0 px-4 sm:px-5 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-4"
                style={{
                  backgroundColor: "var(--bg-surface-strong)",
                  borderTop: "1px solid var(--border-subtle)",
                }}
              >
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.985 }}
                  disabled={saving || numericAmount <= 0 || !accountId}
                  className="w-full min-h-[50px] rounded-full px-5 text-[14.5px] font-extrabold text-white tracking-tight transition-all disabled:opacity-45 disabled:cursor-not-allowed tabular-nums-idr"
                  style={{
                    background: isExpense
                      ? "linear-gradient(135deg, #C81E1E 0%, #991B1B 100%)"
                      : "linear-gradient(135deg, #023E8A 0%, #015A9B 54%, #0077B6 100%)",
                    boxShadow: isExpense
                      ? "0 8px 20px -6px rgba(220, 38, 38, 0.5)"
                      : "0 8px 20px -6px rgba(0, 150, 199, 0.5), inset 0 1px 0 rgba(144, 224, 239, 0.35)",
                  }}
                >
                  {ctaLabel}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
