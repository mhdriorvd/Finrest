"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  formatIDR,
  formatMonthLabelID,
  getCurrentMonthISO,
} from "@/src/lib/format/currency";
import type { BudgetItem } from "@/src/modules/budgets/repository";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import {
  AnimatedIDR,
  GsapProgressBar,
  GsapRevealSection,
} from "@/src/components/motion/GsapPrimitives";
import { EditIcon, PlusIcon, TrashIcon } from "@/src/components/ui/Icons";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import {
  FintechMonthPicker,
  FintechSelect,
  IDRInput,
  buildCategoryOptions,
} from "@/src/components/ui/FormControls";
import {
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Modal,
  StatusChip,
} from "@/src/components/ui/Primitives";

interface BudgetResponse {
  month: string;
  totalLimit: number;
  totalSpent: number;
  warningCount: number;
  overbudgetCount: number;
  items: BudgetItem[];
}

export default function BudgetsPage() {
  const { privacyMode } = useAppPreferences();
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [data, setData] = useState<BudgetResponse | null>(null);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [limitAmount, setLimitAmount] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [budgetRes, catRes] = await Promise.all([
        apiRequest<BudgetResponse>(`/api/budgets?month=${month}`),
        apiRequest<{ categories: CategoryRecord[] }>("/api/categories"),
      ]);
      setData(budgetRes);
      setCategories(catRes.categories.filter((c) => c.type === "expense"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat anggaran.");
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openAdd(existing?: BudgetItem) {
    setCategoryId(existing?.categoryId ?? categories[0]?.id ?? "");
    setLimitAmount(existing ? String(existing.limitAmount) : "");
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await apiRequest("/api/budgets", {
        method: "POST",
        body: JSON.stringify({
          categoryId,
          month,
          limitAmount: Math.round(Number(limitAmount) || 0),
        }),
      });
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan batas anggaran.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyPrev() {
    setNotice(null);
    try {
      const res = await apiRequest<{ copiedCount: number }>("/api/budgets", {
        method: "PUT",
        body: JSON.stringify({ targetMonth: month }),
      });
      setNotice(
        res.copiedCount > 0
          ? `${res.copiedCount} batas budget bulan lalu sudah disalin.`
          : "Belum ada budget baru yang bisa disalin dari bulan lalu."
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyalin anggaran.");
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Hapus batas anggaran kategori ini?")) return;
    await apiRequest(`/api/budgets/${id}`, { method: "DELETE" });
    await loadData();
  }

  const totalPct =
    data && data.totalLimit > 0
      ? Math.min(100, Math.round((data.totalSpent / data.totalLimit) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Budget Bulanan</h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            Pasang batas jajan dan kebutuhan per kategori. Sinyal peringatan muncul otomatis pas masuk 80% dan 100%.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FintechMonthPicker
            id="budget-month"
            ariaLabel="Pilih bulan anggaran"
            value={month}
            onChange={setMonth}
            className="w-[218px]"
          />
          <button type="button" onClick={handleCopyPrev} className="btn-secondary rounded-full">
            Salin Bulan Lalu
          </button>
          <button type="button" onClick={() => openAdd()} className="btn-primary rounded-full px-5">
            <PlusIcon size={17} />
            <span>Atur Batas</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-2xl p-3.5 text-sm font-medium"
          style={{ backgroundColor: "var(--status-success-bg)", color: "var(--status-success)" }}
        >
          {notice}
        </div>
      )}

      {data && (
        <section className="hero-emerald-card rounded-[26px] p-6 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-white/85">
                Total Budget {formatMonthLabelID(month)}
              </p>
              <p className="mt-1 text-3xl font-extrabold tabular-nums-idr">
                <AnimatedIDR value={data.totalLimit} privacyMode={privacyMode} />
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="hero-glass-tile rounded-full px-3 py-1">
                Terpakai: {formatIDR(data.totalSpent, privacyMode)} ({totalPct}%)
              </span>
              {data.warningCount > 0 && (
                <span className="rounded-full bg-amber-300/25 px-3 py-1 text-amber-100">
                  {data.warningCount} mendekati batas
                </span>
              )}
              {data.overbudgetCount > 0 && (
                <span className="rounded-full bg-red-300/25 px-3 py-1 text-red-100">
                  {data.overbudgetCount} melewati batas
                </span>
              )}
            </div>
          </div>

          <div className="mt-4">
            <GsapProgressBar
              percent={totalPct}
              barColor="#ffffff"
              trackColor="rgba(255,255,255,0.22)"
              heightClass="h-2.5"
            />
          </div>
          <div className="mt-2 flex justify-between text-xs text-white/85 tabular-nums-idr">
            <span>Terpakai {formatIDR(data.totalSpent, privacyMode)}</span>
            <span>
              Sisa {formatIDR(Math.max(0, data.totalLimit - data.totalSpent), privacyMode)}
            </span>
          </div>
        </section>
      )}

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Lagi cek realisasi budget kamu..." />}

      {!loading && data && data.items.length === 0 && (
        <EmptyState
          title={`Belum ada budget buat ${formatMonthLabelID(month)}`}
          description="Atur batas bulanan buat kategori utama seperti Makan, Transport, dan Jajan biar pengeluaran gak kelewat batas."
          actionLabel="Pasang Budget Pertama"
          onAction={() => openAdd()}
        />
      )}

      {!loading && data && data.items.length > 0 && (
        <GsapRevealSection>
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.items.map((item) => {
            const tone =
              item.status === "overbudget"
                ? "danger"
                : item.status === "warning"
                  ? "warning"
                  : "success";
            const statusText =
              item.status === "overbudget"
                ? `Melebihi ${formatIDR(Math.abs(item.remainingAmount), privacyMode)}`
                : item.status === "warning"
                  ? `Mendekati batas (${item.usagePercent}%)`
                  : `Aman (${item.usagePercent}%)`;
            const barColor =
              item.status === "overbudget"
                ? "var(--status-danger)"
                : item.status === "warning"
                  ? "var(--status-warning)"
                  : "var(--brand-primary)";

            return (
              <article key={item.id} className="surface-card rounded-[22px] p-5 sm:p-6 space-y-4">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <CategoryAvatar name={item.categoryName} size="sm" />
                    <div className="min-w-0">
                      <h2 className="text-base font-bold truncate">{item.categoryName}</h2>
                      <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                        {item.isEssential ? "Pengeluaran Wajib" : "Pengeluaran Non-Wajib"}
                      </p>
                    </div>
                  </div>
                  <StatusChip tone={tone}>{statusText}</StatusChip>
                </div>

                <div>
                  <GsapProgressBar percent={item.usagePercent} barColor={barColor} heightClass="h-2.5" />
                  <div className="mt-2.5 flex justify-between text-xs sm:text-sm tabular-nums-idr">
                    <span style={{ color: "var(--text-secondary)" }}>
                      Terpakai:{" "}
                      <strong style={{ color: "var(--text-primary)" }}>
                        {formatIDR(item.spentAmount, privacyMode)}
                      </strong>
                    </span>
                    <span style={{ color: "var(--text-secondary)" }}>
                      Batas:{" "}
                      <strong style={{ color: "var(--text-primary)" }}>
                        {formatIDR(item.limitAmount, privacyMode)}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs font-medium tabular-nums-idr" style={{ color: "var(--text-secondary)" }}>
                    {item.remainingAmount >= 0
                      ? `Sisa ${formatIDR(item.remainingAmount, privacyMode)}`
                      : `Lewat ${formatIDR(Math.abs(item.remainingAmount), privacyMode)}`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openAdd(item)}
                      aria-label={`Ubah batas anggaran ${item.categoryName}`}
                      title="Ubah batas anggaran"
                      className="btn-icon"
                    >
                      <EditIcon size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Hapus anggaran ${item.categoryName}`}
                      title="Hapus anggaran"
                      className="btn-icon-danger"
                    >
                      <TrashIcon size={16} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
          </section>
        </GsapRevealSection>
      )}

      <Modal
        open={modalOpen}
        title="Atur Batas Budget Kategori"
        description={`Periode ${formatMonthLabelID(month)}`}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="b-cat" className="field-label">
              Kategori pengeluaran
            </label>
            <FintechSelect
              id="b-cat"
              ariaLabel="Kategori pengeluaran"
              value={categoryId}
              onChange={setCategoryId}
              options={buildCategoryOptions(categories)}
              searchPlaceholder="Cari kategori..."
            />
          </div>
          <div>
            <label htmlFor="b-limit" className="field-label">
              Batas bulanan (IDR)
            </label>
            <IDRInput
              id="b-limit"
              variant="hero"
              required
              placeholder="2.000.000"
              value={limitAmount}
              onChange={setLimitAmount}
              quickAmounts={[500_000, 1_000_000, 2_000_000]}
            />
          </div>
          <div
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary rounded-full px-5">
              Batal
            </button>
            <button type="submit" disabled={saving} className="btn-primary rounded-full px-6">
              {saving ? "Menyimpan..." : "Simpan Batas"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
