"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { formatDateID, formatIDR, getTodayISO } from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { DueReminderItem, RecurringRuleRecord } from "@/src/modules/recurring/service";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { GsapRevealSection } from "@/src/components/motion/GsapPrimitives";
import { PlusIcon, TrashIcon } from "@/src/components/ui/Icons";
import { AccountInlineBadge } from "@/src/components/ui/BankLogos";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import {
  FintechDatePicker,
  FintechSelect,
  FintechSwitch,
  IDRInput,
  SegmentedControl,
  buildAccountOptions,
  buildCategoryOptions,
} from "@/src/components/ui/FormControls";
import {
  CopyAccountNumber,
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Modal,
  StatusChip,
} from "@/src/components/ui/Primitives";

const FREQ_LABELS = {
  weekly: "Mingguan",
  monthly: "Bulanan",
  yearly: "Tahunan",
};

export default function RecurringPage() {
  const { privacyMode } = useAppPreferences();
  const [rules, setRules] = useState<RecurringRuleRecord[]>([]);
  const [reminders, setReminders] = useState<DueReminderItem[]>([]);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<"income" | "expense">("expense");
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [frequency, setFrequency] = useState<"weekly" | "monthly" | "yearly">("monthly");
  const [nextRunDate, setNextRunDate] = useState(getTodayISO());
  const [autoPost, setAutoPost] = useState(false);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [recRes, accRes, catRes] = await Promise.all([
        apiRequest<{ rules: RecurringRuleRecord[]; reminders: DueReminderItem[] }>("/api/recurring"),
        apiRequest<{ accounts: AccountRecord[] }>("/api/accounts"),
        apiRequest<{ categories: CategoryRecord[] }>("/api/categories"),
      ]);
      setRules(recRes.rules);
      setReminders(recRes.reminders);
      setAccounts(accRes.accounts);
      setCategories(catRes.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat jadwal berulang.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openCreate() {
    setTitle("");
    setType("expense");
    setAmount("");
    setAccountId(accounts[0]?.id ?? "");
    const firstCat = categories.find((c) => c.type === "expense");
    setCategoryId(firstCat?.id ?? "");
    setFrequency("monthly");
    setNextRunDate(getTodayISO());
    setAutoPost(false);
    setNote("");
    setFormOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest("/api/recurring", {
        method: "POST",
        body: JSON.stringify({
          title,
          type,
          amount: Math.round(Number(amount) || 0),
          accountId,
          categoryId: categoryId || null,
          frequency,
          nextRunDate,
          autoPost,
          note,
        }),
      });
      setFormOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat jadwal berulang.");
    } finally {
      setSaving(false);
    }
  }

  async function handleExecuteRule(ruleId: string, ruleTitle: string) {
    setNotice(null);
    try {
      const res = await apiRequest<{ nextRunDate: string }>(`/api/recurring/${ruleId}/execute`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setNotice(
        `"${ruleTitle}" sudah dicatat ke cashflow. Jadwal berikutnya: ${formatDateID(res.nextRunDate)}.`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengeksekusi jadwal.");
    }
  }

  async function handleDeleteRule(ruleId: string) {
    if (!window.confirm("Hapus jadwal transaksi berulang ini?")) return;
    await apiRequest(`/api/recurring/${ruleId}`, { method: "DELETE" });
    await loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tagihan Rutin &amp; Pengingat</h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            Pantau tagihan rutin dan cicilan dalam 7 hari ke depan biar gak kena denda telat bayar.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          disabled={accounts.length === 0}
          className="btn-primary rounded-full px-5"
        >
          <PlusIcon size={17} />
          <span>Tambah Jadwal</span>
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl p-3.5 text-sm font-medium"
          style={{ backgroundColor: "var(--status-success-bg)", color: "var(--status-success)" }}
        >
          {notice}
        </div>
      )}

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Lagi cek pengingat tagihan kamu..." />}

      {!loading && (
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-bold">Tagihan 7 Hari ke Depan</h2>
            {reminders.length === 0 ? (
              <div className="surface-card rounded-[22px] p-5 text-sm" style={{ color: "var(--text-secondary)" }}>
                Aman, belum ada tagihan atau cicilan yang jatuh tempo dalam 7 hari ke depan.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {reminders.map((rem) => {
                  const tone =
                    rem.urgency === "overdue" || rem.urgency === "today"
                      ? "danger"
                      : rem.urgency === "h1" || rem.urgency === "h3"
                        ? "warning"
                        : "neutral";
                  return (
                    <article key={rem.id} className="surface-card rounded-[22px] p-5 space-y-3.5">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <CategoryAvatar
                            name={rem.title}
                            type={rem.source === "debt" ? "debt_payment" : "expense"}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <h3 className="font-bold text-sm truncate">{rem.title}</h3>
                            <div
                              className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {rem.paymentBankName && (
                                <AccountInlineBadge
                                  bankName={rem.paymentBankName}
                                  label={rem.paymentBankName}
                                />
                              )}
                              <span>
                                {rem.paymentBankName ? "· " : ""}
                                Jatuh tempo: {formatDateID(rem.dueDate)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <StatusChip tone={tone}>{rem.urgencyLabel}</StatusChip>
                      </div>

                      <p
                        className="text-xl font-extrabold tabular-nums-idr"
                        style={{ color: "var(--status-danger)" }}
                      >
                        -{formatIDR(rem.amount, privacyMode)}
                      </p>

                      {rem.paymentAccountNumber && (
                        <div
                          className="rounded-2xl px-3.5 py-2.5"
                          style={{ backgroundColor: "var(--bg-subtle)" }}
                        >
                          <CopyAccountNumber
                            accountNumber={rem.paymentAccountNumber}
                            bankName={rem.paymentBankName}
                          />
                        </div>
                      )}

                      <div className="flex justify-end">
                        {rem.source === "recurring" ? (
                          <button
                            type="button"
                            onClick={() => handleExecuteRule(rem.sourceId, rem.title)}
                            className="btn-primary rounded-full px-4 text-xs min-h-[40px]"
                          >
                            Catat Sekarang
                          </button>
                        ) : (
                          <Link href="/debts" className="btn-primary rounded-full px-4 text-xs min-h-[40px]">
                            Bayar di Halaman Cicilan
                          </Link>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <GsapRevealSection className="space-y-3">
            <h2 className="text-lg font-bold">Daftar Jadwal Rutin</h2>
            {rules.length === 0 ? (
              <EmptyState
                title="Belum ada jadwal transaksi rutin"
                description="Simpan gaji bulanan, listrik, WiFi, kos, atau langganan biar tinggal 1 klik pas waktunya tiba."
                actionLabel={accounts.length > 0 ? "Buat Jadwal Pertama" : undefined}
                onAction={accounts.length > 0 ? openCreate : undefined}
              />
            ) : (
              <div className="surface-card rounded-[22px] overflow-hidden">
                <ul className="soft-divide">
                  {rules.map((r) => (
                    <li
                      key={r.id}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CategoryAvatar
                          name={r.categoryName || r.title}
                          type={r.type}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm truncate">{r.title}</span>
                            <StatusChip tone={r.type === "income" ? "success" : "danger"}>
                              {FREQ_LABELS[r.frequency]}
                            </StatusChip>
                          </div>
                          <div
                            className="mt-1 flex flex-wrap items-center gap-1.5 text-xs"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            <AccountInlineBadge
                              bankName={r.accountBankName}
                              label={r.accountName}
                            />
                            <span>· Berikutnya: {formatDateID(r.nextRunDate)}</span>
                            {r.categoryName && <span>· {r.categoryName}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-2">
                        <span
                          className="font-extrabold tabular-nums-idr text-sm mr-1"
                          style={{
                            color:
                              r.type === "income"
                                ? "var(--status-success)"
                                : "var(--status-danger)",
                          }}
                        >
                          {r.type === "income" ? "+" : "-"}
                          {formatIDR(r.amount, privacyMode)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleExecuteRule(r.id, r.title)}
                          className="btn-secondary min-h-[38px] rounded-full px-3.5 text-xs"
                        >
                          Catat
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(r.id)}
                          aria-label={`Hapus jadwal berulang ${r.title}`}
                          title="Hapus jadwal"
                          className="btn-icon-danger"
                        >
                          <TrashIcon size={16} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </GsapRevealSection>
        </>
      )}

      <Modal
        open={formOpen}
        title="Tambah Jadwal Transaksi Berulang"
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <SegmentedControl
            layoutId="rec-type-tab"
            value={type}
            onChange={(next) => {
              setType(next);
              setCategoryId(categories.find((c) => c.type === next)?.id ?? "");
            }}
            options={[
              { value: "expense", label: "Pengeluaran Rutin", tone: "expense" },
              { value: "income", label: "Pemasukan Rutin", tone: "income" },
            ]}
          />

          <div>
            <label htmlFor="rec-title" className="field-label">
              Judul jadwal
            </label>
            <input
              id="rec-title"
              required
              placeholder="Mis. Gaji Bulanan atau Tagihan Internet"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="control-input"
            />
          </div>

          <div>
            <label htmlFor="rec-amt" className="field-label">
              Nominal (IDR)
            </label>
            <IDRInput
              id="rec-amt"
              variant="hero"
              tone={type}
              required
              placeholder="500.000"
              value={amount}
              onChange={setAmount}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="rec-freq" className="field-label">
                Frekuensi
              </label>
              <FintechSelect
                id="rec-freq"
                ariaLabel="Frekuensi jadwal"
                value={frequency}
                onChange={(v) => setFrequency(v as "weekly" | "monthly" | "yearly")}
                searchable={false}
                options={[
                  { value: "monthly", label: "Bulanan" },
                  { value: "weekly", label: "Mingguan" },
                  { value: "yearly", label: "Tahunan" },
                ]}
              />
            </div>
            <div>
              <label htmlFor="rec-date" className="field-label">
                Tanggal berikutnya
              </label>
              <FintechDatePicker
                id="rec-date"
                ariaLabel="Tanggal berikutnya"
                value={nextRunDate}
                onChange={setNextRunDate}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="rec-acc" className="field-label">
                Rekening terkait
              </label>
              <FintechSelect
                id="rec-acc"
                ariaLabel="Rekening terkait"
                value={accountId}
                onChange={setAccountId}
                options={buildAccountOptions(accounts, { privacyMode })}
                searchPlaceholder="Cari rekening..."
              />
            </div>
            <div>
              <label htmlFor="rec-cat" className="field-label">
                Kategori
              </label>
              <FintechSelect
                id="rec-cat"
                ariaLabel="Kategori"
                value={categoryId}
                onChange={setCategoryId}
                options={buildCategoryOptions(
                  categories.filter((c) => c.type === type),
                  { includeEmptyLabel: "Tanpa kategori" }
                )}
                searchPlaceholder="Cari kategori..."
              />
            </div>
          </div>

          <div
            onClick={() => setAutoPost((v) => !v)}
            className="cursor-pointer flex items-center justify-between gap-3 rounded-[13px] px-3.5 py-2.5"
            style={{
              backgroundColor: "var(--bg-input)",
              border: "1px solid var(--border-input)",
              boxShadow: "var(--shadow-input)",
            }}
          >
            <div>
              <p className="text-[13.5px] font-semibold">Nominal tetap</p>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                Siap eksekusi 1 klik tanpa ubah angka
              </p>
            </div>
            <div onClick={(e) => e.stopPropagation()}>
              <FintechSwitch
                checked={autoPost}
                onChange={setAutoPost}
                ariaLabel="Tandai nominal tetap"
              />
            </div>
          </div>

          <div
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary rounded-full px-5">
              Batal
            </button>
            <button type="submit" disabled={saving} className="btn-primary rounded-full px-6">
              {saving ? "Menyimpan..." : "Simpan Jadwal"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
