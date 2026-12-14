"use client";

import { motion } from "motion/react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import type { SmartSplitResult } from "@/src/lib/finance/smart-split";
import {
  formatIDR,
  formatMonthLabelID,
  getCurrentMonthISO,
  getTodayISO,
} from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { PaydayChecklistRecord } from "@/src/modules/planner/service";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { GsapProgressBar, GsapRevealSection } from "@/src/components/motion/GsapPrimitives";
import { HoldButton, SpringCheck } from "@/src/components/reactbits";
import { CheckIcon } from "@/src/components/ui/Icons";
import { AccountInlineBadge, BankLogoMark } from "@/src/components/ui/BankLogos";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import {
  FintechMonthPicker,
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
  StatusChip,
} from "@/src/components/ui/Primitives";

export default function PlannerPage() {
  const { privacyMode } = useAppPreferences();
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [checklists, setChecklists] = useState<PaydayChecklistRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [month, setMonth] = useState(getCurrentMonthISO());
  const [sourceAccountId, setSourceAccountId] = useState("");
  const [incomeAmount, setIncomeAmount] = useState("10000000");
  const [essentialExpenseAmount, setEssentialExpenseAmount] = useState("3500000");
  const [debtStrategy, setDebtStrategy] = useState<"avalanche" | "snowball" | "custom">("avalanche");
  const [useOverride, setUseOverride] = useState(false);
  const [efPct, setEfPct] = useState("40");
  const [debtPct, setDebtPct] = useState("30");
  const [goalsPct, setGoalsPct] = useState("30");

  const [preview, setPreview] = useState<SmartSplitResult | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [executingItemId, setExecutingItemId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [accRes, clRes] = await Promise.all([
        apiRequest<{ accounts: AccountRecord[] }>("/api/accounts"),
        apiRequest<{ checklists: PaydayChecklistRecord[] }>("/api/planner/checklists"),
      ]);
      setAccounts(accRes.accounts);
      setChecklists(clRes.checklists);
      if (!sourceAccountId && accRes.accounts.length > 0) {
        const op = accRes.accounts.find((a) => a.role === "operational") ?? accRes.accounts[0];
        setSourceAccountId(op.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat perencana hari gajian.");
    } finally {
      setLoading(false);
    }
  }, [sourceAccountId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handlePreview(e?: FormEvent) {
    e?.preventDefault();
    setError(null);
    setPreviewing(true);
    try {
      const override = useOverride
        ? {
            emergencyPercent: Math.max(0, Math.round(Number(efPct) || 0)),
            extraDebtPercent: Math.max(0, Math.round(Number(debtPct) || 0)),
            goalsPercent: Math.max(0, Math.round(Number(goalsPct) || 0)),
          }
        : undefined;
      if (override && override.emergencyPercent + override.extraDebtPercent + override.goalsPercent > 100) {
        throw new Error("Total persentase Smart Split manual tidak boleh melebihi 100%.");
      }

      const res = await apiRequest<{ split: SmartSplitResult }>("/api/planner/preview", {
        method: "POST",
        body: JSON.stringify({
          incomeAmount: Math.max(0, Math.round(Number(incomeAmount) || 0)),
          essentialExpenseAmount: Math.max(0, Math.round(Number(essentialExpenseAmount) || 0)),
          debtStrategy,
          override,
        }),
      });
      setPreview(res.split);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghitung Smart Split.");
    } finally {
      setPreviewing(false);
    }
  }

  async function handleCreateChecklist() {
    if (!sourceAccountId) return;
    setError(null);
    setNotice(null);
    setCreating(true);
    try {
      const override = useOverride
        ? {
            emergencyPercent: Math.max(0, Math.round(Number(efPct) || 0)),
            extraDebtPercent: Math.max(0, Math.round(Number(debtPct) || 0)),
            goalsPercent: Math.max(0, Math.round(Number(goalsPct) || 0)),
          }
        : undefined;
      await apiRequest("/api/planner/checklists", {
        method: "POST",
        body: JSON.stringify({
          month,
          sourceAccountId,
          incomeAmount: Math.round(Number(incomeAmount) || 0),
          essentialExpenseAmount: Math.max(0, Math.round(Number(essentialExpenseAmount) || 0)),
          debtStrategy,
          override,
        }),
      });
      setNotice("Payday Transfer Checklist sudah siap. Salin nomor rekening tujuan lalu tandai selesai setelah kamu transfer.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat Payday Checklist.");
    } finally {
      setCreating(false);
    }
  }

  async function handleMarkDone(itemId: string, title: string) {
    setExecutingItemId(itemId);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/planner/checklists/${itemId}/execute`, {
        method: "POST",
        body: JSON.stringify({ date: getTodayISO() }),
      });
      setNotice(`"${title}" sudah ditandai selesai dan saldo rekening kamu langsung ke-update.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengeksekusi transfer checklist.");
    } finally {
      setExecutingItemId(null);
    }
  }

  const overrideSum =
    (Number(efPct) || 0) + (Number(debtPct) || 0) + (Number(goalsPct) || 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Smart Split &amp; Payday Checklist</h1>
        <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
          Bagi gaji kamu otomatis ke Dana Darurat, cicilan, dan pos tabungan 1-ke-1 lengkap dengan nomor rekening tujuan.
        </p>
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
      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Lagi nyiapin Payday Planner kamu..." />}

      {!loading && (
        <>
          <section className="surface-card rounded-[26px] p-5 sm:p-7 space-y-5">
            <h2 className="text-lg font-bold">1. Hitung Rekomendasi Smart Split</h2>
            <form onSubmit={handlePreview} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div>
                  <label htmlFor="pl-month" className="field-label">
                    Bulan gajian
                  </label>
                  <FintechMonthPicker
                    id="pl-month"
                    ariaLabel="Bulan gajian"
                    value={month}
                    onChange={setMonth}
                  />
                </div>
                <div>
                  <label htmlFor="pl-src" className="field-label">
                    Rekening sumber (Gaji)
                  </label>
                  <FintechSelect
                    id="pl-src"
                    ariaLabel="Rekening sumber gaji"
                    value={sourceAccountId}
                    onChange={setSourceAccountId}
                    options={buildAccountOptions(accounts, { privacyMode })}
                    searchPlaceholder="Cari rekening..."
                  />
                </div>
                <div>
                  <label htmlFor="pl-inc" className="field-label">
                    Total gaji / pemasukan (IDR)
                  </label>
                  <IDRInput
                    id="pl-inc"
                    required
                    value={incomeAmount}
                    onChange={setIncomeAmount}
                    placeholder="10.000.000"
                  />
                </div>
                <div>
                  <label htmlFor="pl-ess" className="field-label">
                    Kebutuhan wajib bulanan (IDR)
                  </label>
                  <IDRInput
                    id="pl-ess"
                    value={essentialExpenseAmount}
                    onChange={setEssentialExpenseAmount}
                    placeholder="3.500.000"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-4">
                <div className="w-full sm:w-64">
                  <label htmlFor="pl-strat" className="field-label">
                    Urutan percepatan hutang
                  </label>
                  <FintechSelect
                    id="pl-strat"
                    ariaLabel="Urutan percepatan hutang"
                    value={debtStrategy}
                    onChange={(v) => setDebtStrategy(v as "avalanche" | "snowball" | "custom")}
                    searchable={false}
                    options={[
                      { value: "avalanche", label: "Debt Avalanche", description: "Bunga tertinggi dulu" },
                      { value: "snowball", label: "Debt Snowball", description: "Saldo terkecil dulu" },
                      { value: "custom", label: "Custom Priority", description: "Ikut urutan manual" },
                    ]}
                  />
                </div>

                <div
                  onClick={() => setUseOverride((v) => !v)}
                  className="cursor-pointer inline-flex items-center gap-3 rounded-[12px] px-3.5 min-h-[44px]"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    border: "1px solid var(--border-input)",
                    boxShadow: "var(--shadow-input)",
                  }}
                >
                  <span className="text-[13.5px] font-semibold">Atur rasio manual</span>
                  <div onClick={(e) => e.stopPropagation()}>
                    <FintechSwitch
                      size="sm"
                      checked={useOverride}
                      onChange={setUseOverride}
                      ariaLabel="Atur rasio persentase manual"
                    />
                  </div>
                </div>
              </div>

              {useOverride && (
                <div
                  className="rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3"
                  style={{ backgroundColor: "var(--bg-subtle)" }}
                >
                  <div>
                    <label htmlFor="ov-ef" className="block text-xs font-semibold mb-1">
                      Dana Darurat (%)
                    </label>
                    <input
                      id="ov-ef"
                      type="number"
                      min={0}
                      max={100}
                      value={efPct}
                      onChange={(e) => setEfPct(e.target.value)}
                      className="control-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="ov-debt" className="block text-xs font-semibold mb-1">
                      Ekstra Hutang (%)
                    </label>
                    <input
                      id="ov-debt"
                      type="number"
                      min={0}
                      max={100}
                      value={debtPct}
                      onChange={(e) => setDebtPct(e.target.value)}
                      className="control-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="ov-goals" className="block text-xs font-semibold mb-1">
                      Pos Tabungan (%)
                    </label>
                    <input
                      id="ov-goals"
                      type="number"
                      min={0}
                      max={100}
                      value={goalsPct}
                      onChange={(e) => setGoalsPct(e.target.value)}
                      className="control-input"
                    />
                  </div>
                  <p
                    className="sm:col-span-3 text-xs font-semibold"
                    style={{
                      color: overrideSum > 100 ? "var(--status-danger)" : "var(--text-secondary)",
                    }}
                  >
                    Total alokasi manual: {overrideSum}% {overrideSum > 100 ? "(melebihi 100%)" : ""}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={previewing} className="btn-secondary rounded-full px-5">
                  {previewing ? "Lagi ngitung..." : "Cek Simulasi Split"}
                </button>
                <button
                  type="button"
                  onClick={handleCreateChecklist}
                  disabled={creating || accounts.length === 0}
                  className="btn-primary rounded-full px-6"
                >
                  {creating ? "Menyimpan..." : "Buat Payday Checklist"}
                </button>
              </div>
            </form>

            {preview && (
              <div className="pt-4 border-t space-y-4" style={{ borderColor: "var(--border-subtle)" }}>
                <div
                  className="rounded-xl p-4"
                  style={{ backgroundColor: "var(--brand-tint)", color: "var(--brand-text-on-tint)" }}
                >
                  <p className="text-sm font-bold">{preview.phaseTitle}</p>
                  <p className="text-xs mt-1">{preview.phaseReason}</p>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums-idr">
                  <div className="rounded-xl p-3.5" style={{ backgroundColor: "var(--bg-subtle)" }}>
                    <p className="text-xs" style={{ color: "var(--text-secondary)" }}>Surplus Tersedia</p>
                    <p className="mt-1 text-lg font-extrabold">{formatIDR(preview.surplusAmount, privacyMode)}</p>
                  </div>
                  <div className="rounded-xl p-3.5" style={{ backgroundColor: "var(--bg-subtle)" }}>
                    <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                      Dana Darurat ({preview.ratios.emergencyPercent}%)
                    </p>
                    <p className="mt-1 text-lg font-bold">{formatIDR(preview.amounts.emergencyAmount, privacyMode)}</p>
                  </div>
                  <div className="rounded-xl p-3.5" style={{ backgroundColor: "var(--bg-subtle)" }}>
                    <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                      Ekstra Hutang ({preview.ratios.extraDebtPercent}%)
                    </p>
                    <p className="mt-1 text-lg font-bold">{formatIDR(preview.amounts.extraDebtAmount, privacyMode)}</p>
                  </div>
                  <div className="rounded-xl p-3.5" style={{ backgroundColor: "var(--bg-subtle)" }}>
                    <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                      Pos Tabungan ({preview.ratios.goalsPercent}%)
                    </p>
                    <p className="mt-1 text-lg font-bold">{formatIDR(preview.amounts.goalsAmount, privacyMode)}</p>
                  </div>
                </div>

                {preview.checklistItems.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold" style={{ color: "var(--text-secondary)" }}>
                      Pratinjau daftar transfer ({preview.checklistItems.length} item):
                    </p>
                    <ul className="space-y-2">
                      {preview.checklistItems.map((it, idx) => (
                        <li
                          key={`${it.title}-${idx}`}
                          className="rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          style={{ backgroundColor: "var(--bg-subtle)" }}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {it.bankName && <BankLogoMark bankName={it.bankName} size="sm" />}
                            <div className="min-w-0">
                              <p className="text-sm font-bold truncate">{it.title}</p>
                              <p className="text-xs font-mono-account truncate" style={{ color: "var(--text-secondary)" }}>
                                {it.bankName} {it.accountNumber ? `· ${it.accountNumber}` : ""}
                              </p>
                            </div>
                          </div>
                          <span className="text-sm font-extrabold tabular-nums-idr">
                            {formatIDR(it.amount, privacyMode)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>

          <GsapRevealSection className="space-y-4">
            <h2 className="text-lg font-bold">2. Payday Checklist Aktif</h2>
            {checklists.length === 0 ? (
              <EmptyState
                title="Belum ada Payday Checklist"
                description="Hitung Smart Split di atas lalu klik Buat Payday Checklist biar dapat daftar transfer rapi per nomor rekening pas gajian."
              />
            ) : (
              checklists.map((cl) => {
                const pct =
                  cl.totalCount > 0 ? Math.round((cl.completedCount / cl.totalCount) * 100) : 0;
                return (
                  <article key={cl.id} className="surface-card rounded-[24px] p-5 sm:p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold">
                            Distribusi {formatMonthLabelID(cl.month)}
                          </h3>
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                            style={{ backgroundColor: "var(--bg-subtle)" }}
                          >
                            <AccountInlineBadge
                              bankName={cl.sourceBankName}
                              label={cl.sourceAccountName}
                            />
                          </span>
                        </div>
                        <p className="text-xs mt-1 tabular-nums-idr" style={{ color: "var(--text-secondary)" }}>
                          Gaji {formatIDR(cl.incomeAmount, privacyMode)} · Surplus{" "}
                          {formatIDR(cl.surplusAmount, privacyMode)} · Fase {cl.phase}
                        </p>
                      </div>
                      <StatusChip tone={cl.completedCount === cl.totalCount ? "success" : "warning"}>
                        {cl.completedCount} dari {cl.totalCount} transfer selesai ({pct}%)
                      </StatusChip>
                    </div>

                    <GsapProgressBar percent={pct} heightClass="h-2.5" />

                    <ul className="soft-divide">
                      {cl.items.map((item) => {
                        const done = item.status === "completed";
                        return (
                          <motion.li
                            layout
                            key={item.id}
                            className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              {item.bankName ? (
                                <BankLogoMark bankName={item.bankName} size="md" />
                              ) : (
                                <CategoryAvatar
                                  name={item.title}
                                  type={item.itemType === "debt_payment" ? "debt_payment" : "saving_contribution"}
                                  size="sm"
                                />
                              )}
                              <div className="space-y-1.5 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <SpringCheck
                                    checked={done || executingItemId === item.id}
                                    disabled={done || executingItemId === item.id}
                                    onChange={(next) => {
                                      if (next && !done && executingItemId !== item.id) {
                                        void handleMarkDone(item.id, item.title);
                                      }
                                    }}
                                    label={item.title}
                                    boxSize={22}
                                    boxRadius={7}
                                    fontSize={14}
                                    strike="left"
                                    ariaLabel={`Tandai selesai ${item.title}`}
                                  />
                                  <StatusChip
                                    tone={item.itemType === "debt_payment" ? "warning" : "success"}
                                  >
                                    {item.itemType === "debt_payment" ? "Hutang" : "Tabungan 1-ke-1"}
                                  </StatusChip>
                                </div>
                                <CopyAccountNumber
                                  accountNumber={item.accountNumber}
                                  bankName={item.bankName}
                                />
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-3">
                              <span className="text-base font-extrabold tabular-nums-idr">
                                {formatIDR(item.amount, privacyMode)}
                              </span>
                              {done ? (
                                <motion.span
                                  initial={{ opacity: 0, scale: 0.9 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  transition={{ duration: 0.2 }}
                                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold"
                                  style={{
                                    backgroundColor: "var(--status-success-bg)",
                                    color: "var(--status-success)",
                                  }}
                                >
                                  <CheckIcon size={14} />
                                  <span>Sudah Ditransfer</span>
                                </motion.span>
                              ) : (
                                <HoldButton
                                  size="sm"
                                  holdTime={700}
                                  backgroundColor="var(--brand-tint)"
                                  fillColor="var(--brand-primary)"
                                  textColor="var(--brand-text-on-tint)"
                                  fillTextColor="var(--brand-btn-text)"
                                  doneLabel="Tercatat!"
                                  doneIcon={<CheckIcon size={14} />}
                                  disabled={executingItemId === item.id}
                                  onHold={() => void handleMarkDone(item.id, item.title)}
                                  onTap={() =>
                                    setNotice(
                                      `Tahan tombol selama 0,7 detik (atau klik centang) untuk konfirmasi transfer "${item.title}".`
                                    )
                                  }
                                  ariaLabel={`Tahan untuk konfirmasi transfer ${item.title}`}
                                >
                                  {executingItemId === item.id
                                    ? "Mencatat..."
                                    : "Tahan: Sudah Transfer"}
                                </HoldButton>
                              )}
                            </div>
                          </motion.li>
                        );
                      })}
                    </ul>
                  </article>
                );
              })
            )}
          </GsapRevealSection>
        </>
      )}
    </div>
  );
}
