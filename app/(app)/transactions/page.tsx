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
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  EditIcon,
  PlusIcon,
  TrashIcon,
} from "@/src/components/ui/Icons";
import { AccountInlineBadge, BankLogoMark, QrisChipBadge } from "@/src/components/ui/BankLogos";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import {
  FintechDatePicker,
  FintechMonthPicker,
  FintechSelect,
  FintechSwitch,
  IDRInput,
  SearchInput,
  SegmentedControl,
  buildAccountOptions,
  buildCategoryOptions,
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
  income: "Uang Masuk",
  expense: "Uang Keluar",
  transfer: "Transfer",
  debt_payment: "Bayar Hutang",
  saving_contribution: "Setor Tabungan",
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
      setError(err instanceof Error ? err.message : "Gagal memuat transaksi.");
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
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan transaksi.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTx(txId: string) {
    if (!window.confirm("Hapus transaksi ini? Saldo rekening terkait akan dikembalikan otomatis.")) {
      return;
    }
    try {
      await apiRequest(`/api/transactions/${txId}`, { method: "DELETE" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus transaksi.");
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
      { value: "", label: "Semua jenis", description: "Tampilkan seluruh arus kas" },
      ...(Object.entries(TYPE_LABELS) as Array<[TransactionType, string]>).map(([k, label]) => ({
        value: k,
        label,
        leading: <CategoryAvatar name={label} type={k} size="xs" />,
      })),
    ],
    []
  );

  const filterAccountOptions = useMemo(
    () => buildAccountOptions(accounts, { privacyMode, includeAllLabel: "Semua rekening" }),
    [accounts, privacyMode]
  );

  const txAccountOptions = useMemo(
    () => buildAccountOptions(accounts, { privacyMode }),
    [accounts, privacyMode]
  );

  const txCategoryOptions = useMemo(
    () => buildCategoryOptions(filteredCategories, { includeEmptyLabel: "Tanpa kategori" }),
    [filteredCategories]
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
            Catat uang masuk dan keluar harian, saldo rekening kamu langsung ke-update otomatis.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setCatModalOpen(true)} className="btn-secondary rounded-full">
            Kategori
          </button>
          <button
            type="button"
            onClick={() => openNewTx("income")}
            disabled={accounts.length === 0}
            className="btn-income rounded-full"
          >
            + Uang Masuk
          </button>
          <button
            type="button"
            onClick={() => openNewTx("expense")}
            disabled={accounts.length === 0}
            className="btn-expense rounded-full px-5"
          >
            <PlusIcon size={17} />
            <span>Catat Pengeluaran</span>
          </button>
        </div>
      </div>

      {txResult && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <SpotlightCard theme={theme} spotlightColor="#10b981" className="rounded-[22px] p-4 sm:p-5">
            <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
              Uang Masuk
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
              Uang Keluar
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
              Selisih Bersih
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
              Rasio Tabungan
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
              Periode bulan
            </label>
            <FintechMonthPicker
              id="filter-month"
              value={monthFilter}
              onChange={setMonthFilter}
            />
          </div>
          <div>
            <label htmlFor="filter-type" className="field-label">
              Jenis transaksi
            </label>
            <FintechSelect
              id="filter-type"
              ariaLabel="Jenis transaksi"
              value={typeFilter}
              onChange={setTypeFilter}
              options={typeOptions}
              searchable={false}
            />
          </div>
          <div>
            <label htmlFor="filter-acc" className="field-label">
              Rekening
            </label>
            <FintechSelect
              id="filter-acc"
              ariaLabel="Filter rekening"
              value={accountFilter}
              onChange={setAccountFilter}
              options={filterAccountOptions}
              searchPlaceholder="Cari rekening atau bank..."
            />
          </div>
          <div>
            <label htmlFor="filter-search" className="field-label">
              Cari catatan atau kategori
            </label>
            <SearchInput
              id="filter-search"
              ariaLabel="Cari catatan atau kategori"
              placeholder="Ketik kata kunci..."
              value={search}
              onChange={setSearch}
            />
          </div>
        </div>
      </section>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Lagi muat riwayat cashflow..." />}

      {!loading && accounts.length === 0 && (
        <EmptyState
          title="Tambah rekening dulu sebelum catat transaksi"
          description="Buka menu Rekening buat daftar minimal 1 rekening bank, e-wallet, atau kas tunai kamu."
        />
      )}

      {!loading && accounts.length > 0 && groupedByDate.length === 0 && (
        <EmptyState
          title="Belum ada transaksi di filter ini"
          description="Catat pemasukan atau pengeluaran pertama bulan ini biar cashflow, budget, dan analitik mulai jalan."
          actionLabel="Catat Transaksi Pertama"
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
                  Geser kiri untuk edit/hapus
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
                        label={`Transaksi ${txTitle}`}
                        height="auto"
                        radius={0}
                        actionWidth={74}
                        fullSwipe={false}
                        rowColor="var(--bg-surface)"
                        textColor="var(--text-primary)"
                        actionColor="#dc2626"
                        drawerColor="#2563eb"
                        actions={[
                          {
                            id: "delete",
                            label: "Hapus",
                            color: "#dc2626",
                            icon: <TrashIcon size={16} />,
                            dismiss: false,
                            onSelect: () => void handleDeleteTx(tx.id),
                          },
                          {
                            id: "edit",
                            label: "Edit",
                            color: "#2563eb",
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
                                <span>· Biaya admin {formatIDR(tx.adminFee, privacyMode)}</span>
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
                              aria-label={`Edit transaksi ${txTitle}`}
                              title="Edit transaksi"
                              className="btn-icon"
                            >
                              <EditIcon size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTx(tx.id)}
                              aria-label={`Hapus transaksi ${txTitle}`}
                              title="Hapus transaksi"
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

      <Modal
        open={txModalOpen}
        title={editingTx ? "Edit Transaksi" : "Catat Transaksi"}
        description="Saldo rekening langsung ke-update begitu kamu simpan."
        onClose={() => setTxModalOpen(false)}
      >
        {formError && (
          <div
            role="alert"
            className="mb-4 rounded-lg p-3 text-sm"
            style={{ backgroundColor: "var(--status-danger-bg)", color: "var(--status-danger)" }}
          >
            {formError}
          </div>
        )}
        <form onSubmit={handleSaveTx} className="space-y-4">
          {!editingTx && (
            <SegmentedControl
              layoutId="tx-type-tab"
              value={txType}
              onChange={(t) => {
                setTxType(t);
                if (t === "income") setPaidViaQris(false);
                const first = categories.find((c) => c.type === t);
                setCategoryId(first?.id ?? "");
              }}
              options={[
                {
                  value: "expense",
                  label: "Uang Keluar",
                  tone: "expense",
                  icon: <ArrowUpRightIcon size={16} />,
                },
                {
                  value: "income",
                  label: "Uang Masuk",
                  tone: "income",
                  icon: <ArrowDownLeftIcon size={16} />,
                },
              ]}
            />
          )}

          <div>
            <label htmlFor="tx-amount" className="field-label">
              Nominal (IDR)
            </label>
            <IDRInput
              id="tx-amount"
              variant="hero"
              tone={txType}
              required
              placeholder="150.000"
              value={amount}
              onChange={setAmount}
              quickAmounts={[50_000, 100_000, 500_000]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="tx-account" className="field-label">
                Rekening
              </label>
              <FintechSelect
                id="tx-account"
                ariaLabel="Pilih rekening"
                value={accountId}
                onChange={setAccountId}
                options={txAccountOptions}
                searchPlaceholder="Cari rekening atau bank..."
              />
            </div>
            <div>
              <label htmlFor="tx-date" className="field-label">
                Tanggal
              </label>
              <FintechDatePicker
                id="tx-date"
                ariaLabel="Tanggal transaksi"
                value={date}
                onChange={setDate}
              />
            </div>
          </div>

          <div>
            <label htmlFor="tx-cat" className="field-label">
              Kategori
            </label>
            <FintechSelect
              id="tx-cat"
              ariaLabel="Pilih kategori"
              value={categoryId}
              onChange={setCategoryId}
              options={txCategoryOptions}
              searchPlaceholder="Cari kategori..."
            />
          </div>

          <div>
            <label htmlFor="tx-note" className="field-label">
              Catatan singkat
            </label>
            <input
              id="tx-note"
              type="text"
              placeholder="Mis. Belanja dapur atau Gaji bulan Desember"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="control-input"
            />
          </div>

          {txType === "expense" && (
            <div
              onClick={() => setPaidViaQris((v) => !v)}
              className="w-full cursor-pointer flex items-center justify-between gap-3 rounded-[13px] px-3.5 py-2.5 transition-colors"
              style={{
                backgroundColor: paidViaQris ? "var(--status-danger-bg)" : "var(--bg-input)",
                border: paidViaQris
                  ? "1px solid var(--expense-solid)"
                  : "1px solid var(--border-input)",
                boxShadow: "var(--shadow-input)",
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <BankLogoMark bankName="QRIS" size="xs" />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold leading-tight">Bayar via QRIS</p>
                  <p className="text-xs mt-0.5 truncate" style={{ color: "var(--text-secondary)" }}>
                    Tampilkan badge QRIS pada riwayat cashflow
                  </p>
                </div>
              </div>
              <div onClick={(e) => e.stopPropagation()}>
                <FintechSwitch
                  checked={paidViaQris}
                  onChange={setPaidViaQris}
                  ariaLabel="Tandai bayar via QRIS"
                />
              </div>
            </div>
          )}

          <div
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setTxModalOpen(false)} className="btn-secondary rounded-full px-5">
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`${txType === "expense" ? "btn-expense" : "btn-primary"} rounded-full px-6`}
            >
              {saving
                ? "Menyimpan..."
                : editingTx
                  ? "Simpan Perubahan"
                  : txType === "expense"
                    ? "Simpan Pengeluaran"
                    : "Simpan Pemasukan"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={catModalOpen}
        title="Tambah Kategori Sendiri"
        description="Kategori pengeluaran wajib dipakai otomatis buat hitung target Dana Darurat kamu."
        onClose={() => setCatModalOpen(false)}
      >
        <form onSubmit={handleAddCategory} className="space-y-4">
          <div>
            <label htmlFor="cat-name" className="field-label">
              Nama kategori
            </label>
            <input
              id="cat-name"
              type="text"
              required
              placeholder="Mis. Susu Anak atau Proyek Sampingan"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="control-input"
            />
          </div>
          <div>
            <span className="field-label">Tipe kategori</span>
            <SegmentedControl
              layoutId="cat-type-tab"
              value={catType}
              onChange={setCatType}
              options={[
                { value: "expense", label: "Pengeluaran", tone: "expense" },
                { value: "income", label: "Pemasukan", tone: "income" },
              ]}
            />
          </div>
          {catType === "expense" && (
            <div
              onClick={() => setCatEssential((v) => !v)}
              className="cursor-pointer flex items-center justify-between gap-3 rounded-[13px] px-3.5 py-2.5"
              style={{
                backgroundColor: "var(--bg-input)",
                border: "1px solid var(--border-input)",
                boxShadow: "var(--shadow-input)",
              }}
            >
              <div>
                <p className="text-[13.5px] font-semibold">Pengeluaran wajib</p>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                  Masuk ke perhitungan target Dana Darurat otomatis
                </p>
              </div>
              <div onClick={(e) => e.stopPropagation()}>
                <FintechSwitch
                  checked={catEssential}
                  onChange={setCatEssential}
                  ariaLabel="Tandai pengeluaran wajib"
                />
              </div>
            </div>
          )}
          <div
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setCatModalOpen(false)} className="btn-secondary rounded-full px-5">
              Tutup
            </button>
            <button type="submit" disabled={catSaving} className="btn-primary rounded-full px-6">
              {catSaving ? "Menyimpan..." : "Tambah Kategori"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense fallback={<LoadingPanel label="Memuat halaman transaksi..." />}>
      <TransactionsContent />
    </Suspense>
  );
}
