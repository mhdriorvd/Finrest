"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  formatDateID,
  formatIDR,
  getActiveCurrencyMeta,
  getTodayISO,
  maskAccountNumber,
} from "@/src/lib/format/currency";
import {
  combineMerchantAndDetail,
  formatShortCategory,
  splitMerchantAndDetail,
} from "@/src/lib/format/category";
import { parseQrisNote } from "@/src/lib/format/qris";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { CategoryRecord, TransactionRecord, TransactionType } from "@/src/modules/transactions/repository";
import { UploadFlow } from "@/src/components/upload/UploadFlow";
import type { SavedSummary, UploadState } from "@/src/components/upload/uploadState";
import { CategoryManager } from "@/src/components/categories/CategoryManager";
import { useSmoothScroll } from "@/src/components/motion/SmoothScrollProvider";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { resolveAtmCardTheme } from "@/src/components/ui/AtmBankCard";
import { BankLogoMark } from "@/src/components/ui/BankLogos";
import { CategoryAvatar, CategoryEmojiIcon } from "@/src/components/ui/CategoryAvatar";
import { FintechDatePicker } from "@/src/components/ui/FormControls";
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  EditIcon,
  PlusIcon,
  TrashIcon,
  UploadIcon,
  WalletIcon,
} from "@/src/components/ui/Icons";

const DETAIL_TYPE_LABELS: Record<TransactionType, string> = {
  income: "Income",
  expense: "Expense",
  transfer: "Transfer",
  debt_payment: "Debt Payment",
  saving_contribution: "Savings",
};

