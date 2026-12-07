"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { formatIDR, getTodayISO } from "@/src/lib/format/currency";
import type { AccountRecord, AccountRole } from "@/src/modules/accounts/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { AnimatedIDR, GsapRevealSection } from "@/src/components/motion/GsapPrimitives";
import { ArchiveIcon, EditIcon, PlusIcon, TransferIcon } from "@/src/components/ui/Icons";
import { BANK_CATALOG, BankLogoMark, type BankCatalogEntry } from "@/src/components/ui/BankLogos";
import { BankMonogramBadge } from "@/src/components/ui/CategoryAvatar";
import {
  FintechDatePicker,
  FintechSelect,
  FintechSwitch,
  IDRInput,
  buildAccountOptions,
} from "@/src/components/ui/FormControls";
import {
  CopyAccountNumber,
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Modal,
  StatusChip,
} from "@/src/components/ui/Primitives";

const ROLE_LABELS: Record<AccountRole, string> = {
  operational: "Operasional / Gaji",
  savings: "Tabungan Khusus",
  emergency: "Dana Darurat",
  ewallet: "E-Wallet",
  debt_payment: "Bayar Hutang",
  investment: "Investasi",
  cash: "Kas Tunai",
};

const BANK_GROUP_LABELS = [
  { key: "all" as const, label: "Semua" },
  { key: "bank" as const, label: "Bank" },
  { key: "digital" as const, label: "Bank Digital" },
  { key: "ewallet" as const, label: "E-Wallet & QRIS" },
];

const TRANSFER_PRESETS = [100_000, 250_000, 500_000, 1_000_000];

