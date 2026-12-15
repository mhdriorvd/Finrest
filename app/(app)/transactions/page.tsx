"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  formatDateID,
  formatIDR,
  getCurrentMonthISO,
  getTodayISO,
} from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type {
  CategoryRecord,
  TransactionListResult,
  TransactionRecord,
  TransactionType,
} from "@/src/modules/transactions/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { AnimatedIDR, GsapBlurStagger } from "@/src/components/motion/GsapPrimitives";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import { TransactionSheet } from "@/src/components/transactions/TransactionSheet";
import { formatShortCategory, getIncomeCategoryRank } from "@/src/lib/format/category";
import {
  FintechMonthPicker,
  FintechSelect,
  SearchInput,
  buildAccountOptions,
} from "@/src/components/ui/FormControls";
import { parseQrisNote } from "@/src/lib/format/qris";
import {
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  StatusChip,
} from "@/src/components/ui/Primitives";

const TYPE_LABELS: Record<TransactionType, string> = {
  income: "Income",
  expense: "Expense",
  transfer: "Transfer",
  debt_payment: "Debt",
  saving_contribution: "Savings",
};

const QUICK_TYPE_CHIPS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "All" },
  { value: "expense", label: "Expenses" },
  { value: "income", label: "Income" },
  { value: "transfer", label: "Transfers" },
  { value: "saving_contribution", label: "Savings" },
  { value: "debt_payment", label: "Debt" },
];

function computeDailyNet(items: readonly TransactionRecord[]): number {
  let net = 0;
  for (const tx of items) {
    if (tx.type === "income") net += tx.amount;
    else if (tx.type === "expense" || tx.type === "debt_payment") net -= tx.amount;
  }
  return net;
}

