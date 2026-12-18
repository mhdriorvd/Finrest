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
import { AnimatePresence, motion } from "motion/react";
import { apiRequest } from "@/src/lib/api/client";
import {
  formatAmount,
  formatShortDate,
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
import { formatShortCategory, getIncomeCategoryRank } from "@/src/lib/format/category";
import { MONTH_PATTERN, isMonth, periodName, periodRange } from "@/src/lib/format/period";
import { PeriodPicker } from "@/src/components/ui/PeriodPicker";
import {
  dailyNet,
  groupLedger,
  isAmountSort,
  ledgerDayHeading,
  type LedgerSort,
  netColor,
  otherAccountLabel,
} from "@/src/lib/format/ledger";
import {
  FintechSelect,
  type FintechSelectOption,
  SearchInput,
  buildAccountOptions,
} from "@/src/components/ui/FormControls";
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  CloseIcon,
  FilterIcon,
  SearchIcon,
  SortIcon,
  TrendDownIcon,
  TrendUpIcon,
  WalletIcon,
} from "@/src/components/ui/Icons";
import { parseQrisNote } from "@/src/lib/format/qris";
import {
  EmptyState,
  ErrorPanel,
  LoadingPanel,
} from "@/src/components/ui/Primitives";

type TypeFilter = "" | "income" | "expense";

/** A big arrow for the largest, a small one for the smallest, in boxes of one size. */
function SortMark({ Icon, color, size }: { Icon: typeof SortIcon; color: string; size: number }) {
  return (
    <span className="flex size-5 items-center justify-center" style={{ color: `var(${color})` }}>
      {/* The line keeps its weight while the arrow grows or shrinks. */}
      <Icon size={size} strokeWidth={Math.min(3, 44 / size)} className="max-w-none shrink-0" />
    </span>
  );
}

const BIG = 28;
const SMALL = 14;
const TREND = 18;

/** An order by amount belongs to one type, named before the colon. */
const SORT_OPTIONS: readonly FintechSelectOption[] = [
  {
    value: "expense:highest",
    label: "Largest expense",
    leading: <SortMark Icon={ArrowUpRightIcon} color="--money-expense" size={BIG} />,
  },
  {
    value: "expense:lowest",
    label: "Smallest expense",
    leading: <SortMark Icon={ArrowUpRightIcon} color="--money-expense" size={SMALL} />,
  },
  {
    value: "income:highest",
    label: "Largest income",
    leading: <SortMark Icon={ArrowDownLeftIcon} color="--money-income" size={BIG} />,
  },
  {
    value: "income:lowest",
    label: "Smallest income",
    leading: <SortMark Icon={ArrowDownLeftIcon} color="--money-income" size={SMALL} />,
  },
  {
    value: "busiest",
    label: "Most entries per day",
    leading: <SortMark Icon={TrendUpIcon} color="--text-secondary" size={TREND} />,
  },
  {
    value: "quietest",
    label: "Fewest entries per day",
    leading: <SortMark Icon={TrendDownIcon} color="--text-secondary" size={TREND} />,
  },
];

/** Shown until the month is loaded: a zero would look like a real total. */
const NO_AMOUNT = "–";

/** A month total that also filters the list to the entries behind it. */
function TotalButton({
  label,
  amount,
  Icon,
  tone,
  active,
  onToggle,
}: {
  label: string;
  amount: string;
  Icon: typeof ArrowDownLeftIcon;
  tone: "income" | "expense";
  active: boolean;
  onToggle: () => void;
}) {
  const TrailingIcon = active ? CloseIcon : FilterIcon;
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onToggle}
      className="tone-button @container min-w-0 px-3 py-2.5 text-left"
      style={
        {
          "--tone": `var(--money-${tone})`,
          "--tone-soft": `var(--money-${tone}-bg)`,
        } as CSSProperties
      }
    >
      <span className="flex items-center gap-1.5 text-sm font-normal leading-[1.5]">
        <Icon size={16} className="shrink-0" style={{ color: "var(--tone)" }} />
        <span className="flex-1">{label}</span>
        <TrailingIcon size={14} className="shrink-0" />
      </span>
      <span
        className="block truncate text-base @min-[130px]:text-xl font-bold leading-[1.5] tracking-[-0.02em] tabular-nums-idr"
        style={{ color: "var(--tone)" }}
      >
        {amount}
      </span>
    </button>
  );
}

