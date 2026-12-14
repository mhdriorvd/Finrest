"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  compareDebtStrategies,
  type DebtStrategy,
  type InterestType,
} from "@/src/lib/finance/debt-engine";
import {
  formatIDR,
  formatMonthLabelID,
  getCurrentMonthISO,
  getTodayISO,
} from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { DebtRecord } from "@/src/modules/debts/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import {
  AnimatedIDR,
  GsapProgressBar,
  GsapRevealSection,
} from "@/src/components/motion/GsapPrimitives";
import { MotionTabPill } from "@/src/components/motion/MotionPrimitives";
import { BorderGlow, GlareHover, ShinyText, SpotlightCard } from "@/src/components/reactbits";
import { PlusIcon, TrashIcon } from "@/src/components/ui/Icons";
import { BankLogoMark, matchBankBrand } from "@/src/components/ui/BankLogos";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import {
  FintechDatePicker,
  FintechSelect,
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

const DEBT_TYPE_LABELS: Record<DebtRecord["debtType"], string> = {
  credit_card: "Kartu Kredit",
  paylater: "PayLater",
  kta: "KTA / Pinjaman Tunai",
  kpr: "KPR",
  vehicle: "Cicilan Kendaraan",
  personal: "Pinjaman Pribadi / Keluarga",
  other: "Lainnya",
};

export default function DebtsPage() {
  const { theme, privacyMode } = useAppPreferences();
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [extraBudget, setExtraBudget] = useState("1000000");
  const [selectedStrategy, setSelectedStrategy] = useState<DebtStrategy>("avalanche");
  const [showSchedule, setShowSchedule] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [creditor, setCreditor] = useState("");
  const [debtType, setDebtType] = useState<DebtRecord["debtType"]>("credit_card");
  const [principalAmount, setPrincipalAmount] = useState("");
  const [remainingAmount, setRemainingAmount] = useState("");
  const [annualInterestRate, setAnnualInterestRate] = useState("18");
  const [interestType, setInterestType] = useState<InterestType>("effective");
  const [minimumPayment, setMinimumPayment] = useState("");
  const [dueDay, setDueDay] = useState("15");
  const [defaultSourceAccountId, setDefaultSourceAccountId] = useState("");
  const [paymentBankName, setPaymentBankName] = useState("");
  const [paymentAccountNumber, setPaymentAccountNumber] = useState("");
  const [customPriority, setCustomPriority] = useState("1");
  const [saving, setSaving] = useState(false);

  const [payDebt, setPayDebt] = useState<DebtRecord | null>(null);
  const [paySourceId, setPaySourceId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payInterest, setPayInterest] = useState("0");
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payNote, setPayNote] = useState("");
  const [paySaving, setPaySaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [debtRes, accRes] = await Promise.all([
        apiRequest<{ debts: DebtRecord[] }>("/api/debts"),
        apiRequest<{ accounts: AccountRecord[] }>("/api/accounts"),
      ]);
      setDebts(debtRes.debts);
      setAccounts(accRes.accounts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data hutang.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeDebts = useMemo(
    () => debts.filter((d) => d.status === "active" && d.remainingAmount > 0),
    [debts]
  );
  const paidOffDebts = useMemo(() => debts.filter((d) => d.status === "paid_off"), [debts]);

  const totalRemaining = activeDebts.reduce((s, d) => s + d.remainingAmount, 0);
  const totalMinimum = activeDebts.reduce((s, d) => s + d.minimumPayment, 0);

  const comparison = useMemo(() => {
    const extra = Math.max(0, Math.round(Number(extraBudget) || 0));
    return compareDebtStrategies(
      activeDebts.map((d) => ({
        id: d.id,
        name: d.name,
        principalAmount: d.principalAmount,
        remainingAmount: d.remainingAmount,
        annualInterestRate: d.annualInterestRate,
        interestType: d.interestType,
        minimumPayment: d.minimumPayment,
        customPriority: d.customPriority,
      })),
      extra,
      getCurrentMonthISO()
    );
  }, [activeDebts, extraBudget]);

  const activeSim =
    selectedStrategy === "snowball"
      ? comparison.snowball
      : selectedStrategy === "custom"
        ? comparison.custom
        : selectedStrategy === "minimum_only"
          ? comparison.minimumOnly
          : comparison.avalanche;

  function openCreate() {
    setName("");
    setCreditor("");
    setDebtType("credit_card");
    setPrincipalAmount("");
    setRemainingAmount("");
    setAnnualInterestRate("18");
    setInterestType("effective");
    setMinimumPayment("");
    setDueDay("15");
    setDefaultSourceAccountId(accounts[0]?.id ?? "");
    setPaymentBankName("");
    setPaymentAccountNumber("");
    setCustomPriority(String(activeDebts.length + 1));
    setFormOpen(true);
  }

  function openPayModal(debt: DebtRecord) {
    setPayDebt(debt);
    setPaySourceId(debt.defaultSourceAccountId ?? accounts[0]?.id ?? "");
    setPayAmount(String(Math.min(debt.minimumPayment, debt.remainingAmount)));
    setPayInterest("0");
    setPayDate(getTodayISO());
    setPayNote(`Cicilan ${debt.name}`);
  }

  async function handleSaveDebt(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const principal = Math.round(Number(principalAmount) || 0);
      const remaining = remainingAmount ? Math.round(Number(remainingAmount)) : principal;
      await apiRequest("/api/debts", {
        method: "POST",
        body: JSON.stringify({
          name,
          creditor,
          debtType,
          principalAmount: principal,
          remainingAmount: remaining,
          annualInterestRate: interestType === "zero" ? 0 : Number(annualInterestRate) || 0,
          interestType,
          minimumPayment: Math.round(Number(minimumPayment) || 0),
          dueDay: Math.min(31, Math.max(1, Number(dueDay) || 1)),
          defaultSourceAccountId: defaultSourceAccountId || null,
          paymentBankName,
          paymentAccountNumber,
          customPriority: Math.max(1, Number(customPriority) || 1),
        }),
      });
      setFormOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan hutang.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    if (!payDebt) return;
    setPaySaving(true);
    try {
      await apiRequest(`/api/debts/${payDebt.id}/pay`, {
        method: "POST",
        body: JSON.stringify({
          sourceAccountId: paySourceId,
          amount: Math.round(Number(payAmount) || 0),
          interestAmount: Math.max(0, Math.round(Number(payInterest) || 0)),
          adminFee: 0,
          date: payDate,
          note: payNote,
        }),
      });
      setPayDebt(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencatat pembayaran cicilan.");
    } finally {
      setPaySaving(false);
    }
  }

  async function handleDeleteDebt(id: string) {
    if (!window.confirm("Hapus catatan hutang ini?")) return;
    await apiRequest(`/api/debts/${id}`, { method: "DELETE" });
    await loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Strategi Beresin Cicilan</h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            Bandingin Avalanche, Snowball, dan Custom Priority biar kamu tahu cara lunas paling hemat bunga.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary rounded-full px-5">
          <PlusIcon size={17} />
          <span>Tambah Cicilan</span>
        </button>
      </div>

      <GlareHover
        className="hero-navy-card rounded-[26px] p-6 sm:p-7"
        glareColor="#93c5fd"
        glareOpacity={0.18}
        variant="sheen"
        mode="hover"
        transitionDuration={750}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <p className="text-xs font-semibold text-white/80">Total Sisa Cicilan</p>
            <p className="mt-1 text-2xl sm:text-3xl font-extrabold tabular-nums-idr">
              <AnimatedIDR value={totalRemaining} privacyMode={privacyMode} />
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-white/80">Cicilan Minimum / Bulan</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums-idr">
              <AnimatedIDR value={totalMinimum} privacyMode={privacyMode} />
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-white/80">Target Lunas (Avalanche)</p>
            <p className="mt-1 text-2xl font-extrabold">
              {activeDebts.length === 0 ? (
                <ShinyText text="Bebas Cicilan" color="#a7f3d0" shineColor="#ffffff" speed={2.5} delay={1.8} />
              ) : comparison.avalanche.debtFreeMonth ? (
                formatMonthLabelID(comparison.avalanche.debtFreeMonth)
              ) : (
                "Perlu tambah dana"
              )}
            </p>
          </div>
        </div>
      </GlareHover>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Lagi hitung simulasi cicilan kamu..." />}

      {!loading && debts.length === 0 && (
        <EmptyState
          title="Gak ada cicilan aktif"
          description="Kalau punya kartu kredit, PayLater, KTA, KPR, atau cicilan kendaraan, catat di sini biar gampang atur urutan lunasi paling hemat bunga."
          actionLabel="Tambah Cicilan"
          onAction={openCreate}
        />
      )}

      {!loading && activeDebts.length > 0 && (
        <BorderGlow
          borderRadius={24}
          isLight={theme === "light"}
          backgroundColor={theme === "dark" ? "#101726" : "#ffffff"}
          colors={["#2563eb", "#60a5fa", "#0ea5e9"]}
          glowColor="217 91 60"
          glowIntensity={theme === "dark" ? 0.72 : 0.36}
          fillOpacity={theme === "dark" ? 0.18 : 0.1}
          contentClassName="p-5 sm:p-6 space-y-5"
          animated
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold">Simulasi Strategi Pelunasan</h2>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                Begitu 1 cicilan beres, dananya otomatis dipindah (rollover) ke cicilan berikutnya.
              </p>
            </div>
            <div className="w-full sm:w-64">
              <label htmlFor="extra-debt-budget" className="block text-xs font-semibold mb-1">
                Dana ekstra bayar cicilan / bulan (IDR)
              </label>
              <IDRInput
                id="extra-debt-budget"
                value={extraBudget}
                onChange={setExtraBudget}
                placeholder="1.000.000"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(
              [
                {
                  key: "avalanche" as const,
                  title: "Debt Avalanche",
                  subtitle: "Bunga tertinggi dulu (hemat bunga maksimal)",
                  sim: comparison.avalanche,
                  saved: comparison.avalancheSavingsVsMinimum,
                },
                {
                  key: "snowball" as const,
                  title: "Debt Snowball",
                  subtitle: "Saldo terkecil dulu (cepat lunas / momentum)",
                  sim: comparison.snowball,
                  saved: comparison.snowballSavingsVsMinimum,
                },
                {
                  key: "custom" as const,
                  title: "Custom Priority",
                  subtitle: "Ikutin nomor urutan prioritas kamu",
                  sim: comparison.custom,
                  saved: {
                    interestSaved: Math.max(
                      0,
                      comparison.minimumOnly.totalInterestPaid - comparison.custom.totalInterestPaid
                    ),
                    monthsSaved: Math.max(
                      0,
                      comparison.minimumOnly.monthsToPayoff - comparison.custom.monthsToPayoff
                    ),
                  },
                },
              ]
            ).map((card) => {
              const active = selectedStrategy === card.key;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setSelectedStrategy(card.key)}
                  className="relative text-left rounded-[20px] p-4 sm:p-5 transition-colors"
                  style={{
                    backgroundColor: active ? "transparent" : "var(--bg-subtle)",
                    border: "1px solid transparent",
                  }}
                >
                  {active && (
                    <MotionTabPill
                      layoutId="debt-strategy-active"
                      className="absolute inset-0 rounded-[20px]"
                      style={{
                        backgroundColor: "var(--brand-tint)",
                        border: "2px solid var(--brand-primary)",
                      }}
                    />
                  )}
                  <div className="relative z-10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm">{card.title}</span>
                      {active && <StatusChip tone="success">Aktif</StatusChip>}
                    </div>
                    <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
                      {card.subtitle}
                    </p>
                    <div className="mt-3 space-y-1 text-xs tabular-nums-idr">
                      <p>
                        Bebas hutang:{" "}
                        <strong>
                          {card.sim.debtFreeMonth
                            ? `${formatMonthLabelID(card.sim.debtFreeMonth)} (${card.sim.monthsToPayoff} bln)`
                            : "Belum lunas"}
                        </strong>
                      </p>
                      <p>
                        Total bunga: <strong>{formatIDR(card.sim.totalInterestPaid, privacyMode)}</strong>
                      </p>
                      <p style={{ color: "var(--status-success)" }}>
                        Hemat {formatIDR(card.saved.interestSaved, privacyMode)} &amp;{" "}
                        {card.saved.monthsSaved} bulan vs bayar minimum
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {activeSim.warningMessage && (
            <div
              role="alert"
              className="rounded-lg p-3.5 text-sm font-medium"
              style={{
                backgroundColor: "var(--status-warning-bg)",
                color: "var(--status-warning)",
              }}
            >
              {activeSim.warningMessage}
            </div>
          )}

          {activeSim.payoffOrder.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Urutan lunas:
                </span>
                {activeSim.payoffOrder.map((p, idx) => (
                  <span
                    key={p.debtId}
                    className="rounded-full px-2.5 py-1 font-semibold"
                    style={{ backgroundColor: "var(--bg-subtle)" }}
                  >
                    {idx + 1}. {p.debtName} (bln ke-{p.paidOffMonth})
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowSchedule((v) => !v)}
                className="btn-secondary min-h-[38px] rounded-full px-4 text-xs"
              >
                {showSchedule ? "Sembunyikan Jadwal Bulanan" : "Lihat Jadwal Bulanan"}
              </button>
            </div>
          )}

          <AnimatePresence initial={false}>
            {showSchedule && activeSim.schedule.length > 0 && (
              <motion.div
                key="debt-schedule-table"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: "var(--border-subtle)" }}>
                  <table className="w-full text-left text-xs sm:text-sm tabular-nums-idr">
                    <thead>
                      <tr style={{ backgroundColor: "var(--bg-subtle)" }}>
                        <th className="p-3 font-semibold">Bulan</th>
                        <th className="p-3 font-semibold">Total Bayar</th>
                        <th className="p-3 font-semibold">Pokok</th>
                        <th className="p-3 font-semibold">Bunga</th>
                        <th className="p-3 font-semibold">Sisa Total</th>
                      </tr>
                    </thead>
                    <tbody className="soft-divide">
                      {activeSim.schedule.slice(0, 24).map((row) => (
                        <tr key={row.monthIndex}>
                          <td className="p-3 font-medium">{formatMonthLabelID(row.monthLabel)}</td>
                          <td className="p-3">{formatIDR(row.totalPayment, privacyMode)}</td>
                          <td className="p-3">{formatIDR(row.totalPrincipal, privacyMode)}</td>
                          <td className="p-3">{formatIDR(row.totalInterest, privacyMode)}</td>
                          <td className="p-3 font-bold">{formatIDR(row.totalRemaining, privacyMode)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </BorderGlow>
      )}

      {!loading && activeDebts.length > 0 && (
        <GsapRevealSection className="space-y-3">
          <h2 className="text-lg font-bold">Daftar Cicilan Aktif</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeDebts.map((debt) => {
              const matchedBank =
                matchBankBrand(debt.paymentBankName || "") ||
                matchBankBrand(debt.creditor || "") ||
                matchBankBrand(debt.name || "");
              return (
              <SpotlightCard
                key={debt.id}
                theme={theme}
                spotlightColor={debt.annualInterestRate > 12 ? "#ef4444" : "#f59e0b"}
                intensity={theme === "dark" ? 0.12 : 0.08}
                className="rounded-[22px] p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    {matchedBank ? (
                      <BankLogoMark bankName={matchedBank.name} size="md" />
                    ) : (
                      <CategoryAvatar name={debt.name} type="debt_payment" size="sm" />
                    )}
                    <div className="min-w-0">
                      <h3 className="text-base font-bold truncate">{debt.name}</h3>
                      <p className="text-xs mt-0.5 truncate" style={{ color: "var(--text-secondary)" }}>
                        {debt.creditor} · {DEBT_TYPE_LABELS[debt.debtType]} · Jatuh tempo tgl {debt.dueDay}
                      </p>
                    </div>
                  </div>
                  <StatusChip tone={debt.annualInterestRate > 12 ? "danger" : "warning"}>
                    {debt.interestType === "zero"
                      ? "0% Bunga"
                      : `${debt.annualInterestRate}% p.a. (${debt.interestType === "effective" ? "efektif" : "flat"})`}
                  </StatusChip>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm tabular-nums-idr">
                  <div className="rounded-2xl p-3.5" style={{ backgroundColor: "var(--bg-subtle)" }}>
                    <span className="text-xs" style={{ color: "var(--text-secondary)" }}>Sisa pokok</span>
                    <p className="mt-0.5 text-lg font-extrabold">{formatIDR(debt.remainingAmount, privacyMode)}</p>
                  </div>
                  <div className="rounded-2xl p-3.5" style={{ backgroundColor: "var(--bg-subtle)" }}>
                    <span className="text-xs" style={{ color: "var(--text-secondary)" }}>Cicilan minimum</span>
                    <p className="mt-0.5 text-lg font-bold">{formatIDR(debt.minimumPayment, privacyMode)}</p>
                  </div>
                </div>

                <div>
                  <GsapProgressBar percent={debt.progressPercent} heightClass="h-2.5" />
                  <p className="mt-1.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                    Terlunasi {debt.progressPercent}% dari pokok awal{" "}
                    {formatIDR(debt.principalAmount, privacyMode)}
                  </p>
                </div>

                {debt.paymentAccountNumber && (
                  <div
                    className="rounded-2xl px-3.5 py-3"
                    style={{ backgroundColor: "var(--bg-subtle)" }}
                  >
                    <p className="text-xs mb-1 font-medium" style={{ color: "var(--text-secondary)" }}>
                      Rekening / VA Pembayaran:
                    </p>
                    <CopyAccountNumber
                      accountNumber={debt.paymentAccountNumber}
                      bankName={debt.paymentBankName || debt.creditor}
                    />
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openPayModal(debt)}
                    disabled={accounts.length === 0}
                    className="btn-primary flex-1 rounded-full text-sm"
                  >
                    Catat Bayar Cicilan
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDebt(debt.id)}
                    aria-label={`Hapus catatan hutang ${debt.name}`}
                    title="Hapus hutang"
                    className="btn-icon-danger h-11 w-11 rounded-full"
                  >
                    <TrashIcon size={16} />
                  </button>
                </div>
              </SpotlightCard>
              );
            })}
          </div>
        </GsapRevealSection>
      )}

      {paidOffDebts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold" style={{ color: "var(--text-secondary)" }}>
            Cicilan Lunas ({paidOffDebts.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {paidOffDebts.map((debt) => {
              const matchedBank =
                matchBankBrand(debt.paymentBankName || "") ||
                matchBankBrand(debt.creditor || "") ||
                matchBankBrand(debt.name || "");
              return (
                <div
                  key={debt.id}
                  className="surface-card rounded-[20px] p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {matchedBank ? (
                      <BankLogoMark bankName={matchedBank.name} size="sm" />
                    ) : (
                      <CategoryAvatar name={debt.name} type="debt_payment" size="sm" />
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">{debt.name}</p>
                      <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                        Pokok awal {formatIDR(debt.principalAmount, privacyMode)}
                      </p>
                    </div>
                  </div>
                  <StatusChip tone="success">
                    <ShinyText
                      text="Lunas"
                      color={theme === "dark" ? "#6ee7b7" : "#065f46"}
                      shineColor="#ffffff"
                      speed={2.4}
                      delay={2}
                    />
                  </StatusChip>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <Modal
        open={formOpen}
        title="Tambah Cicilan Baru"
        description="Isi detail bunga dan nomor VA/rekening tujuan biar simulasi dan Payday Checklist akurat."
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSaveDebt} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="d-name" className="field-label">
                Nama hutang
              </label>
              <input
                id="d-name"
                required
                placeholder="Mis. Kartu Kredit BCA"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="control-input"
              />
            </div>
            <div>
              <label htmlFor="d-creditor" className="field-label">
                Kreditor / Bank
              </label>
              <input
                id="d-creditor"
                required
                placeholder="Mis. BCA / Kredivo / Keluarga"
                value={creditor}
                onChange={(e) => setCreditor(e.target.value)}
                className="control-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="d-type" className="field-label">
                Jenis hutang
              </label>
              <FintechSelect
                id="d-type"
                ariaLabel="Jenis hutang"
                value={debtType}
                onChange={(v) => setDebtType(v as DebtRecord["debtType"])}
                searchable={false}
                options={(Object.entries(DEBT_TYPE_LABELS) as Array<[DebtRecord["debtType"], string]>).map(
                  ([k, label]) => ({
                    value: k,
                    label,
                  })
                )}
              />
            </div>
            <div>
              <label htmlFor="d-int-type" className="field-label">
                Skema bunga
              </label>
              <FintechSelect
                id="d-int-type"
                ariaLabel="Skema bunga"
                value={interestType}
                onChange={(v) => setInterestType(v as InterestType)}
                searchable={false}
                options={[
                  { value: "effective", label: "Efektif / Anuitas" },
                  { value: "flat", label: "Flat" },
                  { value: "zero", label: "0% Tanpa Bunga" },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="d-principal" className="field-label">
                Pokok awal (IDR)
              </label>
              <IDRInput
                id="d-principal"
                required
                placeholder="5.000.000"
                value={principalAmount}
                onChange={setPrincipalAmount}
              />
            </div>
            <div>
              <label htmlFor="d-remaining" className="field-label">
                Sisa pokok saat ini (IDR)
              </label>
              <IDRInput
                id="d-remaining"
                placeholder="Sama dgn pokok jika kosong"
                value={remainingAmount}
                onChange={setRemainingAmount}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="d-rate" className="field-label">
                Bunga (% / tahun)
              </label>
              <input
                id="d-rate"
                type="number"
                step="0.1"
                min={0}
                disabled={interestType === "zero"}
                value={interestType === "zero" ? "0" : annualInterestRate}
                onChange={(e) => setAnnualInterestRate(e.target.value)}
                className="control-input tabular-nums-idr"
              />
            </div>
            <div>
              <label htmlFor="d-min" className="field-label">
                Cicilan min / bln
              </label>
              <IDRInput
                id="d-min"
                required
                placeholder="500.000"
                value={minimumPayment}
                onChange={setMinimumPayment}
              />
            </div>
            <div>
              <label htmlFor="d-due" className="field-label">
                Tgl jatuh tempo
              </label>
              <input
                id="d-due"
                type="number"
                min={1}
                max={31}
                required
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="control-input tabular-nums-idr"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="d-va-bank" className="field-label">
                Bank tujuan bayar (opsional)
              </label>
              <input
                id="d-va-bank"
                placeholder="Mis. BCA VA"
                value={paymentBankName}
                onChange={(e) => setPaymentBankName(e.target.value)}
                className="control-input"
              />
            </div>
            <div>
              <label htmlFor="d-va-num" className="field-label">
                No. Rekening / VA tujuan
              </label>
              <input
                id="d-va-num"
                placeholder="Nomor VA untuk salin cepat"
                value={paymentAccountNumber}
                onChange={(e) => setPaymentAccountNumber(e.target.value)}
                className="control-input font-mono-account"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="d-source" className="field-label">
                Rekening pembayar default
              </label>
              <FintechSelect
                id="d-source"
                ariaLabel="Rekening pembayar default"
                value={defaultSourceAccountId}
                onChange={setDefaultSourceAccountId}
                options={buildAccountOptions(accounts, {
                  privacyMode,
                  includeAllLabel: "Pilih nanti",
                })}
                searchPlaceholder="Cari rekening..."
              />
            </div>
            <div>
              <label htmlFor="d-prio" className="field-label">
                Urutan Custom Priority
              </label>
              <input
                id="d-prio"
                type="number"
                min={1}
                value={customPriority}
                onChange={(e) => setCustomPriority(e.target.value)}
                className="control-input tabular-nums-idr"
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
              {saving ? "Menyimpan..." : "Simpan Hutang"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(payDebt)}
        title={`Bayar Cicilan: ${payDebt?.name ?? ""}`}
        description="Saldo rekening sumber dan sisa cicilan kamu langsung berkurang otomatis."
        onClose={() => setPayDebt(null)}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label htmlFor="pay-src" className="field-label">
              Rekening sumber dana
            </label>
            <FintechSelect
              id="pay-src"
              ariaLabel="Rekening sumber dana"
              value={paySourceId}
              onChange={setPaySourceId}
              options={buildAccountOptions(accounts, { privacyMode })}
              searchPlaceholder="Cari rekening sumber..."
            />
          </div>
          <div>
            <label htmlFor="pay-amt" className="field-label">
              Total dibayar (IDR)
            </label>
            <IDRInput
              id="pay-amt"
              variant="hero"
              tone="expense"
              required
              placeholder="800.000"
              value={payAmount}
              onChange={setPayAmount}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="pay-int" className="field-label">
                Porsi bunga (opsional)
              </label>
              <IDRInput
                id="pay-int"
                value={payInterest}
                onChange={setPayInterest}
                placeholder="0"
              />
            </div>
            <div>
              <label htmlFor="pay-date" className="field-label">
                Tanggal bayar
              </label>
              <FintechDatePicker
                id="pay-date"
                ariaLabel="Tanggal bayar cicilan"
                value={payDate}
                onChange={setPayDate}
              />
            </div>
          </div>
          <div>
            <label htmlFor="pay-note" className="field-label">
              Catatan
            </label>
            <input
              id="pay-note"
              value={payNote}
              placeholder="Mis. Bayar cicilan bulan ini"
              onChange={(e) => setPayNote(e.target.value)}
              className="control-input"
            />
          </div>
          <div
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setPayDebt(null)} className="btn-secondary rounded-full px-5">
              Batal
            </button>
            <button type="submit" disabled={paySaving} className="btn-expense rounded-full px-6">
              {paySaving ? "Memproses..." : "Konfirmasi Pembayaran"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