function getYesterdayISO(): string {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatLedgerDayHeading(dateIso: string, todayIso: string, yesterdayIso: string): string {
  if (dateIso === todayIso) return `Today · ${formatDateID(dateIso)}`;
  if (dateIso === yesterdayIso) return `Yesterday · ${formatDateID(dateIso)}`;
  return formatDateID(dateIso);
}

function TransactionsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { privacyMode } = useAppPreferences();

  const [monthFilter, setMonthFilter] = useState(getCurrentMonthISO());
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [accountFilter, setAccountFilter] = useState<string>("");
  const [search, setSearch] = useState("");

  const [txResult, setTxResult] = useState<TransactionListResult | null>(null);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [txType, setTxType] = useState<"income" | "expense">("expense");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(getTodayISO());
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (monthFilter) {
        params.set("fromDate", `${monthFilter}-01`);
        params.set("toDate", `${monthFilter}-31`);
      }
      if (typeFilter) params.set("type", typeFilter);
      if (accountFilter) params.set("accountId", accountFilter);
      if (search.trim()) params.set("search", search.trim());

      const [txRes, accRes, catRes] = await Promise.all([
        apiRequest<TransactionListResult>(`/api/transactions?${params.toString()}`),
        apiRequest<{ accounts: AccountRecord[] }>("/api/accounts"),
        apiRequest<{ categories: CategoryRecord[] }>("/api/categories"),
      ]);
      setTxResult(txRes);
      setAccounts(accRes.accounts);
      setCategories(catRes.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load transactions.");
    } finally {
      setLoading(false);
    }
  }, [monthFilter, typeFilter, accountFilter, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (searchParams.get("new") === "1" && accounts.length > 0) {
      openNewTx();
      router.replace("/transactions", { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, accounts.length]);

  function pickDefaultCategoryId(type: "income" | "expense"): string {
    const matching = categories.filter((c) => c.type === type);
    const preferred = matching.find(
      (c) =>
        !c.parentId &&
        (type === "expense"
          ? c.name.toLowerCase() === "food & beverage"
          : c.name.toLowerCase() === "salary")
    );
    if (preferred) return preferred.id;
    const firstFav = matching.find((c) => c.isFavorite);
    if (firstFav) return firstFav.id;
    if (type === "income") {
      matching.sort((a, b) => getIncomeCategoryRank(a.name) - getIncomeCategoryRank(b.name));
    }
    return matching[0]?.id ?? "";
  }

  function openNewTx(initialType: "income" | "expense" = "expense") {
    setEditingTx(null);
    setTxType(initialType);
    setAmount("");
    setDate(getTodayISO());
    setAccountId(accounts[0]?.id ?? "");
    setCategoryId(pickDefaultCategoryId(initialType));
    setNote("");
    setFormError(null);
    setTxModalOpen(true);
  }

  function populateFormFromTx(tx: TransactionRecord) {
    const parsed = parseQrisNote(tx.note);
    setTxType(tx.type === "income" ? "income" : "expense");
    setAmount(String(tx.amount));
    setDate(tx.date);
    setAccountId(tx.accountId);
    setCategoryId(tx.categoryId ?? "");
    setNote(parsed.cleanNote);
    setFormError(null);
  }

  function openEditTx(tx: TransactionRecord) {
    setEditingTx(tx);
    populateFormFromTx(tx);
    setTxModalOpen(true);
  }

  function handleResetEdit() {
    if (!editingTx) return;
    populateFormFromTx(editingTx);
  }

  async function handleSaveTx(options: { addMore: boolean }): Promise<boolean> {
    setFormError(null);
    setSaving(true);
    try {
      const parsedAmount = Math.round(Number(amount) || 0);
      const finalNote = note.trim();
      if (editingTx) {
        await apiRequest(`/api/transactions/${editingTx.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            amount: parsedAmount,
            date,
            accountId,
            categoryId: categoryId || null,
            note: finalNote,
          }),
        });
      } else {
        await apiRequest("/api/transactions", {
          method: "POST",
          body: JSON.stringify({
            type: txType,
            amount: parsedAmount,
            date,
            accountId,
            categoryId: categoryId || null,
            note: finalNote,
          }),
        });
      }
      if (options.addMore && !editingTx) {
        setAmount("");
        setNote("");
      } else {
        setTxModalOpen(false);
      }
      await loadData();
      return true;
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save transaction.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTx(txId: string): Promise<boolean> {
    setFormError(null);
    setDeleting(true);
    try {
      await apiRequest(`/api/transactions/${txId}`, { method: "DELETE" });
      setTxModalOpen(false);
      await loadData();
      return true;
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not delete transaction.");
      return false;
    } finally {
      setDeleting(false);
    }
  }

  const filterAccountOptions = useMemo(
    () => buildAccountOptions(accounts, { privacyMode, includeAllLabel: "All accounts" }),
    [accounts, privacyMode]
  );

  const todayIso = useMemo(() => getTodayISO(), []);
  const yesterdayIso = useMemo(() => getYesterdayISO(), []);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, TransactionRecord[]>();
    for (const tx of txResult?.transactions ?? []) {
      const list = groups.get(tx.date) ?? [];
      list.push(tx);
      groups.set(tx.date, list);
    }
    return Array.from(groups.entries());
  }, [txResult]);

  const flowTotal = Math.max(
    1,
    (txResult?.summary.totalIncome ?? 0) + (txResult?.summary.totalExpense ?? 0)
  );
  const incomePct =
    !txResult || (txResult.summary.totalIncome === 0 && txResult.summary.totalExpense === 0)
      ? 50
      : Math.round((txResult.summary.totalIncome / flowTotal) * 100);
  const expensePct = 100 - incomePct;

  return (
    <div className="space-y-5">
      {/* Compact Neo-Bank Page Header */}
      <div>
        <h1 className="text-[28px] font-bold leading-[1.2] tracking-[-0.025em]">Cashflow</h1>
        <p className="text-sm font-normal leading-[1.5] mt-1" style={{ color: "var(--text-secondary)" }}>
          Account balances update right away on every entry.
        </p>
      </div>

      {/* Unified Cashflow Summary Strip (replaces 4 fragmented KPI cards) */}
      {txResult && (
        <section className="bento-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                  Net Cashflow
                </p>
                <StatusChip tone={txResult.summary.netCashflow >= 0 ? "success" : "danger"}>
                  {txResult.summary.savingsRatePercent}% saved
                </StatusChip>
              </div>
              <p
                className="mt-1 text-[28px] font-bold tracking-[-0.025em] tabular-nums-idr leading-[1.2]"
                style={{
                  color:
                    txResult.summary.netCashflow > 0
                      ? "var(--money-income)"
                      : txResult.summary.netCashflow < 0
                        ? "var(--money-expense)"
                        : "var(--text-primary)",
                }}
              >
                <AnimatedIDR value={Math.abs(txResult.summary.netCashflow)} privacyMode={privacyMode} />
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-5 sm:gap-7 tabular-nums-idr">
              <div>
                <p className="text-sm font-normal leading-[1.5] flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--chart-income)" }} aria-hidden="true" />
                  Money In
                </p>
                <p
                  className="mt-0.5 text-xl font-bold leading-[1.2]"
                  style={{ color: "var(--money-income)" }}
                >
                  <AnimatedIDR value={txResult.summary.totalIncome} privacyMode={privacyMode} />
                </p>
              </div>

              <div className="h-8 w-px hidden sm:block" style={{ backgroundColor: "var(--border-subtle)" }} aria-hidden="true" />

              <div>
                <p className="text-sm font-normal leading-[1.5] flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--chart-expense)" }} aria-hidden="true" />
                  Money Out
                </p>
                <p
                  className="mt-0.5 text-xl font-bold leading-[1.2]"
                  style={{ color: "var(--money-expense)" }}
                >
                  <AnimatedIDR value={txResult.summary.totalExpense} privacyMode={privacyMode} />
                </p>
              </div>
            </div>
          </div>

          {/* Live Income vs Expense Ratio Bar */}
          <div
            className="flex h-2 w-full overflow-hidden rounded-full gap-0.5"
            style={{ backgroundColor: "var(--bg-subtle)" }}
            aria-hidden="true"
          >
            <span
              className="h-full rounded-l-full transition-all duration-500"
              style={{ width: `${incomePct}%`, backgroundColor: "var(--chart-income)" }}
            />
            <span
              className="h-full rounded-r-full transition-all duration-500"
              style={{ width: `${expensePct}%`, backgroundColor: "var(--chart-expense)" }}
            />
          </div>
        </section>
      )}

      {/* Compact Single-Zone Filter Toolbar (replaces bulky 4-label form box) */}
      <section aria-label="Filter transactions" className="bento-card p-3 space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex items-center gap-2.5 shrink-0">
            <FintechMonthPicker
              id="filter-month"
              ariaLabel="Filter by month"
              value={monthFilter}
              onChange={setMonthFilter}
              className="lg:w-[186px]"
            />
            <FintechSelect
              id="filter-acc"
              ariaLabel="Filter by account"
              value={accountFilter}
              onChange={setAccountFilter}
              options={filterAccountOptions}
              searchPlaceholder="Search accounts or banks..."
              className="lg:w-[204px]"
            />
          </div>

          <SearchInput
            id="filter-search"
            ariaLabel="Search notes or categories"
            placeholder="Search notes, categories..."
            value={search}
            onChange={setSearch}
            className="flex-1"
          />
        </div>

        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5"
          role="tablist"
          aria-label="Filter by transaction type"
        >
          {QUICK_TYPE_CHIPS.map((chip) => {
            const active = typeFilter === chip.value;
            return (
              <button
                key={chip.value || "all"}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTypeFilter(chip.value)}
                className={`shrink-0 rounded-full px-3.5 py-1 text-sm leading-[1.5] transition-colors ${
                  active ? "font-bold" : "font-normal"
                }`}
                style={{
                  backgroundColor: active ? "var(--brand-primary)" : "var(--bg-subtle)",
                  color: active ? "var(--brand-btn-text)" : "var(--text-secondary)",
                }}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </section>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Loading cashflow history..." />}

      {!loading && accounts.length === 0 && (
        <EmptyState
          title="Add an account before recording transactions"
          description="Open Cards & Accounts to add at least one bank account, e-wallet, or cash wallet."
        />
      )}

      {!loading && accounts.length > 0 && groupedByDate.length === 0 && (
        <EmptyState
          title="No transactions match this filter"
          description="Record your first income or expense for this month so cashflow, budgets, and analytics start filling in."
          actionLabel="Add first transaction"
          onAction={() => openNewTx("expense")}
        />
      )}

      {/* Grouped Floating Daily Ledger with Frameless Canvas Date Headers */}
      {!loading && groupedByDate.length > 0 && (
        <section aria-label="Transactions ledger">
          <GsapBlurStagger
            className="space-y-4"
            blur={8}
            y={16}
            stagger={0.04}
            refreshKey={`${monthFilter}-${typeFilter}-${accountFilter}-${groupedByDate.length}`}
          >
            {groupedByDate.map(([dateKey, items]) => {
              const dailyNet = computeDailyNet(items);
              return (
                <div key={dateKey} className="space-y-1.5">
                  {/* Frameless Editorial Date Header */}
                  <div className="flex items-baseline justify-between gap-3 pr-3.5 sm:pr-5">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <h2
                        className="text-base font-bold leading-[1.2] tracking-[-0.01em] truncate"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {formatLedgerDayHeading(dateKey, todayIso, yesterdayIso)}
                      </h2>
                      <span
                        className="text-sm font-normal leading-[1.5] shrink-0"
                        style={{ color: "var(--text-tertiary)" }}
                      >
                        {items.length}
                      </span>
                    </div>
                    {dailyNet !== 0 && (
                      <span
                        className="text-base font-bold leading-[1.2] tabular-nums-idr shrink-0"
                        style={{
                          color:
                            dailyNet > 0 ? "var(--money-income)" : "var(--money-expense)",
                        }}
                      >
                        {formatIDR(Math.abs(dailyNet), privacyMode)}
                      </span>
                    )}
                  </div>

                  {/* Floating Day Card with Inset Hairline Dividers */}
                  <div className="neo-list-group">
                    <ul>
                      {items.map((tx, rowIdx) => {
                        const isPositive = tx.type === "income";
                        const isNeutral =
                          tx.type === "transfer" || tx.type === "saving_contribution";
                        const amountColor = isPositive
                          ? "var(--money-income)"
                          : isNeutral
                            ? "var(--text-secondary)"
                            : "var(--money-expense)";
                        const parsedNote = parseQrisNote(tx.note);
                        const shortCat = tx.categoryName
                          ? formatShortCategory(tx.categoryName)
                          : TYPE_LABELS[tx.type];
                        const txTitle = parsedNote.cleanNote || shortCat;

                        return (
                          <li key={tx.id} className="relative">
                            {rowIdx > 0 && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute top-0 right-3.5 left-[66px] sm:right-5 sm:left-[72px] h-px z-[2]"
                                style={{ backgroundColor: "var(--border-subtle)" }}
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => openEditTx(tx)}
                              aria-label={`View transaction ${txTitle}`}
                              className="w-full px-3.5 sm:px-5 py-3.5 flex items-center gap-3 text-left transition-colors hover:bg-[var(--bg-subtle)]/60 active:bg-[var(--bg-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brand-focus)]"
                            >
                              <CategoryAvatar
                                name={tx.categoryName || txTitle}
                                type={tx.type}
                                icon={tx.categoryIcon}
                                size="sm"
                              />

                              {/* Precision 2-Line Neo-Bank Content */}
                              <div className="flex-1 min-w-0 space-y-0.5">
                                <div className="flex items-baseline justify-between gap-3">
                                  <p
                                    className="text-sm font-bold leading-[1.5] tracking-[-0.01em] truncate min-w-0"
                                    style={{ color: "var(--text-primary)" }}
                                  >
                                    {txTitle}
                                  </p>
                                  <span
                                    className="text-sm font-bold leading-[1.5] tabular-nums-idr shrink-0"
                                    style={{ color: amountColor }}
                                  >
                                    {formatIDR(tx.amount, privacyMode)}
                                  </span>
                                </div>

                                <div className="flex items-center justify-between gap-2 min-h-[21px]">
                                  <div
                                    className="flex items-center gap-1.5 min-w-0 overflow-hidden text-sm font-normal leading-[1.5]"
                                    style={{ color: "var(--text-secondary)" }}
                                  >
                                    <span className="shrink-0 truncate max-w-[120px] sm:max-w-none">
                                      {shortCat}
                                    </span>
                                    <span className="opacity-45 shrink-0" aria-hidden="true">
                                      ·
                                    </span>
                                    <span className="min-w-0 truncate">
                                      {tx.accountName}
                                      {tx.destinationAccountName
                                        ? ` → ${tx.destinationAccountName}`
                                        : ""}
                                    </span>
                                  </div>

                                  {tx.adminFee > 0 && (
                                    <span
                                      className="text-sm font-normal leading-[1.5] tabular-nums-idr shrink-0"
                                      style={{ color: "var(--text-tertiary)" }}
                                    >
                                      Fee {formatIDR(tx.adminFee, privacyMode)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              );
            })}
          </GsapBlurStagger>
        </section>
      )}

      <TransactionSheet
        open={txModalOpen}
        editingTx={editingTx}
        txType={txType}
        onChangeTxType={(t) => {
          setTxType(t);
          setCategoryId(pickDefaultCategoryId(t));
        }}
        amount={amount}
        onChangeAmount={setAmount}
        accountId={accountId}
        onChangeAccountId={setAccountId}
        date={date}
        onChangeDate={setDate}
        categoryId={categoryId}
        onChangeCategoryId={setCategoryId}
        note={note}
        onChangeNote={setNote}
        accounts={accounts}
        allCategories={categories}
        onCategoriesChange={setCategories}
        saving={saving}
        deleting={deleting}
        formError={formError}
        onClose={() => setTxModalOpen(false)}
        onSave={handleSaveTx}
        onDelete={handleDeleteTx}
        onResetEdit={handleResetEdit}
      />
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense fallback={<LoadingPanel label="Loading transactions..." />}>
      <TransactionsContent />
    </Suspense>
  );
}
