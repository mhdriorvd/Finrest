"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  type CSSProperties,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { apiRequest } from "@/src/lib/api/client";
import {
  formatAmount,
  formatMonthLabelID,
  getCurrentMonthISO,
  getTodayISO,
} from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type {
  CategoryRecord,
  TransactionListResult,
  TransactionRecord,
} from "@/src/modules/transactions/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { AnimatedIDR, GsapBlurStagger } from "@/src/components/motion/GsapPrimitives";
import { LedgerRow } from "@/src/components/transactions/LedgerRow";
import { TransactionSheet } from "@/src/components/transactions/TransactionSheet";
import { getIncomeCategoryRank } from "@/src/lib/format/category";
import { dailyNet, ledgerDayHeading, netColor, otherAccountLabel } from "@/src/lib/format/ledger";
import {
  FintechMonthPicker,
  FintechSelect,
  SearchInput,
  buildAccountOptions,
} from "@/src/components/ui/FormControls";
import { ArrowDownLeftIcon, ArrowUpRightIcon, SearchIcon, WalletIcon } from "@/src/components/ui/Icons";
import { parseQrisNote } from "@/src/lib/format/qris";
import {
  EmptyState,
  ErrorPanel,
  LoadingPanel,
} from "@/src/components/ui/Primitives";

/** The two everyday types are buttons beside the month. */
const MAIN_TYPES = [
  {
    value: "expense",
    label: "Expenses",
    Icon: ArrowUpRightIcon,
    color: "var(--money-expense)",
    tint: "var(--money-expense-bg)",
  },
  {
    value: "income",
    label: "Income",
    Icon: ArrowDownLeftIcon,
    color: "var(--money-income)",
    tint: "var(--money-income-bg)",
  },
] as const;

/** The rest open together with the search field on small screens. */
const OTHER_TYPES: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "All" },
  { value: "transfer", label: "Transfers" },
  { value: "saving_contribution", label: "Savings" },
  { value: "debt_payment", label: "Debt" },
];

function TransactionsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { privacyMode } = useAppPreferences();

  const [monthFilter, setMonthFilter] = useState(getCurrentMonthISO());
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [accountFilter, setAccountFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  // Small screens keep the search field and the rarer types behind one icon.
  const [searchOpen, setSearchOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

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
    const preferred = matching.find((c) =>
      type === "expense"
        ? !c.parentId && c.name.toLowerCase() === "food & beverage"
        : c.name.toLowerCase() === "salary"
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

  const chosenAccountName = accounts.find((a) => a.id === accountFilter)?.name ?? "";

  function toggleSearch() {
    const next = !searchOpen;
    // iOS opens the keyboard only when the field is focused inside the tap itself.
    flushSync(() => setSearchOpen(next));
    if (next) searchBoxRef.current?.querySelector("input")?.focus();
  }

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, TransactionRecord[]>();
    for (const tx of txResult?.transactions ?? []) {
      const list = groups.get(tx.date) ?? [];
      list.push(tx);
      groups.set(tx.date, list);
    }
    return Array.from(groups.entries());
  }, [txResult]);

  const net = txResult?.summary.netCashflow ?? 0;
  const period =
    monthFilter === getCurrentMonthISO() ? "this month" : `in ${formatMonthLabelID(monthFilter)}`;
  // A filtered list is only part of the month, so its result is not what is "left".
  const isPartial = Boolean(typeFilter || accountFilter || search.trim());
  const typeLabel = typeFilter
    ? ([...MAIN_TYPES, ...OTHER_TYPES].find((t) => t.value === typeFilter)?.label ?? "")
    : "";
  const otherTypeLabel = OTHER_TYPES.some((t) => t.value === typeFilter) ? typeLabel : "";
  const foldedFilters = [search.trim(), otherTypeLabel].filter(Boolean);
  const netLabel = isPartial
    ? [`Net ${period}`, typeLabel, chosenAccountName].filter(Boolean).join(" · ")
    : `${net < 0 ? "Overspent" : "Left"} ${period}`;

  return (
    <div className="space-y-5">
      {/* On desktop the top bar already shows this title. */}
      <h1 className="text-[length:var(--type-title)] font-bold leading-[1.2] tracking-[-0.025em] lg:sr-only">
        Cashflow
      </h1>

      {/* Filters come first because they change both the summary and the list. */}
      <section aria-label="Filter transactions" className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <FintechMonthPicker
            id="filter-month"
            ariaLabel="Filter by month"
            value={monthFilter}
            onChange={setMonthFilter}
            className="max-xl:flex-1 max-xl:min-w-0 xl:w-[186px] shrink-0"
            toolbar
          />
          <FintechSelect
            id="filter-acc"
            ariaLabel={`Filter by account: ${chosenAccountName || "All accounts"}`}
            value={accountFilter}
            onChange={setAccountFilter}
            options={filterAccountOptions}
            searchPlaceholder="Search accounts or banks..."
            className="w-11 xl:w-[190px] shrink-0"
            toolbarIcon={<WalletIcon size={18} className="shrink-0" />}
          />
          {MAIN_TYPES.map(({ value, label, Icon, color, tint }) => {
            const active = typeFilter === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                aria-label={`${label} only`}
                data-active={active ? "true" : undefined}
                onClick={() => setTypeFilter(active ? "" : value)}
                className="control-shell toolbar-control w-11! xl:w-auto! shrink-0 justify-center gap-2 xl:px-3.5"
                style={
                  {
                    "--toolbar-active-bg": tint,
                    "--toolbar-active-text": color,
                  } as CSSProperties
                }
              >
                <Icon size={18} style={{ color }} />
                <span className="max-xl:hidden">{label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={toggleSearch}
            aria-expanded={searchOpen}
            aria-controls="filter-search-box filter-types"
            aria-label={["Search", ...foldedFilters].join(", ")}
            data-active={foldedFilters.length > 0 ? "true" : undefined}
            className="control-shell toolbar-control w-11! shrink-0 justify-center xl:hidden!"
          >
            <SearchIcon size={18} />
          </button>
          <SearchInput
            ariaLabel="Search notes or categories"
            placeholder="Search notes, categories..."
            value={search}
            onChange={setSearch}
            className="toolbar-control flex-1 min-w-0 max-xl:hidden!"
          />
        </div>

        <div
          ref={searchBoxRef}
          id="filter-search-box"
          className={`xl:hidden ${searchOpen ? "" : "hidden"}`}
        >
          <SearchInput
            id="filter-search"
            ariaLabel="Search notes or categories"
            placeholder="Search notes, categories..."
            value={search}
            onChange={setSearch}
            className="toolbar-control"
          />
        </div>

        <div
          id="filter-types"
          className={`flex items-center gap-2 overflow-x-auto no-scrollbar ${
            searchOpen ? "" : "max-xl:hidden"
          } ${otherTypeLabel ? "" : "xl:hidden"}`}
          role="tablist"
          aria-label="Filter by other transaction types"
        >
          {OTHER_TYPES.map((chip) => {
            const active = typeFilter === chip.value;
            return (
              <button
                key={chip.value || "all"}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTypeFilter(chip.value)}
                className={`shrink-0 rounded-full px-3.5 py-1 max-xl:min-h-[40px] text-sm leading-[1.5] transition-colors ${
                  active ? "font-bold" : "font-normal"
                }`}
                style={{
                  backgroundColor: active ? "var(--brand-primary)" : "var(--bg-subtle-hover)",
                  color: active ? "var(--brand-btn-text)" : "var(--text-secondary)",
                }}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* One answer first (what is left), the two numbers behind it small. */}
      {txResult && (
        <section
          aria-label="Cashflow summary"
          className="flex flex-col gap-2 py-1 sm:flex-row sm:items-end sm:justify-between sm:gap-6 tabular-nums-idr"
        >
          <div className="min-w-0">
            <p
              className="truncate text-sm font-normal leading-[1.5]"
              style={{ color: "var(--text-secondary)" }}
            >
              {netLabel}
            </p>
            <p
              className="text-[length:var(--type-display)] font-bold tracking-[-0.03em] leading-[1.2]"
              style={{ color: netColor(net) }}
            >
              <AnimatedIDR value={isPartial ? net : Math.abs(net)} privacyMode={privacyMode} />
            </p>
          </div>
          {/* The same arrows as the filter buttons, so the words explain them. */}
          <p
            className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-normal leading-[1.5] sm:pb-1"
            style={{ color: "var(--text-secondary)" }}
          >
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <ArrowDownLeftIcon size={15} style={{ color: "var(--money-income)" }} />
              In {formatAmount(txResult.summary.totalIncome, privacyMode)}
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <ArrowUpRightIcon size={15} style={{ color: "var(--money-expense)" }} />
              Out {formatAmount(txResult.summary.totalExpense, privacyMode)}
            </span>
          </p>
        </section>
      )}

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

      {!loading && groupedByDate.length > 0 && (
        <section aria-label="Transactions ledger">
          <GsapBlurStagger
            className="neo-list-group py-2"
            blur={8}
            start="top bottom"
            y={16}
            stagger={0.04}
            refreshKey={`${monthFilter}-${typeFilter}-${accountFilter}-${groupedByDate.length}`}
          >
            {groupedByDate.map(([dateKey, items]) => {
              const dayNet = dailyNet(items);
              return (
                <div key={dateKey} className="py-2">
                  <div
                    className="flex items-baseline justify-between gap-3 px-3.5 sm:px-5 text-sm font-normal leading-[1.5]"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    <h2>{ledgerDayHeading(dateKey)}</h2>
                    {dayNet !== null && (
                      <span
                        className="tabular-nums-idr shrink-0"
                        style={{ color: netColor(dayNet) }}
                      >
                        <span className="sr-only">{dayNet < 0 ? "Overspent " : "Surplus "}</span>
                        {formatAmount(Math.abs(dayNet), privacyMode)}
                      </span>
                    )}
                  </div>

                  <ul>
                    {items.map((tx) => (
                      <li key={tx.id} className="@container">
                        <button
                          type="button"
                          onClick={() => openEditTx(tx)}
                          className="w-full px-3.5 sm:px-5 py-2.5 flex items-center gap-3 text-left transition-colors hover:bg-[var(--bg-subtle)]/60 active:bg-[var(--bg-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brand-focus)]"
                        >
                          <LedgerRow
                            tx={tx}
                            detail={otherAccountLabel(tx, accountFilter)}
                            privacyMode={privacyMode}
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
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
        onUploaded={({ latestDate }) => {
          setTxModalOpen(false);
          const month = latestDate.slice(0, 7);
          // Changing the month reloads the ledger by itself.
          if (month !== monthFilter) setMonthFilter(month);
          else void loadData();
        }}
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
