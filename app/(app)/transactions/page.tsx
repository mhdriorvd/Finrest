"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  formatDateID,
  formatIDR,
  formatSignedIDR,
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
import { AnimatedIDR, GsapRevealSection } from "@/src/components/motion/GsapPrimitives";
import { SpotlightCard, SwipeRow } from "@/src/components/reactbits";
import {
  EditIcon,
  PlusIcon,
  TrashIcon,
} from "@/src/components/ui/Icons";
import { AccountInlineBadge, QrisChipBadge } from "@/src/components/ui/BankLogos";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import { TransactionSheet } from "@/src/components/transactions/TransactionSheet";
import {
  FintechMonthPicker,
  FintechSelect,
  FintechSwitch,
  SearchInput,
  SegmentedControl,
  buildAccountOptions,
} from "@/src/components/ui/FormControls";
import { formatQrisNote, parseQrisNote } from "@/src/lib/format/qris";
import {
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Modal,
  StatusChip,
} from "@/src/components/ui/Primitives";

const TYPE_LABELS: Record<TransactionType, string> = {
  income: "Income",
  expense: "Expense",
  transfer: "Transfer",
  debt_payment: "Debt Payment",
  saving_contribution: "Savings Transfer",
};

function TransactionsContent() {
  const searchParams = useSearchParams();
  const { theme, privacyMode } = useAppPreferences();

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
  const [paidViaQris, setPaidViaQris] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<"income" | "expense">("expense");
  const [catEssential, setCatEssential] = useState(false);
  const [catSaving, setCatSaving] = useState(false);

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
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, accounts.length]);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === txType),
    [categories, txType]
  );

  function openNewTx(initialType: "income" | "expense" = "expense") {
    setEditingTx(null);
    setTxType(initialType);
    setAmount("");
    setDate(getTodayISO());
    setAccountId(accounts[0]?.id ?? "");
    const firstCat = categories.find((c) => c.type === initialType);
    setCategoryId(firstCat?.id ?? "");
    setNote("");
    setPaidViaQris(false);
    setFormError(null);
    setTxModalOpen(true);
  }

  function openEditTx(tx: TransactionRecord) {
    const parsed = parseQrisNote(tx.note);
    setEditingTx(tx);
    setTxType(tx.type === "income" ? "income" : "expense");
    setAmount(String(tx.amount));
    setDate(tx.date);
    setAccountId(tx.accountId);
    setCategoryId(tx.categoryId ?? "");
    setNote(parsed.cleanNote);
    setPaidViaQris(tx.type !== "income" && parsed.isQris);
    setFormError(null);
    setTxModalOpen(true);
  }

  async function handleSaveTx(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const parsedAmount = Math.round(Number(amount) || 0);
      const finalNote = formatQrisNote(note, txType === "expense" && paidViaQris);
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
      setTxModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save transaction.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTx(txId: string) {
    if (!window.confirm("Delete this transaction? The linked account balance will adjust automatically.")) {
      return;
    }
    try {
      await apiRequest(`/api/transactions/${txId}`, { method: "DELETE" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete transaction.");
    }
  }

  async function handleAddCategory(e: FormEvent) {
    e.preventDefault();
    setCatSaving(true);
    try {
      await apiRequest("/api/categories", {
        method: "POST",
        body: JSON.stringify({
          name: catName,
          type: catType,
          isEssential: catType === "expense" ? catEssential : false,
        }),
      });
      setCatName("");
      setCatEssential(false);
      await loadData();
    } finally {
      setCatSaving(false);
    }
  }

  const typeOptions = useMemo(
    () => [
      { value: "", label: "All types", description: "Show every transaction type" },
      ...(Object.entries(TYPE_LABELS) as Array<[TransactionType, string]>).map(([k, label]) => ({
        value: k,
        label,
        leading: <CategoryAvatar name={label} type={k} size="xs" />,
      })),
    ],
    []
  );

  const filterAccountOptions = useMemo(
    () => buildAccountOptions(accounts, { privacyMode, includeAllLabel: "All accounts" }),
    [accounts, privacyMode]
  );

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, TransactionRecord[]>();
    for (const tx of txResult?.transactions ?? []) {
      const list = groups.get(tx.date) ?? [];
      list.push(tx);
      groups.set(tx.date, list);
    }
    return Array.from(groups.entries());
  }, [txResult]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Cashflow</h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            Record daily income and expenses. Your account balances update right away.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setCatModalOpen(true)} className="btn-secondary rounded-full">
            Categories
          </button>
          <button
            type="button"
            onClick={() => openNewTx("income")}
            disabled={accounts.length === 0}
            className="btn-income rounded-full"
          >
            + Income
          </button>
          <button
            type="button"
            onClick={() => openNewTx("expense")}
            disabled={accounts.length === 0}
            className="btn-expense rounded-full px-5"
          >
            <PlusIcon size={17} />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {txResult && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <SpotlightCard theme={theme} spotlightColor={theme === "dark" ? "#90e0ef" : "#0096c7"} className="rounded-[22px] p-4 sm:p-5">
            <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
              Money In
            </p>
            <p
              className="mt-1.5 text-lg sm:text-xl font-extrabold tabular-nums-idr"
              style={{ color: "var(--status-success)" }}
            >
              <AnimatedIDR value={txResult.summary.totalIncome} privacyMode={privacyMode} />
            </p>
          </SpotlightCard>
          <SpotlightCard theme={theme} spotlightColor="#ef4444" className="rounded-[22px] p-4 sm:p-5">
            <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
              Money Out
            </p>
            <p
              className="mt-1.5 text-lg sm:text-xl font-extrabold tabular-nums-idr"
              style={{ color: "var(--status-danger)" }}
            >
              <AnimatedIDR value={txResult.summary.totalExpense} privacyMode={privacyMode} />
            </p>
          </SpotlightCard>
          <SpotlightCard theme={theme} className="rounded-[22px] p-4 sm:p-5">
            <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
              Net Cashflow
            </p>
            <p
              className="mt-1.5 text-lg sm:text-xl font-extrabold tabular-nums-idr"
              style={{
                color:
                  txResult.summary.netCashflow >= 0
                    ? "var(--status-success)"
                    : "var(--status-danger)",
              }}
            >
              <AnimatedIDR value={txResult.summary.netCashflow} signed privacyMode={privacyMode} />
            </p>
          </SpotlightCard>
          <SpotlightCard theme={theme} className="rounded-[22px] p-4 sm:p-5">
            <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
              Savings Rate
            </p>
            <p className="mt-1.5 text-lg sm:text-xl font-extrabold tabular-nums-idr">
              {txResult.summary.savingsRatePercent}%
            </p>
          </SpotlightCard>
        </section>
      )}

      <section className="surface-card rounded-[22px] p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label htmlFor="filter-month" className="field-label">
              Month
            </label>
            <FintechMonthPicker
              id="filter-month"
              value={monthFilter}
              onChange={setMonthFilter}
            />
          </div>
          <div>
            <label htmlFor="filter-type" className="field-label">
              Transaction type
            </label>
            <FintechSelect
              id="filter-type"
              ariaLabel="Transaction type"
              value={typeFilter}
              onChange={setTypeFilter}
              options={typeOptions}
              searchable={false}
            />
          </div>
          <div>
            <label htmlFor="filter-acc" className="field-label">
              Account
            </label>
            <FintechSelect
              id="filter-acc"
              ariaLabel="Filter by account"
              value={accountFilter}
              onChange={setAccountFilter}
              options={filterAccountOptions}
              searchPlaceholder="Search accounts or banks..."
            />
          </div>
          <div>
            <label htmlFor="filter-search" className="field-label">
              Search notes or categories
            </label>
            <SearchInput
              id="filter-search"
              ariaLabel="Search notes or categories"
              placeholder="Type a keyword..."
              value={search}
              onChange={setSearch}
            />
          </div>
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

      {!loading && groupedByDate.length > 0 && (
        <GsapRevealSection className="space-y-4">
          {groupedByDate.map(([dateKey, items]) => (
            <section key={dateKey} className="surface-card rounded-[22px] overflow-hidden">
              <div
                className="px-5 py-3 flex items-center justify-between gap-2 text-xs font-bold"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <span>{formatDateID(dateKey)}</span>
                <span className="sm:hidden text-[11px] font-medium opacity-75">
                  Swipe left to edit or delete
                </span>
              </div>
              <ul className="soft-divide">
                {items.map((tx) => {
                  const isPositive = tx.type === "income";
                  const isNeutral = tx.type === "transfer" || tx.type === "saving_contribution";
                  const amountColor = isPositive
                    ? "var(--status-success)"
                    : isNeutral
                      ? "var(--text-primary)"
                      : "var(--status-danger)";
                  const parsedNote = parseQrisNote(tx.note);
                  const txTitle = parsedNote.cleanNote || tx.categoryName || TYPE_LABELS[tx.type];
                  return (
                    <li key={tx.id}>
                      <SwipeRow
                        label={`Transaction ${txTitle}`}
                        height="auto"
                        radius={0}
                        actionWidth={74}
                        fullSwipe={false}
                        rowColor="var(--bg-surface)"
                        textColor="var(--text-primary)"
                        actionColor="#c81e1e"
                        drawerColor="#0077b6"
                        actions={[
                          {
                            id: "delete",
                            label: "Delete",
                            color: "#c81e1e",
                            icon: <TrashIcon size={16} />,
                            dismiss: false,
                            onSelect: () => void handleDeleteTx(tx.id),
                          },
                          {
                            id: "edit",
                            label: "Edit",
                            color: "#0077b6",
                            icon: <EditIcon size={16} />,
                            dismiss: false,
                            onSelect: () => openEditTx(tx),
                          },
                        ]}
                        surfaceClassName="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <CategoryAvatar
                            name={tx.categoryName || txTitle}
                            type={tx.type}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm truncate">{txTitle}</span>
                              <StatusChip tone={isPositive ? "success" : isNeutral ? "neutral" : "danger"}>
                                {tx.categoryName || TYPE_LABELS[tx.type]}
                              </StatusChip>
                              {parsedNote.isQris && <QrisChipBadge />}
                            </div>
                            <div
                              className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              <AccountInlineBadge
                                bankName={tx.accountBankName}
                                label={tx.accountName}
                              />
                              {tx.destinationAccountName && (
                                <>
                                  <span aria-hidden="true">-&gt;</span>
                                  <AccountInlineBadge
                                    bankName={tx.destinationBankName || tx.destinationAccountName}
                                    label={tx.destinationAccountName}
                                  />
                                </>
                              )}
                              {tx.adminFee > 0 && (
                                <span>· Fee {formatIDR(tx.adminFee, privacyMode)}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3">
                          <span
                            className="text-base font-extrabold tabular-nums-idr"
                            style={{ color: amountColor }}
                          >
                            {isNeutral
                              ? formatIDR(tx.amount, privacyMode)
                              : formatSignedIDR(isPositive ? tx.amount : -tx.amount, privacyMode)}
                          </span>
                          <div className="hidden sm:flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditTx(tx)}
                              aria-label={`Edit transaction ${txTitle}`}
                              title="Edit transaction"
                              className="btn-icon"
                            >
                              <EditIcon size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTx(tx.id)}
                              aria-label={`Delete transaction ${txTitle}`}
                              title="Delete transaction"
                              className="btn-icon-danger"
                            >
                              <TrashIcon size={16} />
                            </button>
                          </div>
                        </div>
                      </SwipeRow>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </GsapRevealSection>
      )}

      <TransactionSheet
        open={txModalOpen}
        editingTx={editingTx}
        txType={txType}
        onChangeTxType={(t) => {
          setTxType(t);
          if (t === "income") setPaidViaQris(false);
          const first = categories.find((c) => c.type === t);
          setCategoryId(first?.id ?? "");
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
        paidViaQris={paidViaQris}
        onChangePaidViaQris={setPaidViaQris}
        accounts={accounts}
        categories={filteredCategories}
        saving={saving}
        formError={formError}
        onClose={() => setTxModalOpen(false)}
        onSubmit={handleSaveTx}
      />

      <Modal
        open={catModalOpen}
        title="Add Custom Category"
        description="Essential expense categories feed directly into your emergency fund target."
        onClose={() => setCatModalOpen(false)}
      >
        <form onSubmit={handleAddCategory} className="space-y-4">
          <div>
            <label htmlFor="cat-name" className="field-label">
              Category name
            </label>
            <input
              id="cat-name"
              type="text"
              required
              placeholder="e.g. Childcare or Freelance"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="control-input"
            />
          </div>
          <div>
            <span className="field-label">Category type</span>
            <SegmentedControl
              layoutId="cat-type-tab"
              value={catType}
              onChange={setCatType}
              options={[
                { value: "expense", label: "Expense", tone: "expense" },
                { value: "income", label: "Income", tone: "income" },
              ]}
            />
          </div>
          {catType === "expense" && (
            <div
              className="flex items-center justify-between gap-3 rounded-[13px] px-3.5 py-2.5"
              style={{
                backgroundColor: "var(--bg-input)",
                border: "1px solid var(--border-input)",
                boxShadow: "var(--shadow-input)",
              }}
            >
              <label htmlFor="cat-essential-switch" className="cursor-pointer">
                <p className="text-[13.5px] font-semibold">Essential expense</p>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                  Included in your automatic emergency fund estimate
                </p>
              </label>
              <FintechSwitch
                id="cat-essential-switch"
                checked={catEssential}
                onChange={setCatEssential}
                ariaLabel="Mark as essential expense"
              />
            </div>
          )}
          <div
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setCatModalOpen(false)} className="btn-secondary rounded-full px-5">
              Close
            </button>
            <button type="submit" disabled={catSaving} className="btn-primary rounded-full px-6">
              {catSaving ? "Saving..." : "Add category"}
            </button>
          </div>
        </form>
      </Modal>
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
