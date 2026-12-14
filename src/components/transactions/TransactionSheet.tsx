"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  formatDateID,
  formatIDR,
  formatSignedIDR,
  getTodayISO,
  maskAccountNumber,
} from "@/src/lib/format/currency";
import { formatShortCategory, getIncomeCategoryRank } from "@/src/lib/format/category";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { CategoryRecord, TransactionRecord } from "@/src/modules/transactions/repository";
import { useSmoothScroll } from "@/src/components/motion/SmoothScrollProvider";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { resolveAtmCardTheme } from "@/src/components/ui/AtmBankCard";
import { BankLogoMark, QrisChipBadge } from "@/src/components/ui/BankLogos";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import { FintechDatePicker } from "@/src/components/ui/FormControls";
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  EditIcon,
  PlusIcon,
  SearchIcon,
  WalletIcon,
} from "@/src/components/ui/Icons";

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

function formatCardLast4(accountNumber: string, privacyMode: boolean): string {
  const cleaned = accountNumber.replace(/\s+/g, "").trim();
  if (!cleaned) return "CASH WALLET";
  if (privacyMode) return maskAccountNumber(cleaned, true);
  if (cleaned.length <= 4) return cleaned;
  return `•••• ${cleaned.slice(-4)}`;
}

function MiniEmvChip({ idSuffix }: { idSuffix: string }) {
  const gradId = `mini-chip-${idSuffix}`;
  return (
    <svg width="26" height="19" viewBox="0 0 42 31" fill="none" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="42" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5E1A4" />
          <stop offset="50%" stopColor="#D7B263" />
          <stop offset="100%" stopColor="#F0D78C" />
        </linearGradient>
      </defs>
      <rect x="0.75" y="0.75" width="40.5" height="29.5" rx="6" fill={`url(#${gradId})`} stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
      <path d="M14 1v29M28 1v29M1 11h13M28 11h13M1 20h13M28 20h13M14 15.5h14" stroke="rgba(90,62,14,0.48)" strokeWidth="1.2" />
    </svg>
  );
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
  onCreateCategory?: (name: string, type: "income" | "expense") => Promise<CategoryRecord | null>;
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
  onCreateCategory,
  saving,
  formError,
  onClose,
  onSubmit,
}: TransactionSheetProps) {
  const { theme, privacyMode } = useAppPreferences();
  const { lockScroll, unlockScroll } = useSmoothScroll();
  const amountInputRef = useRef<HTMLInputElement | null>(null);
  const step2OpenedAtRef = useRef(0);

  const [step, setStep] = useState<1 | 2>(1);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [catSearch, setCatSearch] = useState("");
  const [customCatOpen, setCustomCatOpen] = useState(false);
  const [customCatName, setCustomCatName] = useState("");
  const [customCatError, setCustomCatError] = useState<string | null>(null);
  const [creatingCat, setCreatingCat] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [amountFocused, setAmountFocused] = useState(false);
  const customCatInputRef = useRef<HTMLInputElement | null>(null);

  const todayIso = useMemo(() => getTodayISO(), []);
  const yesterdayIso = useMemo(() => getYesterdayISO(), []);

  useEffect(() => {
    if (!open) {
      setStep(1);
      setShowAllCategories(false);
      setCatSearch("");
      setCustomCatOpen(false);
      setCustomCatName("");
      setCustomCatError(null);
      setShowDatePicker(false);
      setAmountFocused(false);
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
  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? null,
    [categories, categoryId]
  );

  const orderedCategories = useMemo(() => {
    if (txType !== "income") return categories;
    return [...categories].sort((a, b) => {
      const rankDiff = getIncomeCategoryRank(a.name) - getIncomeCategoryRank(b.name);
      if (rankDiff !== 0) return rankDiff;
      return a.name.localeCompare(b.name);
    });
  }, [categories, txType]);

  const visibleCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    const list = q
      ? orderedCategories.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            formatShortCategory(c.name).toLowerCase().includes(q)
        )
      : orderedCategories;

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
  }, [orderedCategories, catSearch, showAllCategories, categoryId]);

  const isToday = date === todayIso;
  const isYesterday = date === yesterdayIso;
  const isCustomDate = !isToday && !isYesterday;
  const isExpense = txType === "expense";

  function handleAmountInput(raw: string) {
    const digits = raw
      .replace(/[^0-9]/g, "")
      .replace(/^0+(?=\d)/, "")
      .slice(0, 12);
    onChangeAmount(digits);
  }

  useEffect(() => {
    setCustomCatOpen(false);
    setCustomCatName("");
    setCustomCatError(null);
  }, [txType]);

  async function commitCustomCategory(): Promise<boolean> {
    const trimmed = customCatName.trim();
    if (trimmed.length < 2) {
      setCustomCatError("Enter at least 2 characters.");
      customCatInputRef.current?.focus();
      return false;
    }
    const existing = categories.find(
      (c) =>
        c.name.trim().toLowerCase() === trimmed.toLowerCase() ||
        formatShortCategory(c.name).toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      onChangeCategoryId(existing.id);
      setCustomCatOpen(false);
      setCustomCatName("");
      setCustomCatError(null);
      setShowAllCategories(false);
      setCatSearch("");
      return true;
    }
    if (!onCreateCategory) return false;
    setCreatingCat(true);
    setCustomCatError(null);
    try {
      const created = await onCreateCategory(trimmed, txType);
      if (created) {
        onChangeCategoryId(created.id);
        setCustomCatOpen(false);
        setCustomCatName("");
        setShowAllCategories(false);
        setCatSearch("");
        return true;
      }
      setCustomCatError("Could not add category.");
      return false;
    } catch (err) {
      setCustomCatError(err instanceof Error ? err.message : "Could not add category.");
      return false;
    } finally {
      setCreatingCat(false);
    }
  }

  async function goToCardStep() {
    if (numericAmount <= 0) {
      amountInputRef.current?.focus();
      return;
    }
    if (customCatOpen && customCatName.trim().length > 0) {
      const ok = await commitCustomCategory();
      if (!ok) return;
    }
    step2OpenedAtRef.current = Date.now();
    setStep(2);
  }

  function handleFormSubmit(e: FormEvent) {
    if (step === 1) {
      e.preventDefault();
      void goToCardStep();
      return;
    }
    if (Date.now() - step2OpenedAtRef.current < 180) {
      e.preventDefault();
      return;
    }
    onSubmit(e);
  }

  const amountFontClass =
    displayAmount.length > 10
      ? "text-[1.8rem] sm:text-[2.15rem]"
      : displayAmount.length > 7
        ? "text-[2.25rem] sm:text-[2.6rem]"
        : "text-[2.75rem] sm:text-[3.1rem]";

  const amountAccentColor = isExpense
    ? "var(--chart-expense)"
    : "var(--chart-income)";

  const summaryCategoryLabel = selectedCategory
    ? formatShortCategory(selectedCategory.name)
    : "Uncategorized";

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

            {/* Compact Header: Step 1 Type Switcher OR Step 2 Back + Card Picker Title */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-2 sm:pt-4 pb-2 shrink-0">
              <h2 id="tx-sheet-title" className="sr-only">
                {step === 2
                  ? "Choose debit card"
                  : editingTx
                    ? "Edit transaction"
                    : "Add transaction"}
              </h2>

              {step === 2 ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    aria-label="Back to transaction details"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors hover:opacity-85"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      border: "1px solid var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <ChevronLeftIcon size={17} />
                  </button>
                  <div className="min-w-0">
                    <p
                      className="text-[15px] font-bold tracking-tight truncate"
                      style={{ color: "var(--text-primary)" }}
                    >
                      Choose debit card
                    </p>
                    <p
                      className="text-[11.5px] font-medium truncate"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {isExpense ? "Select source card for this expense" : "Select card to receive this income"}
                    </p>
                  </div>
                </div>
              ) : !editingTx ? (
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
                                  ? "linear-gradient(135deg, #E11D48 0%, #BE123C 100%)"
                                  : "linear-gradient(135deg, #023E8A 0%, #015A9B 55%, #0077B6 100%)",
                              boxShadow:
                                opt.value === "expense"
                                  ? "0 4px 12px -2px rgba(225, 29, 72, 0.4)"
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

            {/* Form Container with Animated 2-Step Body + Sticky Bottom CTA */}
            <form onSubmit={handleFormSubmit} className="flex flex-1 min-h-0 flex-col">
              <div className="flex-1 overflow-y-auto thin-scroll px-4 sm:px-5 pb-4 pt-1">
                {formError && (
                  <div
                    role="alert"
                    className="mb-3 rounded-2xl px-3.5 py-2.5 text-xs font-semibold"
                    style={{
                      backgroundColor: "var(--status-danger-bg)",
                      color: "var(--status-danger)",
                    }}
                  >
                    {formError}
                  </div>
                )}

                <AnimatePresence mode="wait" initial={false}>
                  {step === 1 ? (
                    <motion.div
                      key="tx-step-details"
                      initial={{ opacity: 0, x: -16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -16 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-4"
                    >
                      {/* Modern Minimal Hero Amount Stage */}
                      <div
                        onClick={() => amountInputRef.current?.focus()}
                        className="relative cursor-text pt-3 pb-5 text-center"
                        style={{ borderBottom: "1px solid var(--border-subtle)" }}
                      >
                        <label
                          htmlFor="tx-hero-amount"
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.02em]"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full transition-colors duration-200"
                            style={{ backgroundColor: amountAccentColor }}
                            aria-hidden="true"
                          />
                          <span>{isExpense ? "Expense · IDR" : "Income · IDR"}</span>
                        </label>

                        <div className="relative mt-3.5 flex min-h-[56px] sm:min-h-[64px] items-center justify-center px-9">
                          <div className="inline-flex max-w-full items-baseline justify-center gap-1.5">
                            <span
                              className="text-xl sm:text-2xl font-bold tracking-tight select-none shrink-0 transition-all duration-200"
                              style={{
                                color: amountAccentColor,
                                opacity: displayAmount ? 0.95 : 0.5,
                              }}
                            >
                              Rp
                            </span>

                            <span className="relative inline-grid max-w-full items-center justify-items-start overflow-hidden">
                              <span
                                aria-hidden="true"
                                className={`invisible whitespace-pre pr-1.5 font-extrabold leading-[1.05] tracking-[-0.035em] tabular-nums-idr ${amountFontClass}`}
                              >
                                {displayAmount || "0"}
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
                                onFocus={() => setAmountFocused(true)}
                                onBlur={() => setAmountFocused(false)}
                                onChange={(e) => handleAmountInput(e.target.value)}
                                className={`absolute inset-0 w-full bg-transparent text-left font-extrabold leading-[1.05] tracking-[-0.035em] outline-none tabular-nums-idr placeholder:opacity-25 ${amountFontClass}`}
                                style={{
                                  color: "var(--text-primary)",
                                  caretColor: amountAccentColor,
                                }}
                              />
                            </span>
                          </div>

                          {displayAmount && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onChangeAmount("");
                                amountInputRef.current?.focus();
                              }}
                              aria-label="Clear amount"
                              className="absolute right-0 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full transition-opacity hover:opacity-80"
                              style={{
                                backgroundColor: "var(--bg-subtle)",
                                color: "var(--text-secondary)",
                              }}
                            >
                              <CloseIcon size={12} />
                            </button>
                          )}
                        </div>

                        {/* Subtle animated focus underline */}
                        <div
                          aria-hidden="true"
                          className="mx-auto mt-3 h-[2px] w-full max-w-[180px] overflow-hidden rounded-full"
                          style={{ backgroundColor: "var(--border-subtle)" }}
                        >
                          <div
                            className="h-full w-full origin-center rounded-full transition-all duration-200 ease-out"
                            style={{
                              backgroundColor: amountAccentColor,
                              transform: amountFocused || displayAmount ? "scaleX(1)" : "scaleX(0.28)",
                              opacity: amountFocused ? 1 : displayAmount ? 0.55 : 0.3,
                            }}
                          />
                        </div>
                      </div>

                      {/* 1-Tap Category Visual Chips (6-item 2-Col Grid) */}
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
                              {showAllCategories ? "Show less" : `Show all (${categories.length})`}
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

                        <div className="grid grid-cols-2 gap-2">
                          {visibleCategories.map((cat) => {
                            const active = cat.id === categoryId;
                            const shortLabel = formatShortCategory(cat.name);
                            return (
                              <motion.button
                                key={cat.id}
                                type="button"
                                whileTap={{ scale: 0.97 }}
                                onClick={() => {
                                  onChangeCategoryId(cat.id);
                                  setCustomCatOpen(false);
                                  setCustomCatError(null);
                                  if (showAllCategories) {
                                    setShowAllCategories(false);
                                    setCatSearch("");
                                  }
                                }}
                                aria-pressed={active}
                                title={cat.name}
                                className="w-full min-w-0 flex items-center gap-2 rounded-[14px] px-2.5 py-2 text-xs font-semibold transition-all"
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
                                <span className="min-w-0 flex-1 truncate whitespace-nowrap text-left">
                                  {shortLabel}
                                </span>
                              </motion.button>
                            );
                          })}

                          {showAllCategories && !catSearch && (
                            <button
                              type="button"
                              onClick={() => {
                                onChangeCategoryId("");
                                setCustomCatOpen(false);
                                setShowAllCategories(false);
                                setCatSearch("");
                              }}
                              aria-pressed={categoryId === ""}
                              className="w-full min-w-0 flex items-center justify-center rounded-[14px] px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-all"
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

                          {onCreateCategory && (
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.97 }}
                              onClick={() => {
                                setCustomCatOpen((prev) => {
                                  const next = !prev;
                                  if (next) {
                                    setShowAllCategories(false);
                                    setCatSearch("");
                                    setCustomCatError(null);
                                    window.setTimeout(() => customCatInputRef.current?.focus(), 60);
                                  }
                                  return next;
                                });
                              }}
                              aria-expanded={customCatOpen}
                              className={`${
                                (visibleCategories.length + (showAllCategories && !catSearch ? 1 : 0)) % 2 === 0
                                  ? "col-span-2"
                                  : ""
                              } w-full min-w-0 flex items-center gap-2 rounded-[14px] px-2.5 py-2 text-xs font-semibold transition-all`}
                              style={{
                                backgroundColor: customCatOpen
                                  ? "var(--brand-tint)"
                                  : "var(--bg-subtle)",
                                border: customCatOpen
                                  ? theme === "dark"
                                    ? "1.5px solid #90E0EF"
                                    : "1.5px solid #0096C7"
                                  : "1px dashed var(--border-control)",
                                color: customCatOpen
                                  ? theme === "dark"
                                    ? "#90E0EF"
                                    : "#023E8A"
                                  : "var(--text-secondary)",
                              }}
                            >
                              <span
                                className="h-6 w-6 rounded-[7px] shrink-0 inline-flex items-center justify-center"
                                style={{
                                  backgroundColor: customCatOpen
                                    ? "var(--brand-primary)"
                                    : "var(--bg-surface)",
                                  color: customCatOpen ? "#ffffff" : "var(--brand-accent)",
                                }}
                                aria-hidden="true"
                              >
                                <PlusIcon size={13} strokeWidth={2.4} />
                              </span>
                              <span className="min-w-0 flex-1 truncate whitespace-nowrap text-left">
                                Other (Custom)
                              </span>
                            </motion.button>
                          )}
                        </div>

                        {customCatOpen && onCreateCategory && (
                          <div className="space-y-1.5 pt-0.5">
                            <div
                              className="flex items-center gap-2 rounded-[14px] px-2.5 py-1.5 transition-shadow focus-within:ring-2 focus-within:ring-[var(--brand-focus)]"
                              style={{
                                backgroundColor: "var(--bg-subtle)",
                                border: "1px solid var(--border-control)",
                              }}
                            >
                              <CategoryAvatar
                                name={customCatName.trim() || "Other"}
                                type={txType}
                                size="xs"
                              />
                              <input
                                ref={customCatInputRef}
                                type="text"
                                maxLength={60}
                                value={customCatName}
                                onChange={(e) => {
                                  setCustomCatName(e.target.value);
                                  if (customCatError) setCustomCatError(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    void commitCustomCategory();
                                  }
                                }}
                                aria-label="Custom category name"
                                placeholder={
                                  isExpense
                                    ? "Type category (e.g. Skincare, Pet Care)..."
                                    : "Type category (e.g. Rental, Royalty)..."
                                }
                                className="min-w-0 flex-1 bg-transparent py-1 text-xs font-medium outline-none placeholder:text-[var(--text-placeholder)]"
                                style={{ color: "var(--text-primary)" }}
                              />
                              <button
                                type="button"
                                disabled={creatingCat || customCatName.trim().length < 2}
                                onClick={() => void commitCustomCategory()}
                                className="shrink-0 rounded-[10px] px-3 py-1.5 text-[11.5px] font-bold text-white transition-opacity disabled:opacity-45"
                                style={{ backgroundColor: "var(--brand-primary)" }}
                              >
                                {creatingCat ? "..." : "Add"}
                              </button>
                            </div>
                            {customCatError && (
                              <p
                                className="text-[11px] font-semibold px-1"
                                style={{ color: "var(--status-danger)" }}
                              >
                                {customCatError}
                              </p>
                            )}
                          </div>
                        )}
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
                              backgroundColor: isYesterday
                                ? "var(--brand-tint)"
                                : "var(--bg-surface)",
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
                    </motion.div>
                  ) : (
                    <motion.div
                      key="tx-step-card-picker"
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 16 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-4 pt-1"
                    >
                      {/* Compact Transaction Summary Bar */}
                      <div
                        className="flex items-center justify-between gap-3 rounded-[16px] px-3.5 py-3"
                        style={{
                          backgroundColor: "var(--bg-subtle)",
                          border: "1px solid var(--border-subtle)",
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CategoryAvatar
                            name={selectedCategory?.name || summaryCategoryLabel}
                            type={txType}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p
                              className="text-[13.5px] font-bold truncate"
                              style={{ color: "var(--text-primary)" }}
                            >
                              {note.trim() || summaryCategoryLabel}
                            </p>
                            <p
                              className="text-[11.5px] font-medium truncate"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {summaryCategoryLabel} · {formatDateID(date)}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right space-y-0.5">
                          <p
                            className="text-[14px] font-extrabold tabular-nums-idr"
                            style={{
                              color: isExpense ? "var(--text-primary)" : "var(--status-success)",
                            }}
                          >
                            {formatSignedIDR(isExpense ? -numericAmount : numericAmount)}
                          </p>
                          {isExpense && paidViaQris && (
                            <div className="flex justify-end">
                              <QrisChipBadge />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Visual Mini Debit Card Selector (Uniform Height Cards) */}
                      {accounts.length === 0 ? (
                        <div
                          className="rounded-[18px] px-4 py-8 text-center text-xs font-medium"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          No debit cards or accounts available yet. Add one in Cards &amp; Accounts first.
                        </div>
                      ) : (
                        <div
                          role="radiogroup"
                          aria-label={isExpense ? "Select source debit card" : "Select destination debit card"}
                          className="space-y-2.5"
                        >
                          {accounts.map((acc) => {
                            const active = acc.id === accountId;
                            const cardTheme = resolveAtmCardTheme(acc.bankName, false);
                            const baseBalance =
                              editingTx && acc.id === editingTx.accountId
                                ? editingTx.type === "income"
                                  ? acc.currentBalance - editingTx.amount
                                  : acc.currentBalance + editingTx.amount
                                : acc.currentBalance;
                            const projectedBalance = isExpense
                              ? baseBalance - numericAmount
                              : baseBalance + numericAmount;
                            const isLowBalance = isExpense && projectedBalance < 0;

                            return (
                              <motion.button
                                key={acc.id}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                whileTap={{ scale: 0.985 }}
                                onClick={() => onChangeAccountId(acc.id)}
                                className="relative w-full h-[126px] rounded-[20px] p-4 text-left text-white overflow-hidden transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-focus)] focus-visible:ring-offset-2"
                                style={{
                                  background: cardTheme.gradient,
                                  opacity: active ? 1 : 0.78,
                                  boxShadow: active
                                    ? theme === "dark"
                                      ? "0 0 0 2.5px #90E0EF, 0 14px 28px -12px rgba(0, 150, 199, 0.55)"
                                      : "0 0 0 2.5px #0096C7, 0 14px 28px -12px rgba(2, 62, 138, 0.48)"
                                    : "0 6px 16px -10px rgba(4, 27, 54, 0.32)",
                                }}
                              >
                                {/* Subtle geometric card arcs */}
                                <svg
                                  aria-hidden="true"
                                  viewBox="0 0 380 140"
                                  fill="none"
                                  className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16]"
                                  preserveAspectRatio="xMaxYMin slice"
                                >
                                  <circle cx="330" cy="24" r="98" stroke="white" strokeWidth="1" />
                                  <circle cx="330" cy="24" r="66" stroke="white" strokeWidth="1" />
                                  <circle cx="48" cy="130" r="76" fill={cardTheme.accentDot} fillOpacity="0.3" />
                                </svg>

                                <div className="relative z-10 flex h-full flex-col justify-between">
                                  {/* Top Row: Bank Mark + Card Name + Selection Indicator */}
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span className="rounded-[10px] bg-white/95 p-1 shadow-xs shrink-0">
                                        <BankLogoMark bankName={acc.bankName} size="xs" />
                                      </span>
                                      <div className="min-w-0">
                                        <p className="text-[13.5px] font-bold leading-tight truncate text-white">
                                          {acc.name}
                                        </p>
                                        <p className="font-mono-account text-[11px] text-white/75 tracking-[0.06em] truncate mt-0.5">
                                          {acc.bankName} · {formatCardLast4(acc.accountNumber, privacyMode)}
                                        </p>
                                      </div>
                                    </div>

                                    <span
                                      aria-hidden="true"
                                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-all"
                                      style={{
                                        backgroundColor: active
                                          ? "#FFFFFF"
                                          : "rgba(255, 255, 255, 0.14)",
                                        border: active
                                          ? "1.5px solid #FFFFFF"
                                          : "1.5px solid rgba(255, 255, 255, 0.35)",
                                        color: "#023E8A",
                                      }}
                                    >
                                      {active && <CheckIcon size={13} strokeWidth={3} />}
                                    </span>
                                  </div>

                                  {/* Bottom Row: Balance + Projected Balance + Mini EMV Chip */}
                                  <div className="flex items-end justify-between gap-3">
                                    <div className="min-w-0">
                                      <p className="text-[10px] uppercase tracking-[0.07em] font-semibold text-white/70 truncate">
                                        {active
                                          ? privacyMode
                                            ? "Balance after"
                                            : `After entry · now ${formatIDR(acc.currentBalance)}`
                                          : "Available balance"}
                                      </p>
                                      <div className="flex items-baseline gap-2 mt-0.5">
                                        <span className="text-[18px] font-extrabold leading-none tabular-nums-idr text-white truncate">
                                          {formatIDR(
                                            active ? projectedBalance : acc.currentBalance,
                                            privacyMode
                                          )}
                                        </span>
                                        {active && isLowBalance && (
                                          <span className="shrink-0 rounded-full bg-amber-400/25 border border-amber-200/40 px-2 py-0.5 text-[10px] font-bold text-amber-100">
                                            Low balance
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    <MiniEmvChip idSuffix={acc.id} />
                                  </div>
                                </div>
                              </motion.button>
                            );
                          })}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Sticky Full-Width Bottom Action Bar (Safe-Area Protected) */}
              <div
                className="shrink-0 px-4 sm:px-5 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-4"
                style={{
                  backgroundColor: "var(--bg-surface-strong)",
                  borderTop: "1px solid var(--border-subtle)",
                }}
              >
                {step === 1 ? (
                  <motion.button
                    key="tx-step-next-btn"
                    type="button"
                    whileTap={{ scale: 0.985 }}
                    disabled={numericAmount <= 0 || creatingCat}
                    onClick={(e) => {
                      e.preventDefault();
                      void goToCardStep();
                    }}
                    className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-full px-5 text-[14.5px] font-extrabold text-white tracking-tight transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                    style={{
                      background: "linear-gradient(135deg, #023E8A 0%, #015A9B 54%, #0077B6 100%)",
                      boxShadow:
                        "0 8px 20px -6px rgba(0, 150, 199, 0.5), inset 0 1px 0 rgba(144, 224, 239, 0.35)",
                    }}
                  >
                    <WalletIcon size={17} />
                    <span>Choose Debit Card</span>
                    <ChevronRightIcon size={16} />
                  </motion.button>
                ) : (
                  <motion.button
                    key="tx-step-submit-btn"
                    type="submit"
                    whileTap={{ scale: 0.985 }}
                    disabled={saving || numericAmount <= 0 || !accountId}
                    className="w-full min-h-[50px] rounded-full px-5 text-[14.5px] font-extrabold text-white tracking-tight transition-all disabled:opacity-45 disabled:cursor-not-allowed tabular-nums-idr"
                    style={{
                      background: isExpense
                        ? "linear-gradient(135deg, #E11D48 0%, #BE123C 100%)"
                        : "linear-gradient(135deg, #023E8A 0%, #015A9B 54%, #0077B6 100%)",
                      boxShadow: isExpense
                        ? "0 8px 20px -6px rgba(225, 29, 72, 0.48)"
                        : "0 8px 20px -6px rgba(0, 150, 199, 0.5), inset 0 1px 0 rgba(144, 224, 239, 0.35)",
                    }}
                  >
                    {ctaLabel}
                  </motion.button>
                )}
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