/** Filters the list to one category. Choosing it again, marked by the ×, turns it off. */
function CategoryChip({
  name,
  active,
  onToggle,
  className = "",
}: {
  name: string;
  active: boolean;
  onToggle: (chip: HTMLButtonElement) => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={(event) => onToggle(event.currentTarget)}
      className={`flex items-center gap-1.5 rounded-full py-1 text-sm font-normal leading-[1.5] transition-colors ${className}`}
      style={{
        backgroundColor: active ? "var(--brand-primary)" : "var(--bg-subtle-hover)",
        color: active ? "var(--brand-btn-text)" : "var(--text-secondary)",
      }}
    >
      <span className="max-w-[180px] truncate">{formatShortCategory(name)}</span>
      {active && <CloseIcon size={14} className="shrink-0" />}
    </button>
  );
}

function TransactionsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { privacyMode } = useAppPreferences();

  const linkedMonth = searchParams.get("month") ?? "";
  const [period, setPeriod] = useState(
    MONTH_PATTERN.test(linkedMonth) ? linkedMonth : getCurrentMonthISO()
  );
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("");
  const [accountFilter, setAccountFilter] = useState(searchParams.get("account") ?? "");
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get("category") ?? "");
  const [sort, setSort] = useState<LedgerSort>("");
  const [search, setSearch] = useState("");
  // Small screens keep the search field and its category suggestions behind one icon.
  const [searchOpen, setSearchOpen] = useState(searchParams.has("category"));
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  // Desktop always shows the field, and the suggestions under it while it is in use.
  const [suggesting, setSuggesting] = useState(false);
  const desktopSearchRef = useRef<HTMLDivElement | null>(null);

  const [txResult, setTxResult] = useState<TransactionListResult | null>(null);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [topCategoryIds, setTopCategoryIds] = useState<string[]>([]);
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

  // Stepping through months quickly must not let a slow, older answer replace the newest.
  const latestLoad = useRef(0);

  const loadData = useCallback(async () => {
    const load = ++latestLoad.current;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: "500", ...periodRange(period) });
      if (accountFilter) params.set("accountId", accountFilter);
      if (categoryFilter) params.set("categoryId", categoryFilter);
      if (search.trim()) params.set("search", search.trim());

      const [txRes, accRes, catRes] = await Promise.all([
        apiRequest<TransactionListResult>(`/api/transactions?${params.toString()}`),
        apiRequest<{ accounts: AccountRecord[] }>("/api/accounts"),
        apiRequest<{ categories: CategoryRecord[] }>("/api/categories"),
      ]);
      if (load !== latestLoad.current) return;
      setTxResult(txRes);
      setAccounts(accRes.accounts);
      setCategories(catRes.categories);
    } catch (err) {
      if (load !== latestLoad.current) return;
      setError(err instanceof Error ? err.message : "Could not load transactions.");
    } finally {
      if (load === latestLoad.current) setLoading(false);
    }
  }, [period, accountFilter, categoryFilter, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Apart from the ledger: what is used most does not depend on the filters.
  const loadTopCategories = useCallback(async () => {
    try {
      const { categoryIds } = await apiRequest<{ categoryIds: string[] }>("/api/categories/top");
      setTopCategoryIds(categoryIds);
    } catch {
      // Searching works without suggestions.
    }
  }, []);

  useEffect(() => {
    void loadTopCategories();
  }, [loadTopCategories]);

  // Cards & Accounts opens one account here, Analytics one category of a month. They are filters
  // from then on, not part of the address.
  useEffect(() => {
    if (["account", "category", "month"].some((key) => searchParams.has(key))) {
      router.replace("/transactions", { scroll: false });
    }
  }, [searchParams, router]);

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
      void loadTopCategories();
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
      void loadTopCategories();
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
  const chosenCategory = categories.find((c) => c.id === categoryFilter);
  const chosenCategoryName = chosenCategory ? formatShortCategory(chosenCategory.name) : "";
  // A deleted category has no chip left to turn the filter off with.
  if (categoryFilter && categories.length > 0 && !chosenCategory) setCategoryFilter("");

  // Only those of the type that is on. The chosen one stays even when it is no longer a top one.
  const suggestedCategories = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    const top = topCategoryIds.flatMap((id) => byId.get(id) ?? []);
    if (chosenCategory && !top.includes(chosenCategory)) top.unshift(chosenCategory);
    return top.filter((c) => !typeFilter || c.type === typeFilter);
  }, [categories, topCategoryIds, chosenCategory, typeFilter]);

  function toggleSearch() {
    const next = !searchOpen;
    // iOS opens the keyboard only when the field is focused inside the tap itself.
    flushSync(() => setSearchOpen(next));
    if (next) searchBoxRef.current?.querySelector("input")?.focus();
  }

  const toggleCategory = (id: string) => setCategoryFilter(categoryFilter === id ? "" : id);

  // Buttons in and under the desktop field go away once used, so it takes the focus back.
  const focusDesktopSearch = () =>
    desktopSearchRef.current?.querySelector("input")?.focus();

  function pickSuggestion(id: string) {
    toggleCategory(id);
    focusDesktopSearch();
    setSuggesting(false);
  }

  // The type is filtered here, so the month's totals stay whole while the list narrows.
  const groups = useMemo(() => {
    const listed = (txResult?.transactions ?? []).filter(
      (tx) => !typeFilter || tx.type === typeFilter
    );
    return groupLedger(listed, sort);
  }, [txResult, typeFilter, sort]);

  const net = txResult?.summary.netCashflow ?? 0;
  // Some days, one account, one category or a search is only part of a month, so its result
  // is not what is "left".
  const isPartial = Boolean(
    !isMonth(period) || accountFilter || categoryFilter || search.trim()
  );
  const netLabel = isPartial
    ? [`Net ${periodName(period)}`, chosenCategoryName, chosenAccountName]
        .filter(Boolean)
        .join(" · ")
    : `${net < 0 ? "Overspent" : "Left"} ${periodName(period)}`;
  const foldedFilters = [search.trim(), chosenCategoryName].filter(Boolean);

  function showType(type: TypeFilter) {
    setTypeFilter(type);
    // A category of the other type would leave the list empty.
    if (type && chosenCategory && chosenCategory.type !== type) setCategoryFilter("");
  }

  function toggleType(type: TypeFilter) {
    const next = typeFilter === type ? "" : type;
    showType(next);
    // Largest and smallest are offered for expenses and income only.
    if (!next && isAmountSort(sort)) setSort("");
  }

  const sortValue = isAmountSort(sort) ? `${typeFilter}:${sort}` : sort;
  const sortLabel = SORT_OPTIONS.find((option) => option.value === sortValue)?.label;

  function chooseSort(next: string) {
    const [type, order] = next.includes(":") ? next.split(":") : ["", next];
    // The type goes with an order by amount, and leaves with it.
    if (type || isAmountSort(sort)) showType(type as TypeFilter);
    setSort(order as LedgerSort);
  }

  return (
    <div className="space-y-5">
      {/* On desktop the top bar already shows this title. */}
      <h1 className="text-[length:var(--type-title)] font-bold leading-[1.2] tracking-[-0.025em] lg:sr-only">
        Cashflow
      </h1>

      {/* Small screens stack two cards and two buttons. From `lg` the filters move to the
          top and the result shares a row with the buttons, without cards. */}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-x-6 lg:gap-y-5">
        <section
          aria-label="Cashflow summary"
          className="bento-card @container flex min-w-0 flex-col px-4 py-3.5 lg:row-start-2 lg:flex-col-reverse lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none"
        >
          <p
            className="truncate text-sm font-normal leading-[1.5] lg:first-letter:lowercase"
            style={{ color: "var(--text-secondary)" }}
          >
            {netLabel}
          </p>
          <p
            className="text-[length:min(calc(var(--type-display)_-_0.25rem),11cqw)] lg:text-[length:calc(var(--type-display)_-_0.25rem)] font-bold tracking-[-0.03em] leading-[1.2] tabular-nums-idr"
            style={{ color: netColor(net) }}
          >
            {txResult ? (
              <AnimatedIDR value={isPartial ? net : Math.abs(net)} privacyMode={privacyMode} />
            ) : (
              NO_AMOUNT
            )}
          </p>
        </section>

        <section
          aria-label="Filter transactions"
          className="bento-card flex min-w-0 flex-col gap-2 p-3 lg:col-span-2 lg:row-start-1 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none"
        >
          <div className="flex items-center justify-between gap-2">
            <PeriodPicker
              id="filter-month"
              ariaLabel="Filter by month or date"
              value={period}
              onChange={setPeriod}
            />
            <div className="flex items-center gap-2 lg:min-w-0">
              <FintechSelect
                id="filter-acc"
                ariaLabel={`Filter by account: ${chosenAccountName || "All accounts"}`}
                value={accountFilter}
                onChange={setAccountFilter}
                options={filterAccountOptions}
                searchPlaceholder="Search accounts or banks..."
                className="w-11 shrink-0 lg:w-[170px] xl:w-[190px]"
                toolbarIcon={<WalletIcon className="size-[18px] shrink-0 lg:size-5" />}
              />
              <FintechSelect
                id="filter-sort"
                ariaLabel={sortLabel ? `Sort: ${sortLabel}` : "Sort"}
                value={sortValue}
                onChange={chooseSort}
                options={SORT_OPTIONS}
                placeholder="Sort"
                searchable={false}
                clearable
                minPanelWidth={244}
                className={`w-11 shrink-0 ${sort ? "xl:w-[248px] xl:min-w-0 xl:shrink" : "xl:w-[116px]"}`}
                toolbarIcon={<SortIcon className="size-[18px] shrink-0 lg:size-5" />}
                labelFrom="xl"
              />
              <button
                type="button"
                onClick={toggleSearch}
                aria-expanded={searchOpen}
                aria-controls="filter-search-box filter-categories"
                aria-label={["Search", ...foldedFilters].join(", ")}
                data-active={foldedFilters.length > 0 ? "true" : undefined}
                className="control-shell icon-control w-11! shrink-0 justify-center lg:hidden!"
              >
                <SearchIcon size={18} />
              </button>
              <div
                ref={desktopSearchRef}
                className="relative w-[260px] min-w-0 xl:w-[340px] xl:min-w-[220px] max-lg:hidden"
                onFocus={(event) => {
                  if (event.target instanceof HTMLInputElement) setSuggesting(true);
                }}
                onClick={(event) => {
                  if (event.target instanceof HTMLInputElement) setSuggesting(true);
                }}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) setSuggesting(false);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setSuggesting(false);
                }}
              >
                <SearchInput
                  ariaLabel="Search notes or categories"
                  placeholder={chosenCategory ? "Search..." : "Search notes, categories..."}
                  value={search}
                  onChange={(next) => {
                    setSearch(next);
                    if (!next) focusDesktopSearch();
                  }}
                >
                  {chosenCategory && (
                    <CategoryChip
                      name={chosenCategory.name}
                      active
                      onToggle={() => pickSuggestion(chosenCategory.id)}
                      className="max-w-[60%] shrink-0 px-2.5"
                    />
                  )}
                </SearchInput>
                {/* Away while typing: it would cover the results. */}
                <AnimatePresence>
                  {suggesting && !search.trim() && suggestedCategories.length > 0 && (
                    <motion.div
                      role="group"
                      aria-label="Filter by a category you use often"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                      // The field keeps the focus, so the panel is still there for the click.
                      onMouseDown={(event) => event.preventDefault()}
                      className="fintech-popover absolute right-0 top-full z-[80] mt-1.5 flex w-full min-w-[300px] flex-wrap gap-2 p-3"
                    >
                      {suggestedCategories.map((category) => (
                        <CategoryChip
                          key={category.id}
                          name={category.name}
                          active={category.id === categoryFilter}
                          onToggle={() => pickSuggestion(category.id)}
                          className="px-3"
                        />
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          <div
            ref={searchBoxRef}
            id="filter-search-box"
            className={`lg:hidden ${searchOpen ? "" : "hidden"}`}
          >
            <SearchInput
              id="filter-search"
              ariaLabel="Search notes or categories"
              placeholder="Search notes, categories..."
              value={search}
              onChange={setSearch}
            />
          </div>

          {suggestedCategories.length > 0 && (
            <div
              id="filter-categories"
              role="group"
              aria-label="Filter by a category you use often"
              className={`-mx-3 scroll-px-3 items-center gap-2 overflow-x-auto px-3 no-scrollbar lg:hidden ${
                searchOpen ? "flex" : "hidden"
              }`}
            >
              {suggestedCategories.map((category) => (
                <CategoryChip
                  key={category.id}
                  name={category.name}
                  active={category.id === categoryFilter}
                  onToggle={(chip) => {
                    flushSync(() => toggleCategory(category.id));
                    // The × makes it wider, which the edge of the row could cut off.
                    chip.scrollIntoView({ block: "nearest", inline: "nearest" });
                  }}
                  className="min-h-[40px] shrink-0 px-3.5"
                />
              ))}
            </div>
          )}
        </section>

        <div className="grid grid-cols-2 gap-3 lg:row-start-2 lg:grid-cols-[200px_200px] lg:gap-2.5">
          <TotalButton
            label="Expenses"
            amount={txResult ? formatAmount(txResult.summary.totalExpense, privacyMode) : NO_AMOUNT}
            Icon={ArrowUpRightIcon}
            tone="expense"
            active={typeFilter === "expense"}
            onToggle={() => toggleType("expense")}
          />
          <TotalButton
            label="Income"
            amount={txResult ? formatAmount(txResult.summary.totalIncome, privacyMode) : NO_AMOUNT}
            Icon={ArrowDownLeftIcon}
            tone="income"
            active={typeFilter === "income"}
            onToggle={() => toggleType("income")}
          />
        </div>
      </div>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Loading cashflow history..." />}

      {!loading && !error && accounts.length === 0 && (
        <EmptyState
          title="Add an account before recording transactions"
          description="Open Cards & Accounts to add at least one bank account, e-wallet, or cash wallet."
        />
      )}

      {!loading && !error && accounts.length > 0 && groups.length === 0 && (
        <EmptyState
          title={isPartial || typeFilter ? "No transactions match this filter" : "No transactions yet"}
          description={
            isPartial || typeFilter
              ? "Try another date, account, category or search word."
              : "Record your first income or expense for this month so cashflow, budgets, and analytics start filling in."
          }
          actionLabel={isPartial || typeFilter ? undefined : "Add first transaction"}
          onAction={isPartial || typeFilter ? undefined : () => openNewTx("expense")}
        />
      )}

      {!loading && groups.length > 0 && (
        <section aria-label="Transactions ledger">
          <GsapBlurStagger
            className="neo-list-group py-2"
            blur={8}
            start="top bottom"
            y={16}
            stagger={0.04}
            refreshKey={`${period}-${typeFilter}-${accountFilter}-${categoryFilter}-${sort}-${groups.length}`}
          >
            {groups.map(({ date: day, items }) => {
              const dayNet = day ? dailyNet(items) : null;
              return (
                <div key={day ?? sortValue} className="py-2">
                  {/* The day's result sits with its date, so the right column holds only entries. */}
                  <div className="flex flex-wrap items-baseline gap-x-2 px-3.5 sm:px-5 leading-[1.5]">
                    <h2 className="text-base font-bold">
                      {day ? ledgerDayHeading(day) : sortLabel}
                    </h2>
                    {dayNet !== null && (
                      <span
                        className="tabular-nums-idr text-sm font-bold"
                        style={{ color: netColor(dayNet) }}
                      >
                        <span className="sr-only">{dayNet < 0 ? "Overspent " : "Surplus "}</span>
                        {privacyMode ? "" : dayNet < 0 ? "-" : dayNet > 0 ? "+" : ""}
                        {formatAmount(Math.abs(dayNet), privacyMode)}
                      </span>
                    )}
                    {day && sort && (
                      <span className="text-sm" style={{ color: "var(--text-secondary)" }}>
                        {items.length === 1 ? "1 entry" : `${items.length} entries`}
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
                            detail={[
                              day ? "" : formatShortDate(tx.date),
                              otherAccountLabel(tx, accountFilter),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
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
          {txResult && txResult.matchCount > txResult.transactions.length && (
            <p
              className="px-3.5 pt-3 text-center text-sm leading-[1.5]"
              style={{ color: "var(--text-secondary)" }}
            >
              Only the latest {txResult.transactions.length} of {txResult.matchCount} entries are
              listed. The totals above include all of them.
            </p>
          )}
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
          void loadTopCategories();
          const month = latestDate.slice(0, 7);
          // Changing the period reloads the ledger by itself.
          if (month !== period) setPeriod(month);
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