function getYesterdayISO(): string {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatReadOnlyDate(dateIso: string): string {
  const formatted = formatDateID(dateIso);
  if (dateIso === getTodayISO()) {
    return `Today · ${formatted.replace(/,\s*\d{4}$/, "")}`;
  }
  if (dateIso === getYesterdayISO()) {
    return `Yesterday · ${formatted.replace(/,\s*\d{4}$/, "")}`;
  }
  return formatted;
}

function formatGroupedDigits(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (!digits) return "";
  const normalized = digits.replace(/^0+(?=\d)/, "");
  return normalized.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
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
  accounts: AccountRecord[];
  allCategories: CategoryRecord[];
  onCategoriesChange: (updater: (prev: CategoryRecord[]) => CategoryRecord[]) => void;
  saving: boolean;
  deleting?: boolean;
  formError: string | null;
  onClose: () => void;
  onSave: (options: { addMore: boolean }) => Promise<boolean>;
  onDelete?: (txId: string) => Promise<boolean>;
  onResetEdit?: () => void;
  /** Called after the Upload tab saved its transactions. */
  onUploaded: (saved: SavedSummary) => void;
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
  accounts,
  allCategories,
  onCategoriesChange,
  saving,
  deleting = false,
  formError,
  onClose,
  onSave,
  onDelete,
  onResetEdit,
  onUploaded,
}: TransactionSheetProps) {
  const { theme, privacyMode, currency } = useAppPreferences();
  const currencySymbol = useMemo(() => getActiveCurrencyMeta().symbol, [currency]);
  const { lockScroll, unlockScroll } = useSmoothScroll();
  const amountInputRef = useRef<HTMLInputElement | null>(null);
  const step2OpenedAtRef = useRef(0);

  const [view, setView] = useState<"step1" | "category" | "step2">("step1");
  const [mode, setMode] = useState<"manual" | "upload">("manual");
  const [uploadStep, setUploadStep] = useState<UploadState["step"]>("pick");
  const [isEditUnlocked, setIsEditUnlocked] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [merchant, setMerchant] = useState("");
  const [detail, setDetail] = useState("");
  const [addedBanner, setAddedBanner] = useState<string | null>(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const editingTxRef = useRef(editingTx);
  editingTxRef.current = editingTx;

  // Reset step, edit lock, delete confirm & sync merchant/detail ONLY when opening/closing or switching tx
  useEffect(() => {
    setMode("manual");
    setUploadStep("pick");
    if (!open) {
      setView("step1");
      setIsEditUnlocked(false);
      setConfirmingDelete(false);
      setAddedBanner(null);
      return;
    }
    const parsed = splitMerchantAndDetail(note);
    setMerchant(parsed.merchant);
    setDetail(parsed.detail);
    setView("step1");
    setIsEditUnlocked(false);
    setConfirmingDelete(false);
    setAddedBanner(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingTx?.id]);

  // Manage scroll lock, initial focus, and Escape shortcut without resetting view on re-renders
  useEffect(() => {
    if (!open) return;

    lockScroll();
    const focusTimer = window.setTimeout(() => {
      if (!editingTxRef.current && window.innerWidth >= 640) {
        amountInputRef.current?.focus();
      }
    }, 180);

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setView((curr) => {
          if (curr === "category" || curr === "step2") return "step1";
          onCloseRef.current();
          return curr;
        });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKey);
      unlockScroll();
    };
  }, [open, lockScroll, unlockScroll]);

  function handleMerchantChange(val: string) {
    setMerchant(val);
    onChangeNote(combineMerchantAndDetail(val, detail));
  }

  function handleDetailChange(val: string) {
    setDetail(val);
    onChangeNote(combineMerchantAndDetail(merchant, val));
  }

  const numericAmount = useMemo(() => Number(amount.replace(/[^0-9]/g, "")) || 0, [amount]);
  const displayAmount = useMemo(() => formatGroupedDigits(amount), [amount]);

  const categoriesForType = useMemo(
    () => allCategories.filter((c) => c.type === txType),
    [allCategories, txType]
  );

  const selectedCategory = useMemo(
    () => categoriesForType.find((c) => c.id === categoryId) ?? null,
    [categoriesForType, categoryId]
  );

  const selectedParent = useMemo(() => {
    if (!selectedCategory?.parentId) return null;
    return categoriesForType.find((c) => c.id === selectedCategory.parentId) ?? null;
  }, [categoriesForType, selectedCategory]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === accountId) ?? null,
    [accounts, accountId]
  );

  const isUpload = mode === "upload" && !editingTx;
  const isExpense = txType === "expense";
  // One height for a new entry, so switching tabs never moves the sheet.
  // Only the review list may grow, because it can hold many rows.
  const heightClass = editingTx
    ? ""
    : isUpload && uploadStep === "review"
      ? "min-h-[min(calc(560px+env(safe-area-inset-bottom,0px)),92dvh)]"
      : "h-[calc(560px+env(safe-area-inset-bottom,0px))]";
  const isLockedView = Boolean(editingTx && !isEditUnlocked);
  const isNeutralTx = Boolean(
    editingTx && (editingTx.type === "transfer" || editingTx.type === "saving_contribution")
  );
  const detailTypeLabel = editingTx ? DETAIL_TYPE_LABELS[editingTx.type] : isExpense ? "Expense" : "Income";

  function handleAmountInput(raw: string) {
    const digits = raw
      .replace(/[^0-9]/g, "")
      .replace(/^0+(?=\d)/, "")
      .slice(0, 12);
    onChangeAmount(digits);
    if (addedBanner) setAddedBanner(null);
  }

  function handleUnlockEdit() {
    setConfirmingDelete(false);
    setIsEditUnlocked(true);
    window.setTimeout(() => {
      if (window.innerWidth >= 640) {
        amountInputRef.current?.focus();
      }
    }, 100);
  }

  function handleCancelEdit() {
    onResetEdit?.();
    if (editingTx) {
      const parsed = splitMerchantAndDetail(parseQrisNote(editingTx.note).cleanNote);
      setMerchant(parsed.merchant);
      setDetail(parsed.detail);
    }
    setConfirmingDelete(false);
    setView("step1");
    setIsEditUnlocked(false);
  }

  async function handleConfirmDelete() {
    if (!editingTx || !onDelete || deleting) return;
    const ok = await onDelete(editingTx.id);
    if (ok) {
      setConfirmingDelete(false);
    }
  }

  function goToCardStep() {
    if (numericAmount <= 0) {
      amountInputRef.current?.focus();
      return;
    }
    step2OpenedAtRef.current = Date.now();
    setView("step2");
  }

  async function triggerSave(addMore: boolean) {
    if (view === "step2" && Date.now() - step2OpenedAtRef.current < 180) return;
    if (saving || numericAmount <= 0 || !accountId) return;
    const savedAmt = numericAmount;
    const ok = await onSave({ addMore });
    if (ok && addMore) {
      setMerchant("");
      setDetail("");
      setAddedBanner(`Saved ${formatIDR(savedAmt)} · ready for next entry`);
      setView("step1");
      window.setTimeout(() => {
        if (window.innerWidth >= 640) {
          amountInputRef.current?.focus();
        }
      }, 120);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (editingTx) {
      if (!isEditUnlocked) return;
      void triggerSave(false);
      return;
    }
    if (view === "step1") {
      goToCardStep();
      return;
    }
    if (view === "step2") {
      void triggerSave(false);
    }
  }

  const amountFontClass =
    displayAmount.length > 10
      ? "text-[1.8rem] sm:text-[2.15rem]"
      : displayAmount.length > 7
        ? "text-[2.25rem] sm:text-[2.6rem]"
        : "text-[2.75rem] sm:text-[3.1rem]";

  const amountAccentColor = isExpense
    ? "var(--money-expense)"
    : "var(--money-income)";

  const summaryCategoryLabel = selectedCategory
    ? formatShortCategory(selectedCategory.name)
    : "Uncategorized";

  const selectedParentLabel = selectedParent
    ? formatShortCategory(selectedParent.name)
    : null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="finrest-tx-sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.18 } }}
          exit={{ opacity: 0, transition: { duration: 0.13 } }}
          data-lenis-prevent
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tx-sheet-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.985 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
            }}
            exit={{
              opacity: 0,
              y: 20,
              scale: 0.985,
              transition: { duration: 0.14, ease: [0.4, 0, 1, 1] },
            }}
            className={`flex w-full max-w-[460px] max-h-[92dvh] sm:max-h-[88vh] flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px] ${heightClass}`}
            style={{
              backgroundColor: "var(--bg-surface-strong)",
              border: "1px solid var(--border-subtle)",
              boxShadow: "0 24px 60px -16px rgba(2, 24, 54, 0.38)",
            }}
          >
            {/* Mobile Drag Handle */}
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
              <span
                className="h-1 w-10 rounded-full"
                style={{ backgroundColor: "var(--border-control)" }}
              />
            </div>

            {/* Sheet Header Bar (hidden when CategoryManager renders its own header) */}
            {view !== "category" && (!isUpload || uploadStep === "pick") && (
              <div className="flex items-center justify-between gap-2.5 px-4 sm:px-5 pt-3 sm:pt-5 pb-2">
                <h2 id="tx-sheet-title" className="sr-only">
                  {editingTx
                    ? isLockedView
                      ? `${detailTypeLabel} Detail`
                      : `Edit ${detailTypeLabel}`
                    : view === "step1"
                      ? "Record Transaction"
                      : "Choose Debit Card"}
                </h2>

                {view === "step2" ? (
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => setView("step1")}
                      aria-label="Back to transaction details"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        color: "var(--text-primary)",
                      }}
                    >
                      <ChevronLeftIcon size={17} />
                    </button>
                    <div className="min-w-0">
                      <p
                        className="text-base font-bold leading-[1.2] tracking-tight truncate"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {editingTx ? "Change Debit Card" : "Choose Debit Card"}
                      </p>
                      <p
                        className="text-sm font-normal leading-[1.5] truncate"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {isExpense ? "Deduct from card" : "Credit to card"}
                      </p>
                    </div>
                  </div>
                ) : !editingTx ? (
                  <div
                    role="tablist"
                    aria-label="Transaction type"
                    className="flex-1 min-w-0 grid grid-cols-3 rounded-full p-1"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                    }}
                  >
                    {(
                      [
                        { value: "expense" as const, label: "Expense", Icon: ArrowUpRightIcon },
                        { value: "income" as const, label: "Income", Icon: ArrowDownLeftIcon },
                        { value: "upload" as const, label: "Upload", Icon: UploadIcon },
                      ] as const
                    ).map(({ value, label, Icon }) => {
                      const active = value === "upload" ? isUpload : !isUpload && txType === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            if (value === "upload") {
                              setMode("upload");
                              return;
                            }
                            setMode("manual");
                            if (value !== txType) onChangeTxType(value);
                          }}
                          className="relative inline-flex min-h-[38px] min-w-0 items-center justify-center gap-1.5 rounded-full px-1 sm:px-4 py-1.5 text-sm font-bold leading-[1.5] transition-colors"
                          style={{
                            color: active ? "#FFFFFF" : "var(--text-secondary)",
                          }}
                        >
                          {active && (
                            <motion.span
                              layoutId="tx-sheet-type-pill"
                              transition={{ type: "spring", stiffness: 460, damping: 34 }}
                              className="absolute inset-0 rounded-full"
                              style={{
                                backgroundColor:
                                  value === "expense"
                                    ? "var(--expense-solid)"
                                    : value === "income"
                                      ? "var(--income-solid)"
                                      : "#0077B6",
                              }}
                            />
                          )}
                          <span className="relative z-10 inline-flex items-center gap-1.5">
                            <Icon size={14} className="max-[359px]:hidden" />
                            <span>{label}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: isExpense
                          ? "var(--money-expense-bg)"
                          : "var(--money-income-bg)",
                        color: isExpense
                          ? "var(--money-expense)"
                          : "var(--money-income)",
                      }}
                    >
                      {isExpense ? <ArrowUpRightIcon size={15} /> : <ArrowDownLeftIcon size={15} />}
                    </span>
                    <span
                      className="text-base font-bold leading-[1.2] tracking-tight"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {isLockedView ? `${detailTypeLabel} Detail` : `Edit ${detailTypeLabel}`}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close transaction sheet"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  <CloseIcon size={16} />
                </button>
              </div>
            )}

            {/* Main Sheet Content */}
            {isUpload ? (
              <UploadFlow
                accounts={accounts}
                categories={allCategories}
                defaultAccountId={accountId || (accounts[0]?.id ?? "")}
                onStepChange={setUploadStep}
                onSaved={onUploaded}
                onManual={() => {
                  setMode("manual");
                  setUploadStep("pick");
                }}
                onClose={onClose}
              />
            ) : view === "category" ? (
              <div className="flex flex-1 min-h-0 flex-col px-4 sm:px-5 pt-3 pb-5 overflow-y-auto thin-scroll">
                <h2 id="tx-sheet-title" className="sr-only">
                  Select Category
                </h2>
                <CategoryManager
                  categories={allCategories}
                  type={txType}
                  initialMode="picker"
                  compactHeader
                  selectedCategoryId={categoryId}
                  onSelectCategory={(cat) => {
                    onChangeCategoryId(cat.id);
                    setView("step1");
                  }}
                  onCategoriesChange={onCategoriesChange}
                  onBack={() => setView("step1")}
                />
              </div>
            ) : (
              <form onSubmit={handleFormSubmit} className="flex flex-1 min-h-0 flex-col">
                <div className="flex-1 overflow-y-auto thin-scroll px-4 sm:px-5 pb-4 pt-1">
                  {formError && (
                    <div
                      role="alert"
                      className="mb-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold leading-[1.5]"
                      style={{
                        backgroundColor: "var(--status-danger-bg)",
                        color: "var(--status-danger)",
                      }}
                    >
                      {formError}
                    </div>
                  )}

                  {addedBanner && view === "step1" && (
                    <div
                      role="status"
                      className="mb-3 flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-sm font-bold leading-[1.5]"
                      style={{
                        backgroundColor: "var(--status-success-bg)",
                        color: "var(--status-success)",
                      }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <CheckIcon size={15} />
                        <span>{addedBanner}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setAddedBanner(null)}
                        aria-label="Dismiss notice"
                      >
                        <CloseIcon size={12} />
                      </button>
                    </div>
                  )}

                  <AnimatePresence mode="wait" initial={false}>
                    {view === "step1" && isLockedView ? (
                      <motion.div
                        key="tx-step-locked-detail"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                        className="space-y-4 pt-1"
                      >
                        {/* Read-Only Date Pill */}
                        <div
                          className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-[14px] px-4 py-2 text-sm font-bold leading-[1.5]"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            color: "var(--text-primary)",
                          }}
                        >
                          <CalendarIcon
                            size={15}
                            style={{ color: "var(--brand-accent)" }}
                            className="shrink-0"
                          />
                          <span className="truncate tabular-nums-idr">
                            {formatReadOnlyDate(date)}
                          </span>
                        </div>

                        {/* Read-Only Hero Amount Display */}
                        <div className="py-5 sm:py-6 text-center">
                          <div className="flex min-h-[56px] sm:min-h-[64px] items-center justify-center px-4">
                            <div className="inline-flex max-w-full items-baseline justify-center gap-1.5">
                              <span
                                className="text-xl font-bold leading-[1.2] tracking-tight select-none shrink-0"
                                style={{
                                  color: isNeutralTx
                                    ? "var(--text-secondary)"
                                    : amountAccentColor,
                                }}
                              >
                                {currencySymbol}
                              </span>
                              <span
                                className={`font-bold leading-[1.2] tracking-[-0.035em] tabular-nums-idr truncate ${amountFontClass}`}
                                style={{
                                  color: isNeutralTx
                                    ? "var(--text-primary)"
                                    : amountAccentColor,
                                }}
                              >
                                {displayAmount || "0"}
                              </span>
                            </div>
                          </div>

                          {editingTx && editingTx.adminFee > 0 && (
                            <div className="mt-2 flex items-center justify-center">
                              <span
                                className="text-sm font-normal leading-[1.5] tabular-nums-idr"
                                style={{ color: "var(--text-secondary)" }}
                              >
                                Admin fee {formatIDR(editingTx.adminFee, privacyMode)}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Read-Only Transaction Details List */}
                        <div className="space-y-2.5">
                          {/* Category */}
                          <div
                            className="w-full min-h-[54px] flex items-center gap-3 rounded-[16px] px-4 py-2.5"
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              border: "1px solid var(--border-subtle)",
                            }}
                          >
                            <CategoryEmojiIcon
                              name={selectedCategory?.name || summaryCategoryLabel}
                              type={txType}
                              icon={selectedCategory?.icon ?? editingTx?.categoryIcon}
                            />
                            <div className="min-w-0 flex-1">
                              <span
                                className="block text-base font-normal leading-[1.5] truncate"
                                style={{ color: "var(--text-primary)" }}
                              >
                                {summaryCategoryLabel}
                              </span>
                              {selectedParentLabel && (
                                <span
                                  className="block text-sm font-normal leading-[1.2] truncate"
                                  style={{ color: "var(--text-secondary)" }}
                                >
                                  {selectedParentLabel}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Debit Card / Account */}
                          <div
                            className="w-full min-h-[54px] flex items-center gap-3 rounded-[16px] px-4 py-2.5"
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              border: "1px solid var(--border-subtle)",
                            }}
                          >
                            {selectedAccount ? (
                              <BankLogoMark bankName={selectedAccount.bankName} size="xs" />
                            ) : (
                              <span
                                className="shrink-0 inline-flex h-6 w-9 items-center justify-center rounded-[7px]"
                                style={{
                                  backgroundColor: "var(--bg-subtle)",
                                  color: "var(--text-secondary)",
                                }}
                              >
                                <WalletIcon size={15} />
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <span
                                className="block text-base font-normal leading-[1.5] truncate"
                                style={{ color: "var(--text-primary)" }}
                              >
                                {selectedAccount?.name ?? editingTx?.accountName ?? "Account"}
                                {editingTx?.destinationAccountName
                                  ? ` → ${editingTx.destinationAccountName}`
                                  : ""}
                              </span>
                              {selectedAccount && (
                                <span
                                  className="block text-sm font-normal leading-[1.2] truncate font-mono-account"
                                  style={{ color: "var(--text-secondary)" }}
                                >
                                  {selectedAccount.bankName} ·{" "}
                                  {formatCardLast4(selectedAccount.accountNumber, privacyMode)}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Where / Source */}
                          {merchant.trim() && (
                            <div
                              className="flex min-h-[54px] items-center gap-3 rounded-[16px] px-4 py-2.5"
                              style={{
                                backgroundColor: "var(--bg-surface)",
                                border: "1px solid var(--border-subtle)",
                              }}
                            >
                              <span
                                className="shrink-0 inline-flex h-7 w-7 items-center justify-center text-xl leading-[1.2] select-none"
                                aria-hidden="true"
                              >
                                {isExpense ? "🏬" : "🏢"}
                              </span>
                              <span
                                className="min-w-0 flex-1 text-base font-normal leading-[1.5] break-words"
                                style={{ color: "var(--text-primary)" }}
                              >
                                {merchant}
                              </span>
                            </div>
                          )}

                          {/* What / Details */}
                          {detail.trim() && (
                            <div
                              className="flex min-h-[54px] items-center gap-3 rounded-[16px] px-4 py-2.5"
                              style={{
                                backgroundColor: "var(--bg-surface)",
                                border: "1px solid var(--border-subtle)",
                              }}
                            >
                              <span
                                className="shrink-0 inline-flex h-7 w-7 items-center justify-center text-xl leading-[1.2] select-none"
                                aria-hidden="true"
                              >
                                📝
                              </span>
                              <span
                                className="min-w-0 flex-1 text-base font-normal leading-[1.5] break-words"
                                style={{ color: "var(--text-primary)" }}
                              >
                                {detail}
                              </span>
                            </div>
                          )}

                          {!merchant.trim() && !detail.trim() && (
                            <div
                              className="flex min-h-[54px] items-center gap-3 rounded-[16px] px-4 py-2.5"
                              style={{
                                backgroundColor: "var(--bg-surface)",
                                border: "1px solid var(--border-subtle)",
                              }}
                            >
                              <span
                                className="shrink-0 inline-flex h-7 w-7 items-center justify-center text-xl leading-[1.2] select-none opacity-65"
                                aria-hidden="true"
                              >
                                📝
                              </span>
                              <span
                                className="min-w-0 flex-1 text-base font-normal leading-[1.5]"
                                style={{ color: "var(--text-secondary)" }}
                              >
                                No notes added
                              </span>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    ) : view === "step1" ? (
                      <motion.div
                        key="tx-step-details"
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -16 }}
                        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        className="space-y-4 pt-1"
                      >
                        {/* Full-Width 1-Click Date Stepper (Always Visible Above Amount) */}
                        <FintechDatePicker
                          id="tx-date-stepper"
                          variant="stepper"
                          ariaLabel="Select transaction date"
                          value={date}
                          onChange={onChangeDate}
                        />

                        {/* Airy Minimalist Hero Amount Stage */}
                        <div
                          onClick={() => amountInputRef.current?.focus()}
                          className="relative cursor-text py-5 sm:py-6 text-center"
                        >
                          <label htmlFor="tx-hero-amount" className="sr-only">
                            {isExpense ? "Expense amount in IDR" : "Income amount in IDR"}
                          </label>

                          <div className="relative flex min-h-[56px] sm:min-h-[64px] items-center justify-center px-9">
                            <div className="inline-flex max-w-full items-baseline justify-center gap-1.5">
                              <span
                                className="text-xl font-bold leading-[1.2] tracking-tight select-none shrink-0 transition-opacity duration-200"
                                style={{
                                  color: amountAccentColor,
                                  opacity: displayAmount ? 0.95 : 0.45,
                                }}
                              >
                                {currencySymbol}
                              </span>

                              <span className="relative inline-grid max-w-full items-center justify-items-start overflow-hidden">
                                <span
                                  aria-hidden="true"
                                  className={`invisible whitespace-pre pr-1.5 font-bold leading-[1.2] tracking-[-0.035em] tabular-nums-idr ${amountFontClass}`}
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
                                  onChange={(e) => handleAmountInput(e.target.value)}
                                  className={`absolute inset-0 w-full bg-transparent text-left font-bold leading-[1.2] tracking-[-0.035em] outline-none tabular-nums-idr transition-colors duration-200 placeholder:opacity-30 ${amountFontClass}`}
                                  style={{
                                    color: isNeutralTx
                                      ? "var(--text-primary)"
                                      : amountAccentColor,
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
                        </div>

                        {/* Minimalist 3-Row Stacked Flat Pills */}
                        <div className="space-y-2.5">
                          {/* 1. Category Dropdown Pill */}
                          <button
                            type="button"
                            onClick={() => setView("category")}
                            aria-label="Choose category"
                            className="w-full min-h-[62px] flex items-center justify-between gap-3 rounded-[16px] px-4 py-2.5 text-left transition-colors hover:border-[var(--border-input-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-focus)]"
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              border: "1px solid var(--border-subtle)",
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <CategoryEmojiIcon
                                name={selectedCategory?.name || summaryCategoryLabel}
                                type={txType}
                                icon={selectedCategory?.icon}
                              />
                              <div className="min-w-0">
                                <span
                                  className="block text-base font-normal leading-[1.5] truncate"
                                  style={{ color: "var(--text-primary)" }}
                                >
                                  {summaryCategoryLabel}
                                </span>
                                {selectedParentLabel && (
                                  <span
                                    className="block text-sm font-normal leading-[1.2] truncate"
                                    style={{ color: "var(--text-secondary)" }}
                                  >
                                    {selectedParentLabel}
                                  </span>
                                )}
                              </div>
                            </div>
                            <ChevronDownIcon
                              size={18}
                              className="shrink-0"
                              style={{ color: "var(--text-secondary)" }}
                            />
                          </button>

                          {/* 2. Where / Source Pill Input */}
                          <div
                            className="flex min-h-[54px] items-center gap-3 rounded-[16px] px-4 py-2 transition-shadow focus-within:ring-2 focus-within:ring-[var(--brand-focus)]"
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              border: "1px solid var(--border-subtle)",
                            }}
                          >
                            <span
                              className="shrink-0 inline-flex h-7 w-7 items-center justify-center text-xl leading-[1.2] select-none"
                              aria-hidden="true"
                            >
                              {isExpense ? "🏬" : "🏢"}
                            </span>
                            <label htmlFor="tx-sheet-merchant" className="sr-only">
                              {isExpense ? "Where did you buy?" : "Who paid you?"}
                            </label>
                            <input
                              id="tx-sheet-merchant"
                              type="text"
                              value={merchant}
                              onChange={(e) => handleMerchantChange(e.target.value)}
                              placeholder={
                                isExpense
                                  ? "Where did you buy? (e.g: market)"
                                  : "Who paid you? (e.g: company)"
                              }
                              className="min-w-0 flex-1 bg-transparent py-1 text-base font-normal leading-[1.5] outline-none placeholder:text-[var(--text-placeholder)]"
                              style={{ color: "var(--text-primary)" }}
                            />
                          </div>

                          {/* 3. What / Details Pill Input */}
                          <div
                            className="flex min-h-[54px] items-center gap-3 rounded-[16px] px-4 py-2 transition-shadow focus-within:ring-2 focus-within:ring-[var(--brand-focus)]"
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              border: "1px solid var(--border-subtle)",
                            }}
                          >
                            <span
                              className="shrink-0 inline-flex h-7 w-7 items-center justify-center text-xl leading-[1.2] select-none"
                              aria-hidden="true"
                            >
                              📝
                            </span>
                            <label htmlFor="tx-sheet-detail" className="sr-only">
                              {isExpense ? "What did you buy?" : "Details"}
                            </label>
                            <input
                              id="tx-sheet-detail"
                              type="text"
                              value={detail}
                              onChange={(e) => handleDetailChange(e.target.value)}
                              placeholder={
                                isExpense
                                  ? "What did you buy? (e.g: vegetables)"
                                  : "Details (e.g: December salary, bonus)"
                              }
                              className="min-w-0 flex-1 bg-transparent py-1 text-base font-normal leading-[1.5] outline-none placeholder:text-[var(--text-placeholder)]"
                              style={{ color: "var(--text-primary)" }}
                            />
                          </div>

                          {/* 4. Debit Card Switcher Pill (only shown when editing existing entry) */}
                          {editingTx && (
                            <button
                              type="button"
                              onClick={() => goToCardStep()}
                              aria-label="Change debit card"
                              className="w-full min-h-[54px] flex items-center justify-between gap-3 rounded-[16px] px-4 py-2.5 text-left transition-colors hover:border-[var(--border-input-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-focus)]"
                              style={{
                                backgroundColor: "var(--bg-surface)",
                                border: "1px solid var(--border-subtle)",
                              }}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {selectedAccount ? (
                                  <BankLogoMark bankName={selectedAccount.bankName} size="xs" />
                                ) : (
                                  <span
                                    className="shrink-0 inline-flex h-6 w-9 items-center justify-center rounded-[7px]"
                                    style={{
                                      backgroundColor: "var(--bg-subtle)",
                                      color: "var(--text-secondary)",
                                    }}
                                  >
                                    <WalletIcon size={15} />
                                  </span>
                                )}
                                <div className="min-w-0">
                                  <span
                                    className="block text-base font-normal leading-[1.5] truncate"
                                    style={{ color: "var(--text-primary)" }}
                                  >
                                    {selectedAccount?.name ?? editingTx.accountName}
                                  </span>
                                  {selectedAccount && (
                                    <span
                                      className="block text-sm font-normal leading-[1.2] truncate font-mono-account"
                                      style={{ color: "var(--text-secondary)" }}
                                    >
                                      {selectedAccount.bankName} ·{" "}
                                      {formatCardLast4(selectedAccount.accountNumber, privacyMode)}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <ChevronRightIcon
                                size={18}
                                className="shrink-0"
                                style={{ color: "var(--text-secondary)" }}
                              />
                            </button>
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
                              icon={selectedCategory?.icon}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p
                                className="text-base font-bold leading-[1.2] truncate"
                                style={{ color: "var(--text-primary)" }}
                              >
                                {note.trim() || summaryCategoryLabel}
                              </p>
                              <p
                                className="text-sm font-normal leading-[1.5] truncate"
                                style={{ color: "var(--text-secondary)" }}
                              >
                                {summaryCategoryLabel} · {formatDateID(date)}
                              </p>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p
                              className="text-base font-bold leading-[1.2] tabular-nums-idr"
                              style={{
                                color: isExpense ? "var(--money-expense)" : "var(--money-income)",
                              }}
                            >
                              {formatIDR(numericAmount)}
                            </p>
                          </div>
                        </div>

                        {/* Visual Mini Debit Card Selector (Uniform Height Cards) */}
                        {accounts.length === 0 ? (
                          <div
                            className="rounded-[18px] px-4 py-8 text-center text-sm font-normal leading-[1.5]"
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
                                        <span className="shrink-0 drop-shadow-xs">
                                          <BankLogoMark bankName={acc.bankName} size="xs" />
                                        </span>
                                        <div className="min-w-0">
                                          <p className="text-sm font-bold leading-[1.2] truncate text-white">
                                            {acc.name}
                                          </p>
                                          <p className="font-mono-account text-xs font-normal leading-[1.5] text-white/80 tracking-[0.06em] truncate mt-0.5">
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
                                        <p className="text-xs uppercase tracking-[0.06em] font-normal leading-[1.5] text-white/80 truncate">
                                          {active
                                            ? privacyMode
                                              ? "Balance after"
                                              : `After entry · now ${formatIDR(acc.currentBalance)}`
                                            : "Available balance"}
                                        </p>
                                        <div className="flex items-baseline gap-2 mt-0.5">
                                          <span className="text-xl font-bold leading-[1.2] tabular-nums-idr text-white truncate">
                                            {formatIDR(
                                              active ? projectedBalance : acc.currentBalance,
                                              privacyMode
                                            )}
                                          </span>
                                          {active && isLowBalance && (
                                            <span className="shrink-0 rounded-full bg-amber-400/25 border border-amber-200/40 px-2 py-0.5 text-xs font-bold leading-[1.2] text-amber-100">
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

                {/* Sticky Bottom Action Bar (Safe-Area Protected) */}
                <div
                  className="shrink-0 px-4 sm:px-5 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-4"
                  style={{
                    backgroundColor: "var(--bg-surface-strong)",
                    borderTop: "1px solid var(--border-subtle)",
                  }}
                >
                  {isLockedView ? (
                    confirmingDelete ? (
                      <div className="space-y-3">
                        <p
                          className="text-center text-sm font-normal leading-[1.5]"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          Delete this transaction? The linked account balance will adjust automatically.
                        </p>
                        <div className="grid grid-cols-2 gap-2.5">
                          <motion.button
                            key="tx-delete-cancel"
                            type="button"
                            whileTap={{ scale: 0.985 }}
                            disabled={deleting}
                            onClick={() => setConfirmingDelete(false)}
                            className="min-h-[50px] inline-flex items-center justify-center rounded-[14px] px-4 text-base font-bold leading-[1.5] transition-colors disabled:opacity-45"
                            style={{
                              backgroundColor: "var(--bg-subtle)",
                              color: "var(--text-primary)",
                              border: "1px solid var(--border-subtle)",
                            }}
                          >
                            Cancel
                          </motion.button>
                          <motion.button
                            key="tx-delete-confirm"
                            type="button"
                            whileTap={{ scale: 0.985 }}
                            disabled={deleting}
                            onClick={() => void handleConfirmDelete()}
                            className="min-h-[50px] inline-flex items-center justify-center gap-1.5 rounded-[14px] px-4 text-base font-bold leading-[1.5] text-white transition-all disabled:opacity-45"
                            style={{
                              background: "linear-gradient(135deg, #E11D48 0%, #BE123C 100%)",
                              boxShadow: "0 8px 20px -6px rgba(225, 29, 72, 0.45)",
                            }}
                          >
                            <TrashIcon size={16} />
                            <span>{deleting ? "Deleting..." : "Confirm Delete"}</span>
                          </motion.button>
                        </div>
                      </div>
                    ) : (
                      <div className={onDelete ? "grid grid-cols-2 gap-2.5" : ""}>
                        {onDelete && (
                          <motion.button
                            key="tx-locked-delete"
                            type="button"
                            whileTap={{ scale: 0.985 }}
                            onClick={() => setConfirmingDelete(true)}
                            className="min-h-[50px] inline-flex items-center justify-center gap-1.5 rounded-[14px] px-4 text-base font-bold leading-[1.5] transition-colors"
                            style={{
                              backgroundColor: "var(--money-expense-bg)",
                              color: "var(--money-expense)",
                              border: "1px solid var(--border-subtle)",
                            }}
                          >
                            <TrashIcon size={16} />
                            <span>Delete</span>
                          </motion.button>
                        )}
                        <motion.button
                          key="tx-locked-edit"
                          type="button"
                          whileTap={{ scale: 0.985 }}
                          onClick={handleUnlockEdit}
                          className={`min-h-[50px] inline-flex items-center justify-center gap-1.5 rounded-[14px] px-4 text-base font-bold leading-[1.5] text-white transition-all ${
                            onDelete ? "" : "w-full"
                          }`}
                          style={{
                            background: "linear-gradient(135deg, #023E8A 0%, #015A9B 54%, #0077B6 100%)",
                            boxShadow:
                              "0 8px 20px -6px rgba(0, 150, 199, 0.5), inset 0 1px 0 rgba(144, 224, 239, 0.35)",
                          }}
                        >
                          <EditIcon size={16} />
                          <span>Edit</span>
                        </motion.button>
                      </div>
                    )
                  ) : editingTx ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      <motion.button
                        key="tx-edit-secondary"
                        type="button"
                        whileTap={{ scale: 0.985 }}
                        disabled={saving}
                        onClick={() => {
                          if (view === "step2") {
                            setView("step1");
                          } else {
                            handleCancelEdit();
                          }
                        }}
                        className="min-h-[50px] inline-flex items-center justify-center gap-1.5 rounded-[14px] px-4 text-base font-bold leading-[1.5] transition-colors disabled:opacity-45"
                        style={{
                          backgroundColor: "var(--bg-subtle)",
                          color: "var(--text-primary)",
                          border: "1px solid var(--border-subtle)",
                        }}
                      >
                        {view === "step2" ? "Back" : "Cancel"}
                      </motion.button>
                      <motion.button
                        key="tx-edit-save"
                        type="submit"
                        whileTap={{ scale: 0.985 }}
                        disabled={saving || numericAmount <= 0 || !accountId}
                        className="min-h-[50px] inline-flex items-center justify-center gap-1.5 rounded-[14px] px-4 text-base font-bold leading-[1.5] text-white transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                        style={{
                          background: "linear-gradient(135deg, #023E8A 0%, #015A9B 54%, #0077B6 100%)",
                          boxShadow:
                            "0 8px 20px -6px rgba(0, 150, 199, 0.5), inset 0 1px 0 rgba(144, 224, 239, 0.35)",
                        }}
                      >
                        <CheckIcon size={16} />
                        <span>{saving ? "Saving..." : "Save"}</span>
                      </motion.button>
                    </div>
                  ) : view === "step1" ? (
                    <motion.button
                      key="tx-step-next-btn"
                      type="button"
                      whileTap={{ scale: 0.985 }}
                      disabled={numericAmount <= 0}
                      onClick={(e) => {
                        e.preventDefault();
                        goToCardStep();
                      }}
                      className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-full px-5 text-base font-bold leading-[1.5] text-white tracking-tight transition-all disabled:opacity-45 disabled:cursor-not-allowed"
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
                    <div className="grid grid-cols-2 gap-2.5">
                      <motion.button
                        key="tx-step-add-more"
                        type="button"
                        whileTap={{ scale: 0.985 }}
                        disabled={saving || numericAmount <= 0 || !accountId}
                        onClick={() => void triggerSave(true)}
                        className="min-h-[50px] inline-flex items-center justify-center gap-1.5 rounded-[14px] px-4 text-base font-bold leading-[1.5] transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                        style={{
                          backgroundColor: "var(--brand-tint)",
                          color: "var(--brand-text-on-tint)",
                          border: "1px solid var(--border-subtle)",
                        }}
                      >
                        <PlusIcon size={16} />
                        <span>{saving ? "Saving..." : "Add More"}</span>
                      </motion.button>

                      <motion.button
                        key="tx-step-done"
                        type="submit"
                        whileTap={{ scale: 0.985 }}
                        disabled={saving || numericAmount <= 0 || !accountId}
                        className="min-h-[50px] inline-flex items-center justify-center gap-1.5 rounded-[14px] px-4 text-base font-bold leading-[1.5] text-white transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                        style={{
                          background: isExpense
                            ? "linear-gradient(135deg, #E11D48 0%, #BE123C 100%)"
                            : "linear-gradient(135deg, #059669 0%, #047857 100%)",
                          boxShadow: isExpense
                            ? "0 8px 20px -6px rgba(225, 29, 72, 0.45)"
                            : "0 8px 20px -6px rgba(5, 150, 105, 0.45)",
                        }}
                      >
                        <CheckIcon size={16} />
                        <span>{saving ? "Saving..." : "Done"}</span>
                      </motion.button>
                    </div>
                  )}
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
