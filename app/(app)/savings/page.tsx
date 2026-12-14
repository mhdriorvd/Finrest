"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  calculateRule503020,
  EMERGENCY_FUND_PROFILES,
  type DependentStatus,
  type EmergencyFundCalculation,
} from "@/src/lib/finance/savings-planner";
import { formatDateID, formatIDR, getTodayISO } from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { SavingsGoalRecord } from "@/src/modules/savings/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import {
  AnimatedIDR,
  GsapProgressBar,
  GsapRevealSection,
} from "@/src/components/motion/GsapPrimitives";
import { BorderGlow, GlareHover, ShinyText, SpotlightCard } from "@/src/components/reactbits";
import { PlusIcon } from "@/src/components/ui/Icons";
import { AccountInlineBadge, BankLogoMark } from "@/src/components/ui/BankLogos";
import { BankMonogramBadge } from "@/src/components/ui/CategoryAvatar";
import {
  FintechDatePicker,
  FintechSelect,
  IDRInput,
  SegmentedControl,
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

interface SavingsApiResponse {
  goals: SavingsGoalRecord[];
  availableAccounts: AccountRecord[];
  accounts: AccountRecord[];
  emergency: {
    dependentStatus: DependentStatus;
    estimatedFromHistory: number;
    historyMonthsCount: number;
    emergencyGoal: SavingsGoalRecord | null;
    calculation: EmergencyFundCalculation;
  };
}

export default function SavingsPage() {
  const { theme, privacyMode } = useAppPreferences();
  const [data, setData] = useState<SavingsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [overrideEssential, setOverrideEssential] = useState("");
  const [overrideMonths, setOverrideMonths] = useState("");
  const [ruleIncome, setRuleIncome] = useState("10000000");

  const [formOpen, setFormOpen] = useState(false);
  const [goalName, setGoalName] = useState("");
  const [goalType, setGoalType] = useState<"emergency" | "general">("general");
  const [targetAmount, setTargetAmount] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [allocationMode, setAllocationMode] = useState<"percentage" | "fixed" | "target_based">(
    "fixed"
  );
  const [allocationValue, setAllocationValue] = useState("1000000");
  const [priority, setPriority] = useState<"high" | "medium" | "low">("high");
  const [createNewAccount, setCreateNewAccount] = useState(true);
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [newAccName, setNewAccName] = useState("");
  const [newAccBank, setNewAccBank] = useState("Bank Jago");
  const [newAccNumber, setNewAccNumber] = useState("");
  const [newAccBalance, setNewAccBalance] = useState("0");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [contribGoal, setContribGoal] = useState<SavingsGoalRecord | null>(null);
  const [contribSourceId, setContribSourceId] = useState("");
  const [contribAmount, setContribAmount] = useState("");
  const [contribDate, setContribDate] = useState(getTodayISO());
  const [contribNote, setContribNote] = useState("");
  const [contribSaving, setContribSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (overrideEssential) qs.set("monthlyEssential", overrideEssential);
      if (overrideMonths) qs.set("months", overrideMonths);
      const res = await apiRequest<SavingsApiResponse>(`/api/savings?${qs.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat pos tabungan.");
    } finally {
      setLoading(false);
    }
  }, [overrideEssential, overrideMonths]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openCreateGoal(preset?: { name: string; type: "emergency" | "general"; target: number }) {
    const avail = data?.availableAccounts ?? [];
    setGoalName(preset?.name ?? "");
    setGoalType(preset?.type ?? "general");
    setTargetAmount(preset?.target ? String(preset.target) : "");
    setTargetDate("");
    setAllocationMode("fixed");
    setAllocationValue("1000000");
    setPriority(preset?.type === "emergency" ? "high" : "medium");
    setCreateNewAccount(avail.length === 0);
    setSelectedAccountId(avail[0]?.id ?? "");
    setNewAccName(preset?.name ? `Rekening ${preset.name}` : "");
    setNewAccBank("Bank Jago");
    setNewAccNumber("");
    setNewAccBalance("0");
    setFormError(null);
    setFormOpen(true);
  }

  function openContribute(goal: SavingsGoalRecord) {
    const otherAcc = (data?.accounts ?? []).find((a) => a.id !== goal.accountId);
    setContribGoal(goal);
    setContribSourceId(otherAcc?.id ?? "");
    setContribAmount(goal.allocationMode === "fixed" && goal.allocationValue > 0 ? String(goal.allocationValue) : "500000");
    setContribDate(getTodayISO());
    setContribNote(`Setor rutin ${goal.name}`);
  }

  async function handleSaveGoal(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = createNewAccount
        ? {
            name: goalName,
            goalType,
            targetAmount: Math.round(Number(targetAmount) || 0),
            targetDate: targetDate || null,
            allocationMode,
            allocationValue: Math.max(0, Math.round(Number(allocationValue) || 0)),
            priority,
            newAccount: {
              name: newAccName || `Tabungan ${goalName}`,
              bankName: newAccBank,
              accountNumber: newAccNumber,
              accountHolder: "",
              initialBalance: Math.max(0, Math.round(Number(newAccBalance) || 0)),
              color: goalType === "emergency" ? "#065F46" : "#0F766E",
            },
          }
        : {
            name: goalName,
            goalType,
            accountId: selectedAccountId,
            targetAmount: Math.round(Number(targetAmount) || 0),
            targetDate: targetDate || null,
            allocationMode,
            allocationValue: Math.max(0, Math.round(Number(allocationValue) || 0)),
            priority,
          };

      await apiRequest("/api/savings", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setFormOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal membuat pos tabungan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleContribute(e: FormEvent) {
    e.preventDefault();
    if (!contribGoal) return;
    setContribSaving(true);
    try {
      await apiRequest(`/api/savings/${contribGoal.id}/contribute`, {
        method: "POST",
        body: JSON.stringify({
          sourceAccountId: contribSourceId,
          amount: Math.round(Number(contribAmount) || 0),
          adminFee: 0,
          date: contribDate,
          note: contribNote,
        }),
      });
      setContribGoal(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Setoran gagal dicatat.");
    } finally {
      setContribSaving(false);
    }
  }

  const rule503020 = calculateRule503020(Number(ruleIncome) || 0);
  const totalSaved = (data?.goals ?? []).reduce((s, g) => s + g.currentAmount, 0);
  const totalTarget = (data?.goals ?? []).reduce((s, g) => s + g.targetAmount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tabungan 1-ke-1 &amp; Dana Darurat</h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            Setiap pos tabungan punya 1 nomor rekening terpisah biar uang target kamu gak kecampur buat jajan.
          </p>
        </div>
        <button type="button" onClick={() => openCreateGoal()} className="btn-primary rounded-full px-5">
          <PlusIcon size={17} />
          <span>Buat Pos Tabungan</span>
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
            <p className="text-xs font-semibold text-white/80">Total Tabungan Terkumpul</p>
            <p className="mt-1 text-2xl sm:text-3xl font-extrabold tabular-nums-idr">
              <AnimatedIDR value={totalSaved} privacyMode={privacyMode} />
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-white/80">Total Target Seluruh Pos</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums-idr">
              <AnimatedIDR value={totalTarget} privacyMode={privacyMode} />
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-white/80">Pos Tabungan Aktif (1-ke-1)</p>
            <p className="mt-1 text-2xl font-extrabold">{data?.goals.length ?? 0} rekening khusus</p>
          </div>
        </div>
      </GlareHover>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Lagi muat pos tabungan dan hitung Dana Darurat..." />}

      {!loading && data && (
        <>
          {data.goals.length === 0 ? (
            <EmptyState
              title="Belum ada pos tabungan 1-ke-1"
              description="Bikin pos seperti Dana Darurat, DP Rumah, atau Liburan lalu sambungin ke nomor rekening khusus masing-masing."
              actionLabel="Buat Pos Tabungan Pertama"
              onAction={() => openCreateGoal()}
            />
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.goals.map((goal) => (
                <SpotlightCard
                  key={goal.id}
                  theme={theme}
                  spotlightColor={goal.goalType === "emergency" ? (theme === "dark" ? "#60a5fa" : "#2563eb") : "#0ea5e9"}
                  className="rounded-[22px] p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <BankMonogramBadge
                        bankName={goal.bankName}
                        color={goal.goalType === "emergency" ? "#065F46" : "#0F766E"}
                      />
                      <div className="min-w-0">
                        <h2 className="text-base font-bold truncate">{goal.name}</h2>
                        <p className="text-xs mt-0.5 truncate" style={{ color: "var(--text-secondary)" }}>
                          {goal.accountName} ({goal.bankName})
                        </p>
                      </div>
                    </div>
                    <StatusChip tone={goal.goalType === "emergency" || goal.progress.progressPercent >= 100 ? "success" : "neutral"}>
                      {goal.progress.progressPercent >= 100 ? (
                        <ShinyText
                          text="Target Tercapai"
                          color={theme === "dark" ? "#6ee7b7" : "#065f46"}
                          shineColor="#ffffff"
                          speed={2.4}
                          delay={1.8}
                        />
                      ) : goal.goalType === "emergency" ? (
                        <ShinyText
                          text="Dana Darurat"
                          color={theme === "dark" ? "#6ee7b7" : "#065f46"}
                          shineColor="#ffffff"
                          speed={2.6}
                          delay={2.2}
                        />
                      ) : (
                        `Prioritas ${goal.priority === "high" ? "tinggi" : goal.priority === "low" ? "rendah" : "sedang"}`
                      )}
                    </StatusChip>
                  </div>

                  <div
                    className="rounded-2xl px-3.5 py-3"
                    style={{ backgroundColor: "var(--bg-subtle)" }}
                  >
                    <p className="text-xs mb-1 font-medium" style={{ color: "var(--text-secondary)" }}>
                      Nomor rekening tujuan (1-ke-1):
                    </p>
                    <CopyAccountNumber
                      accountNumber={goal.accountNumber}
                      bankName={goal.bankName}
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs sm:text-sm tabular-nums-idr mb-1.5">
                      <span className="font-extrabold">
                        {formatIDR(goal.currentAmount, privacyMode)}
                      </span>
                      <span style={{ color: "var(--text-secondary)" }}>
                        Target {formatIDR(goal.targetAmount, privacyMode)} ({goal.progress.progressPercent}%)
                      </span>
                    </div>
                    <GsapProgressBar percent={goal.progress.progressPercent} heightClass="h-2.5" />
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                    <span>
                      Sisa target: {formatIDR(goal.progress.remainingAmount, privacyMode)}
                    </span>
                    {goal.targetDate && <span>Target: {formatDateID(goal.targetDate)}</span>}
                    {goal.progress.requiredMonthlyContribution !== null && (
                      <span>
                        Butuh {formatIDR(goal.progress.requiredMonthlyContribution, privacyMode)}/bln
                      </span>
                    )}
                  </div>

                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => openContribute(goal)}
                      disabled={data.accounts.length < 2}
                      className="btn-primary rounded-full px-5 text-sm"
                    >
                      Setor ke Rekening Ini
                    </button>
                  </div>
                </SpotlightCard>
              ))}
            </section>
          )}

          <GsapRevealSection className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <BorderGlow
              borderRadius={22}
              isLight={theme === "light"}
              backgroundColor={theme === "dark" ? "#101726" : "#ffffff"}
              colors={["#2563eb", "#60a5fa", "#0ea5e9"]}
              glowColor="217 91 60"
              glowIntensity={theme === "dark" ? 0.72 : 0.36}
              fillOpacity={theme === "dark" ? 0.2 : 0.1}
              contentClassName="p-5 sm:p-6 space-y-4"
              animated
            >
              <div>
                <h2 className="text-lg font-bold">Kalkulator Dana Darurat</h2>
                <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
                  Profil kamu: {EMERGENCY_FUND_PROFILES[data.emergency.dependentStatus].label}.
                  {data.emergency.historyMonthsCount > 0
                    ? ` Rata-rata pengeluaran wajib dari ${data.emergency.historyMonthsCount} bulan terakhir: ${formatIDR(data.emergency.estimatedFromHistory, privacyMode)}.`
                    : " Belum ada riwayat pengeluaran wajib; isi estimasi manual di bawah."}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="ef-monthly" className="field-label">
                    Pengeluaran wajib / bulan (IDR)
                  </label>
                  <IDRInput
                    id="ef-monthly"
                    placeholder={String(data.emergency.calculation.monthlyEssentialExpense || 3000000)}
                    value={overrideEssential}
                    onChange={setOverrideEssential}
                  />
                </div>
                <div>
                  <label htmlFor="ef-months" className="field-label">
                    Pengali bulan (3 - 12 bulan)
                  </label>
                  <input
                    id="ef-months"
                    type="number"
                    min={1}
                    max={24}
                    placeholder={String(data.emergency.calculation.targetMonths)}
                    value={overrideMonths}
                    onChange={(e) => setOverrideMonths(e.target.value)}
                    className="control-input tabular-nums-idr"
                  />
                </div>
              </div>

              <div
                className="rounded-2xl p-4 space-y-1.5 text-sm tabular-nums-idr"
                style={{ backgroundColor: "var(--brand-tint)", color: "var(--brand-text-on-tint)" }}
              >
                <p>
                  Target ideal ({data.emergency.calculation.targetMonths}x):{" "}
                  <strong>{formatIDR(data.emergency.calculation.recommendedTarget, privacyMode)}</strong>
                </p>
                <p>
                  Terkumpul saat ini:{" "}
                  <strong>{formatIDR(data.emergency.calculation.currentEmergencyBalance, privacyMode)}</strong>{" "}
                  ({data.emergency.calculation.coverageMonths} bulan)
                </p>
                <p>
                  Kekurangan: <strong>{formatIDR(data.emergency.calculation.shortfall, privacyMode)}</strong>
                </p>
              </div>

              {!data.emergency.emergencyGoal && data.emergency.calculation.recommendedTarget > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    openCreateGoal({
                      name: "Dana Darurat",
                      type: "emergency",
                      target: data.emergency.calculation.recommendedTarget,
                    })
                  }
                  className="btn-primary w-full rounded-full"
                >
                  Terapkan sebagai Pos Dana Darurat (1-ke-1)
                </button>
              )}
            </BorderGlow>

            <SpotlightCard theme={theme} className="rounded-[22px] p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold">Simulasi Alokasi 50 / 30 / 20</h2>
                <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
                  Cek pembagian gaji bulanan kamu buat Kebutuhan Wajib (50%), Keinginan (30%), serta Tabungan &amp; Cicilan (20%).
                </p>
              </div>
              <div>
                <label htmlFor="rule-income" className="field-label">
                  Simulasi pemasukan bulanan (IDR)
                </label>
                <IDRInput
                  id="rule-income"
                  value={ruleIncome}
                  onChange={setRuleIncome}
                  placeholder="10.000.000"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums-idr">
                <div className="rounded-xl p-3" style={{ backgroundColor: "var(--bg-subtle)" }}>
                  <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                    50% Wajib
                  </p>
                  <p className="mt-1 text-sm font-extrabold">{formatIDR(rule503020.needs, privacyMode)}</p>
                </div>
                <div className="rounded-xl p-3" style={{ backgroundColor: "var(--bg-subtle)" }}>
                  <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                    30% Keinginan
                  </p>
                  <p className="mt-1 text-sm font-extrabold">{formatIDR(rule503020.wants, privacyMode)}</p>
                </div>
                <div
                  className="rounded-xl p-3"
                  style={{ backgroundColor: "var(--brand-tint)", color: "var(--brand-text-on-tint)" }}
                >
                  <p className="text-xs font-semibold">20% Tabungan/Hutang</p>
                  <p className="mt-1 text-sm font-extrabold">
                    {formatIDR(rule503020.savingsAndDebt, privacyMode)}
                  </p>
                </div>
              </div>
            </SpotlightCard>
          </GsapRevealSection>
        </>
      )}

      <Modal
        open={formOpen}
        title="Buat Pos Tabungan 1-ke-1"
        description="Aturan 1-ke-1: setiap pos tabungan aktif harus pakai 1 nomor rekening sendiri."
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
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="sg-name" className="field-label">
                Nama pos tabungan
              </label>
              <input
                id="sg-name"
                required
                placeholder="Mis. Dana Darurat atau DP Rumah"
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                className="control-input"
              />
            </div>
            <div>
              <label htmlFor="sg-type" className="field-label">
                Jenis pos
              </label>
              <FintechSelect
                id="sg-type"
                ariaLabel="Jenis pos tabungan"
                value={goalType}
                onChange={(v) => setGoalType(v as "emergency" | "general")}
                searchable={false}
                options={[
                  { value: "general", label: "Tujuan Umum" },
                  { value: "emergency", label: "Dana Darurat" },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="sg-target" className="field-label">
                Target nominal (IDR)
              </label>
              <IDRInput
                id="sg-target"
                required
                placeholder="10.000.000"
                value={targetAmount}
                onChange={setTargetAmount}
              />
            </div>
            <div>
              <label htmlFor="sg-date" className="field-label">
                Tanggal target (opsional)
              </label>
              <FintechDatePicker
                id="sg-date"
                ariaLabel="Tanggal target tabungan"
                clearable
                placeholder="Opsional"
                value={targetDate}
                onChange={setTargetDate}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="sg-mode" className="field-label">
                Mode setoran
              </label>
              <FintechSelect
                id="sg-mode"
                ariaLabel="Mode setoran"
                value={allocationMode}
                onChange={(v) =>
                  setAllocationMode(v as "percentage" | "fixed" | "target_based")
                }
                searchable={false}
                options={[
                  { value: "fixed", label: "Nominal Tetap", description: "Pay Yourself First" },
                  { value: "percentage", label: "Persentase (%)", description: "Porsi dari gaji" },
                  { value: "target_based", label: "Target-Based", description: "Hitung dari tenggat" },
                ]}
              />
            </div>
            <div>
              <label htmlFor="sg-val" className="field-label">
                {allocationMode === "percentage" ? "Persentase (%)" : "Setoran / bln (IDR)"}
              </label>
              {allocationMode === "percentage" ? (
                <input
                  id="sg-val"
                  type="number"
                  min={0}
                  max={100}
                  value={allocationValue}
                  onChange={(e) => setAllocationValue(e.target.value)}
                  className="control-input tabular-nums-idr"
                />
              ) : (
                <IDRInput
                  id="sg-val"
                  value={allocationValue}
                  onChange={setAllocationValue}
                  placeholder="1.000.000"
                />
              )}
            </div>
            <div>
              <label htmlFor="sg-prio" className="field-label">
                Prioritas
              </label>
              <FintechSelect
                id="sg-prio"
                ariaLabel="Prioritas pos tabungan"
                value={priority}
                onChange={(v) => setPriority(v as "high" | "medium" | "low")}
                searchable={false}
                options={[
                  { value: "high", label: "Tinggi" },
                  { value: "medium", label: "Sedang" },
                  { value: "low", label: "Rendah" },
                ]}
              />
            </div>
          </div>

          <div
            className="rounded-2xl p-3.5 space-y-3"
            style={{
              backgroundColor: "var(--bg-subtle)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <SegmentedControl
              layoutId="sg-account-mode"
              size="sm"
              value={createNewAccount ? "new" : "existing"}
              onChange={(v) => {
                if (v === "existing" && (data?.availableAccounts.length ?? 0) === 0) return;
                setCreateNewAccount(v === "new");
              }}
              options={[
                { value: "new", label: "Buat Rekening Baru", tone: "brand" },
                {
                  value: "existing",
                  label: `Rekening Kosong (${data?.availableAccounts.length ?? 0})`,
                  tone: "brand",
                },
              ]}
            />

            {createNewAccount ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-acc-name" className="field-label">
                    Label rekening baru
                  </label>
                  <input
                    id="new-acc-name"
                    required
                    placeholder="Mis. Jago DP Rumah"
                    value={newAccName}
                    onChange={(e) => setNewAccName(e.target.value)}
                    className="control-input"
                  />
                </div>
                <div className="sm:col-span-2">
                  <span className="field-label">Pilih cepat bank tabungan</span>
                  <div className="flex flex-wrap gap-1.5">
                    {["Bank Jago", "SeaBank", "Blu by BCA Digital", "BCA", "Mandiri", "BSI", "Superbank"].map(
                      (b) => {
                        const active = newAccBank.toLowerCase() === b.toLowerCase();
                        return (
                          <button
                            key={b}
                            type="button"
                            onClick={() => setNewAccBank(b)}
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors"
                            style={{
                              backgroundColor: active ? "var(--brand-tint)" : "var(--bg-surface)",
                              color: active ? "var(--brand-text-on-tint)" : "var(--text-primary)",
                              border: active
                                ? "1px solid var(--brand-primary)"
                                : "1px solid var(--border-input)",
                            }}
                          >
                            <BankLogoMark bankName={b} size="xs" />
                            <span>{b.replace(" by BCA Digital", "")}</span>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
                <div>
                  <label htmlFor="new-acc-bank" className="field-label">
                    Nama bank / e-wallet
                  </label>
                  <input
                    id="new-acc-bank"
                    required
                    value={newAccBank}
                    onChange={(e) => setNewAccBank(e.target.value)}
                    className="control-input"
                  />
                </div>
                <div>
                  <label htmlFor="new-acc-num" className="field-label">
                    Nomor rekening khusus (wajib)
                  </label>
                  <input
                    id="new-acc-num"
                    required
                    minLength={4}
                    placeholder="Mis. 1029000888"
                    value={newAccNumber}
                    onChange={(e) => setNewAccNumber(e.target.value)}
                    className="control-input font-mono-account"
                  />
                </div>
                <div>
                  <label htmlFor="new-acc-bal" className="field-label">
                    Saldo awal saat ini (IDR)
                  </label>
                  <IDRInput
                    id="new-acc-bal"
                    value={newAccBalance}
                    onChange={setNewAccBalance}
                    placeholder="0"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="sg-acc" className="field-label">
                  Pilih rekening khusus yang belum terpakai
                </label>
                <FintechSelect
                  id="sg-acc"
                  ariaLabel="Pilih rekening khusus"
                  value={selectedAccountId}
                  onChange={setSelectedAccountId}
                  options={buildAccountOptions(data?.availableAccounts ?? [], { privacyMode })}
                  searchPlaceholder="Cari rekening..."
                />
              </div>
            )}
          </div>

          <div
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary rounded-full px-5">
              Batal
            </button>
            <button type="submit" disabled={saving} className="btn-primary rounded-full px-6">
              {saving ? "Menyimpan..." : "Simpan Pos Tabungan"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(contribGoal)}
        title={`Setor ke ${contribGoal?.name ?? ""}`}
        description={`Rekening tujuan: ${contribGoal?.bankName ?? ""} · ${contribGoal?.accountNumber ?? ""}`}
        onClose={() => setContribGoal(null)}
      >
        <form onSubmit={handleContribute} className="space-y-4">
          {(() => {
            const srcAcc = (data?.accounts ?? []).find((a) => a.id === contribSourceId);
            if (!contribGoal) return null;
            return (
              <div
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                {srcAcc ? (
                  <AccountInlineBadge bankName={srcAcc.bankName} label={srcAcc.name} />
                ) : (
                  <span style={{ color: "var(--text-secondary)" }}>Pilih sumber</span>
                )}
                <span className="font-bold" style={{ color: "var(--brand-primary)" }}>
                  -&gt;
                </span>
                <AccountInlineBadge
                  bankName={contribGoal.bankName}
                  label={contribGoal.accountName || contribGoal.name}
                />
              </div>
            );
          })()}
          <div>
            <label htmlFor="c-src" className="field-label">
              Dari rekening sumber
            </label>
            <FintechSelect
              id="c-src"
              ariaLabel="Dari rekening sumber"
              value={contribSourceId}
              onChange={setContribSourceId}
              options={buildAccountOptions(data?.accounts ?? [], {
                privacyMode,
                excludeId: contribGoal?.accountId,
              })}
              searchPlaceholder="Cari rekening sumber..."
            />
          </div>
          <div>
            <label htmlFor="c-amt" className="field-label">
              Nominal setoran (IDR)
            </label>
            <IDRInput
              id="c-amt"
              variant="hero"
              required
              placeholder="500.000"
              value={contribAmount}
              onChange={setContribAmount}
              quickAmounts={[100_000, 500_000, 1_000_000]}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="c-date" className="field-label">
                Tanggal transfer
              </label>
              <FintechDatePicker
                id="c-date"
                ariaLabel="Tanggal transfer"
                value={contribDate}
                onChange={setContribDate}
              />
            </div>
            <div>
              <label htmlFor="c-note" className="field-label">
                Catatan
              </label>
              <input
                id="c-note"
                value={contribNote}
                placeholder="Mis. Setoran rutin bulanan"
                onChange={(e) => setContribNote(e.target.value)}
                className="control-input"
              />
            </div>
          </div>
          <div
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setContribGoal(null)} className="btn-secondary rounded-full px-5">
              Batal
            </button>
            <button type="submit" disabled={contribSaving} className="btn-primary rounded-full px-6">
              {contribSaving ? "Memproses..." : "Catat Setoran"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