export default function AccountsPage() {
  const { privacyMode } = useAppPreferences();
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AccountRecord | null>(null);
  const [name, setName] = useState("");
  const [bankName, setBankName] = useState("BCA");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [role, setRole] = useState<AccountRole>("operational");
  const [initialBalance, setInitialBalance] = useState("0");
  const [color, setColor] = useState("#0066AE");
  const [bankGroupFilter, setBankGroupFilter] = useState<"all" | "bank" | "digital" | "ewallet">("all");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [transferOpen, setTransferOpen] = useState(false);
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [tfAmount, setTfAmount] = useState("");
  const [tfFee, setTfFee] = useState("0");
  const [tfDate, setTfDate] = useState(getTodayISO());
  const [tfNote, setTfNote] = useState("");
  const [tfError, setTfError] = useState<string | null>(null);
  const [tfSaving, setTfSaving] = useState(false);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ accounts: AccountRecord[] }>(
        `/api/accounts?includeArchived=${includeArchived ? "true" : "false"}`
      );
      setAccounts(data.accounts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat daftar rekening.");
    } finally {
      setLoading(false);
    }
  }, [includeArchived]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const activeAccounts = accounts.filter((a) => !a.isArchived);
  const totalBalance = activeAccounts.reduce((s, a) => s + a.currentBalance, 0);

  function openCreate() {
    setEditing(null);
    setName("");
    setBankName("BCA");
    setAccountNumber("");
    setAccountHolder("");
    setRole("operational");
    setInitialBalance("0");
    setColor("#0066AE");
    setBankGroupFilter("all");
    setFormError(null);
    setFormOpen(true);
  }

  function handleSelectBankPreset(entry: BankCatalogEntry) {
    setBankName(entry.name);
    setColor(entry.brandColor);
    if (!editing) {
      setRole(entry.defaultRole);
    }
  }

  function openEdit(acc: AccountRecord) {
    setEditing(acc);
    setName(acc.name);
    setBankName(acc.bankName);
    setAccountNumber(acc.accountNumber);
    setAccountHolder(acc.accountHolder);
    setRole(acc.role);
    setInitialBalance(String(acc.initialBalance));
    setColor(acc.color);
    setFormError(null);
    setFormOpen(true);
  }

  function openTransfer() {
    setFromId(activeAccounts[0]?.id ?? "");
    setToId(activeAccounts[1]?.id ?? "");
    setTfAmount("");
    setTfFee("0");
    setTfDate(getTodayISO());
    setTfNote("");
    setTfError(null);
    setTransferOpen(true);
  }

  async function handleSaveAccount(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        name,
        bankName,
        accountNumber,
        accountHolder,
        role,
        initialBalance: Math.max(0, Math.round(Number(initialBalance) || 0)),
        color,
      };
      if (editing) {
        await apiRequest(`/api/accounts/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/api/accounts", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      setFormOpen(false);
      await loadAccounts();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan rekening.");
    } finally {
      setSaving(false);
    }
  }

  async function handleArchiveToggle(acc: AccountRecord) {
    setError(null);
    try {
      await apiRequest(`/api/accounts/${acc.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isArchived: !acc.isArchived }),
      });
      await loadAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status arsip.");
    }
  }

  async function handleTransferSubmit(e: FormEvent) {
    e.preventDefault();
    setTfError(null);
    setTfSaving(true);
    try {
      await apiRequest("/api/accounts/transfer", {
        method: "POST",
        body: JSON.stringify({
          fromAccountId: fromId,
          toAccountId: toId,
          amount: Math.round(Number(tfAmount) || 0),
          adminFee: Math.max(0, Math.round(Number(tfFee) || 0)),
          date: tfDate,
          note: tfNote,
        }),
      });
      setTransferOpen(false);
      await loadAccounts();
    } catch (err) {
      setTfError(err instanceof Error ? err.message : "Transfer gagal diproses.");
    } finally {
      setTfSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Rekening Kamu</h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            Kumpulin semua bank, e-wallet, dan rekening tabungan 1-ke-1 biar gampang disalin pas transfer.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {activeAccounts.length >= 2 && (
            <button type="button" onClick={openTransfer} className="btn-secondary rounded-full">
              <TransferIcon size={17} />
              <span>Transfer Saldo</span>
            </button>
          )}
          <button type="button" onClick={openCreate} className="btn-primary rounded-full px-5">
            <PlusIcon size={17} />
            <span>Tambah Rekening</span>
          </button>
        </div>
      </div>

      <section className="hero-emerald-card rounded-[26px] p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-white/85">Total Saldo Rekening Aktif</p>
            <p className="mt-1 text-3xl sm:text-4xl font-extrabold tabular-nums-idr tracking-tight">
              <AnimatedIDR value={totalBalance} privacyMode={privacyMode} />
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="hero-glass-tile rounded-full px-3 py-1 text-xs font-semibold text-white">
              {activeAccounts.length} rekening aktif
            </span>
            <div
              onClick={() => setIncludeArchived((v) => !v)}
              className="hero-glass-tile cursor-pointer inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold text-white"
            >
              <span>Tampilkan arsip</span>
              <div onClick={(e) => e.stopPropagation()}>
                <FintechSwitch
                  size="sm"
                  checked={includeArchived}
                  onChange={setIncludeArchived}
                  ariaLabel="Tampilkan rekening arsip"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {error && <ErrorPanel message={error} onRetry={loadAccounts} />}
      {loading && <LoadingPanel label="Lagi muat daftar rekening kamu..." />}

      {!loading && !error && accounts.length === 0 && (
        <EmptyState
          title="Belum ada rekening nih"
          description="Tambah dulu rekening gaji dan rekening tabungan terpisah kamu biar cashflow dan Payday Checklist bisa langsung jalan."
          actionLabel="Tambah Rekening Pertama"
          onAction={openCreate}
        />
      )}

      {!loading && accounts.length > 0 && (
        <GsapRevealSection>
          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {accounts.map((acc) => (
            <article
              key={acc.id}
              className="surface-card rounded-[22px] p-5 sm:p-6 flex flex-col justify-between gap-4"
              style={{ opacity: acc.isArchived ? 0.72 : 1 }}
            >
              <div>
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <BankMonogramBadge bankName={acc.bankName} color={acc.color} />
                    <div className="min-w-0">
                      <h2 className="text-base font-bold truncate">{acc.name}</h2>
                      <p className="text-xs mt-0.5 truncate" style={{ color: "var(--text-secondary)" }}>
                        {acc.bankName}
                        {acc.accountHolder ? ` · a.n. ${acc.accountHolder}` : ""}
                      </p>
                    </div>
                  </div>
                  <StatusChip tone={acc.isArchived ? "neutral" : "success"}>
                    {acc.isArchived ? "Diarsipkan" : ROLE_LABELS[acc.role]}
                  </StatusChip>
                </div>

                <p className="mt-5 text-[1.6rem] font-extrabold tabular-nums-idr tracking-tight">
                  {formatIDR(acc.currentBalance, privacyMode)}
                </p>

                <div
                  className="mt-4 rounded-2xl px-3.5 py-2.5"
                  style={{ backgroundColor: "var(--bg-subtle)" }}
                >
                  <CopyAccountNumber accountNumber={acc.accountNumber} bankName={acc.bankName} compact />
                </div>

                {acc.linkedSavingsGoalName && (
                  <p
                    className="mt-3 text-xs font-semibold rounded-xl px-3 py-2"
                    style={{
                      backgroundColor: "var(--brand-tint)",
                      color: "var(--brand-text-on-tint)",
                    }}
                  >
                    Khusus 1-ke-1 buat: {acc.linkedSavingsGoalName}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  {acc.isArchived ? "Status nonaktif" : "Aktif di arus kas"}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(acc)}
                    aria-label={`Ubah rekening ${acc.name}`}
                    title="Ubah rekening"
                    className="btn-icon"
                  >
                    <EditIcon size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleArchiveToggle(acc)}
                    aria-label={`${acc.isArchived ? "Aktifkan" : "Arsipkan"} rekening ${acc.name}`}
                    title={acc.isArchived ? "Aktifkan rekening" : "Arsipkan rekening"}
                    className="btn-icon"
                  >
                    <ArchiveIcon size={16} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
        </GsapRevealSection>
      )}

      <Modal
        open={formOpen}
        title={editing ? "Edit Rekening" : "Tambah Rekening Baru"}
        description="Nomor rekening disimpan cuma buat catatan dan salin cepat pas kamu transfer."
        onClose={() => setFormOpen(false)}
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
        <form onSubmit={handleSaveAccount} className="space-y-4">
          <div>
            <label htmlFor="acc-name" className="block text-sm font-semibold mb-1">
              Label rekening
            </label>
            <input
              id="acc-name"
              type="text"
              required
              placeholder="Contoh: BCA Gaji atau Jago Dana Darurat"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="control-input"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">Pilih Bank, E-Wallet, atau QRIS</span>
              <BankLogoMark bankName={bankName} fallbackColor={color} size="xs" />
            </div>

            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter jenis bank">
              {BANK_GROUP_LABELS.map((grp) => {
                const active = bankGroupFilter === grp.key;
                return (
                  <button
                    key={grp.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setBankGroupFilter(grp.key)}
                    className="rounded-full px-3 py-1 text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor: active ? "var(--brand-primary)" : "var(--bg-subtle)",
                      color: active ? "var(--brand-btn-text)" : "var(--text-secondary)",
                    }}
                  >
                    {grp.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-44 overflow-y-auto thin-scroll p-1" data-lenis-prevent>
              {BANK_CATALOG.filter(
                (entry) => bankGroupFilter === "all" || entry.group === bankGroupFilter
              ).map((entry) => {
                const selected = bankName.trim().toLowerCase() === entry.name.toLowerCase();
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectBankPreset(entry)}
                    className="flex flex-col items-center gap-1 rounded-[14px] p-2 text-center transition-colors"
                    style={{
                      backgroundColor: selected ? "var(--brand-tint)" : "var(--bg-subtle)",
                      outline: selected ? "2px solid var(--brand-primary)" : "none",
                      outlineOffset: "-2px",
                    }}
                  >
                    <BankLogoMark bankName={entry.name} size="sm" />
                    <span className="text-[11px] font-semibold leading-tight truncate w-full">
                      {entry.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="acc-bank" className="field-label">
                Nama Bank / E-Wallet
              </label>
              <input
                id="acc-bank"
                required
                placeholder="Atau ketik nama bank lain"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="control-input"
              />
            </div>
            <div>
              <label htmlFor="acc-role" className="field-label">
                Peran rekening
              </label>
              <FintechSelect
                id="acc-role"
                ariaLabel="Peran rekening"
                value={role}
                onChange={(v) => setRole(v as AccountRole)}
                searchable={false}
                options={(Object.entries(ROLE_LABELS) as Array<[AccountRole, string]>).map(
                  ([k, label]) => ({
                    value: k,
                    label,
                  })
                )}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="acc-number" className="field-label">
                Nomor rekening{" "}
                {role === "cash" || bankName.trim().toLowerCase() === "qris"
                  ? "(opsional)"
                  : "(wajib)"}
              </label>
              <input
                id="acc-number"
                type="text"
                required={role !== "cash" && bankName.trim().toLowerCase() !== "qris"}
                placeholder="Mis. 8820123456"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="control-input font-mono-account"
              />
            </div>
            <div>
              <label htmlFor="acc-holder" className="field-label">
                Atas nama (opsional)
              </label>
              <input
                id="acc-holder"
                type="text"
                placeholder="Nama pemilik rekening"
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                className="control-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="acc-balance" className="field-label">
                Saldo awal (IDR)
              </label>
              <IDRInput
                id="acc-balance"
                value={initialBalance}
                onChange={setInitialBalance}
                placeholder="0"
              />
            </div>
            <div>
              <label htmlFor="acc-color" className="field-label">
                Warna penanda
              </label>
              <input
                id="acc-color"
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="control-input h-[44px] p-1"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary rounded-full">
              Batal
            </button>
            <button type="submit" disabled={saving} className="btn-primary rounded-full px-6">
              {saving ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Simpan Rekening"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={transferOpen}
        title="Transfer Antar Rekening"
        description="Pindahin saldo antar rekening kamu tanpa bikin pemasukan atau pengeluaran jadi dobel."
        onClose={() => setTransferOpen(false)}
      >
        {tfError && (
          <div
            role="alert"
            className="mb-4 rounded-lg p-3 text-sm"
            style={{ backgroundColor: "var(--status-danger-bg)", color: "var(--status-danger)" }}
          >
            {tfError}
          </div>
        )}
        <form onSubmit={handleTransferSubmit} className="space-y-4">
          {(() => {
            const fromAcc = activeAccounts.find((a) => a.id === fromId);
            const toAcc = activeAccounts.find((a) => a.id === toId);
            if (!fromAcc && !toAcc) return null;
            return (
              <div
                className="flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-semibold"
                style={{ backgroundColor: "var(--bg-subtle)" }}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  {fromAcc && <BankLogoMark bankName={fromAcc.bankName} size="xs" />}
                  <span className="truncate">{fromAcc?.name ?? "Sumber"}</span>
                </span>
                <span style={{ color: "var(--text-secondary)" }} aria-hidden="true">
                  -&gt;
                </span>
                <span className="inline-flex items-center gap-2 min-w-0">
                  {toAcc && <BankLogoMark bankName={toAcc.bankName} size="xs" />}
                  <span className="truncate">{toAcc?.name ?? "Tujuan"}</span>
                </span>
              </div>
            );
          })()}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="tf-from" className="field-label">
                Dari rekening
              </label>
              <FintechSelect
                id="tf-from"
                ariaLabel="Dari rekening"
                value={fromId}
                onChange={setFromId}
                options={buildAccountOptions(activeAccounts, { privacyMode })}
                searchPlaceholder="Cari rekening sumber..."
              />
            </div>
            <div>
              <label htmlFor="tf-to" className="field-label">
                Ke rekening tujuan
              </label>
              <FintechSelect
                id="tf-to"
                ariaLabel="Ke rekening tujuan"
                value={toId}
                onChange={setToId}
                options={buildAccountOptions(activeAccounts, { privacyMode })}
                searchPlaceholder="Cari rekening tujuan..."
              />
            </div>
          </div>

          <div>
            <label htmlFor="tf-amount" className="field-label">
              Nominal transfer (IDR)
            </label>
            <IDRInput
              id="tf-amount"
              variant="hero"
              required
              placeholder="500.000"
              value={tfAmount}
              onChange={setTfAmount}
              quickAmounts={TRANSFER_PRESETS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="tf-fee" className="field-label">
                Biaya admin (opsional)
              </label>
              <IDRInput
                id="tf-fee"
                value={tfFee}
                onChange={setTfFee}
                placeholder="0"
              />
            </div>
            <div>
              <label htmlFor="tf-date" className="field-label">
                Tanggal transfer
              </label>
              <FintechDatePicker
                id="tf-date"
                ariaLabel="Tanggal transfer"
                value={tfDate}
                onChange={setTfDate}
              />
            </div>
          </div>

          <div>
            <label htmlFor="tf-note" className="field-label">
              Catatan
            </label>
            <input
              id="tf-note"
              type="text"
              placeholder="Mis. Pindah dana ke rekening tabungan"
              value={tfNote}
              onChange={(e) => setTfNote(e.target.value)}
              className="control-input"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTransferOpen(false)} className="btn-secondary rounded-full">
              Batal
            </button>
            <button type="submit" disabled={tfSaving} className="btn-primary rounded-full px-6">
              {tfSaving ? "Memproses..." : "Catat Transfer"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
