"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  formatDateID,
  formatIDR,
  formatMonthLabelID,
  formatSignedIDR,
} from "@/src/lib/format/currency";
import type { AnalyticsOverview } from "@/src/modules/analytics/service";
import {
  AnimatedIDR,
  GsapHealthRing,
  GsapProgressBar,
  GsapRevealSection,
} from "@/src/components/motion/GsapPrimitives";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { BankMonogramBadge, CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import { AccountInlineBadge, QrisChipBadge } from "@/src/components/ui/BankLogos";
import { parseQrisNote } from "@/src/lib/format/qris";
import {
  CashflowIcon,
  DebtIcon,
  EyeIcon,
  EyeOffIcon,
  PaydayIcon,
  TransferIcon,
} from "@/src/components/ui/Icons";
import {
  CopyAccountNumber,
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  StatusChip,
} from "@/src/components/ui/Primitives";

function CashflowSparkline({ values }: { values: readonly number[] }) {
  const pathData = useMemo(() => {
    const pts = values.length >= 2 ? values : [0, 0];
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = max - min || 1;
    const width = 220;
    const height = 56;
    const coords = pts.map((v, idx) => {
      const x = (idx / Math.max(1, pts.length - 1)) * width;
      const y = height - 8 - ((v - min) / span) * (height - 16);
      return { x, y };
    });
    const line = coords
      .map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");
    const area = `${line} L${width},${height} L0,${height} Z`;
    const last = coords[coords.length - 1] ?? { x: width, y: height / 2 };
    return { line, area, last };
  }, [values]);

  return (
    <svg
      width="220"
      height="56"
      viewBox="0 0 220 56"
      fill="none"
      className="w-full max-w-[220px] h-14 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="finrestSparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={pathData.area} fill="url(#finrestSparkFill)" />
      <path
        d={pathData.line}
        stroke="#A7F3D0"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={pathData.last.x} cy={pathData.last.y} r="6" fill="#FFFFFF" fillOpacity="0.26" />
      <circle cx={pathData.last.x} cy={pathData.last.y} r="3.4" fill="#FFFFFF" />
    </svg>
  );
}

export default function DashboardPage() {
  const { privacyMode, togglePrivacyMode } = useAppPreferences();
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AnalyticsOverview>("/api/analytics?range=6");
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat ringkasan finansial.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading) {
    return <LoadingPanel label="Lagi nyiapin ringkasan keuangan kamu..." />;
  }
  if (error || !data) {
    return <ErrorPanel message={error ?? "Data belum tersedia."} onRetry={loadData} />;
  }

  const sparkValues = data.trends.map((t) => t.surplus);

  return (
    <div className="space-y-7">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="hero-emerald-card lg:col-span-8 rounded-[26px] p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs sm:text-sm font-semibold text-white/80">
                  Total Aset Bersih · {formatMonthLabelID(data.month)}
                </p>
                <span className="hero-glass-tile rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white">
                  DTI {data.kpi.dtiPercent}%
                </span>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <h1 className="text-3xl sm:text-[2.6rem] font-extrabold tabular-nums-idr tracking-tight leading-none">
                  <AnimatedIDR value={data.kpi.netWorth} privacyMode={privacyMode} />
                </h1>
                <button
                  type="button"
                  onClick={togglePrivacyMode}
                  aria-label={privacyMode ? "Tampilkan angka saldo" : "Sembunyikan angka saldo"}
                  className="hero-glass-btn inline-flex h-10 w-10 items-center justify-center rounded-full"
                >
                  {privacyMode ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                </button>
              </div>
            </div>

            <div className="hidden sm:flex flex-col items-end">
              <span className="text-[11px] font-semibold text-white/75 mb-1">
                Tren surplus 6 bulan
              </span>
              <CashflowSparkline values={sparkValues} />
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="hero-glass-tile rounded-[18px] px-4 py-3 tabular-nums-idr text-white">
              <p className="text-[11px] font-medium text-white/80">
                Total Saldo
              </p>
              <p className="mt-0.5 text-base sm:text-lg font-extrabold">
                <AnimatedIDR value={data.kpi.totalAssets} privacyMode={privacyMode} />
              </p>
            </div>
            <div className="hero-glass-tile rounded-[18px] px-4 py-3 tabular-nums-idr text-white">
              <p className="text-[11px] font-medium text-white/80">
                Sisa Cicilan
              </p>
              <p className="mt-0.5 text-base sm:text-lg font-extrabold">
                <AnimatedIDR value={data.kpi.totalDebt} privacyMode={privacyMode} />
              </p>
            </div>
            <div className="hero-glass-tile col-span-2 sm:col-span-1 rounded-[18px] px-4 py-3 tabular-nums-idr text-white">
              <p className="text-[11px] font-medium text-white/80">
                Surplus Bulan Ini
              </p>
              <p className="mt-0.5 text-base sm:text-lg font-extrabold">
                <AnimatedIDR value={data.kpi.monthlySurplus} signed privacyMode={privacyMode} />{" "}
                <span
                  className={`text-xs font-semibold ${
                    data.kpi.monthlySurplus >= 0 ? "text-emerald-200" : "text-red-200"
                  }`}
                >
                  ({data.kpi.savingsRatePercent}%)
                </span>
              </p>
            </div>
          </div>
        </section>

        <section className="surface-card lg:col-span-4 rounded-[26px] p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                Skor Keuangan
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight">
                {data.healthScore.gradeLabel}
              </h2>
              <p className="text-xs mt-1 font-medium" style={{ color: "var(--text-secondary)" }}>
                Dana aman buat {data.burnRate.runwayMonths} bulan
              </p>
            </div>
            <GsapHealthRing score={data.healthScore.totalScore} size={68} />
          </div>

          <div className="space-y-2.5 text-xs">
            {data.healthScore.pillars.map((p) => {
              const pct = p.status === "not_configured" ? 0 : Math.round((p.score / p.maxScore) * 100);
              return (
                <div key={p.key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                      {p.label}
                    </span>
                    <span className="font-bold tabular-nums-idr">
                      {p.status === "not_configured" ? "Belum diatur" : `${p.score}/${p.maxScore}`}
                    </span>
                  </div>
                  <div
                    className="h-1.5 w-full rounded-full overflow-hidden"
                    style={{ backgroundColor: "var(--bg-subtle)" }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor:
                          p.status === "critical"
                            ? "var(--status-danger)"
                            : p.status === "warning"
                              ? "var(--status-warning)"
                              : "var(--brand-primary)",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <Link href="/analytics" className="btn-secondary w-full rounded-full text-xs">
            Lihat Analitik 6-12 Bulan
          </Link>
        </section>
      </div>

      <section aria-label="Aksi cepat" className="grid grid-cols-4 gap-3 sm:gap-5 max-w-2xl">
        {[
          { href: "/transactions?new=1", label: "Catat Kas", icon: CashflowIcon, primary: true },
          { href: "/accounts", label: "Transfer", icon: TransferIcon, primary: false },
          { href: "/planner", label: "Payday", icon: PaydayIcon, primary: false },
          { href: "/debts", label: "Cicilan", icon: DebtIcon, primary: false },
        ].map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className="group flex flex-col items-center gap-2 text-center"
            >
              <span
                className="glass-pill inline-flex h-14 w-14 items-center justify-center rounded-full transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-95"
                style={
                  action.primary
                    ? {
                        backgroundColor: "var(--brand-primary)",
                        color: "var(--brand-btn-text)",
                        borderColor: "rgba(255, 255, 255, 0.25)",
                      }
                    : {
                        color: "var(--brand-primary)",
                      }
                }
              >
                <Icon size={21} />
              </span>
              <span className="text-xs sm:text-sm font-semibold">{action.label}</span>
            </Link>
          );
        })}
      </section>

      {(data.budgetAlerts.length > 0 || data.reminders.length > 0) && (
        <section
          className={
            data.reminders.length > 0 && data.budgetAlerts.length > 0
              ? "grid grid-cols-1 lg:grid-cols-2 gap-5"
              : "grid grid-cols-1 gap-5"
          }
        >
          {data.reminders.length > 0 && (
            <div className="surface-card rounded-[22px] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Tagihan Dekat</h2>
                <Link
                  href="/recurring"
                  className="text-xs font-bold"
                  style={{ color: "var(--brand-primary)" }}
                >
                  Lihat semua
                </Link>
              </div>
              <ul className="space-y-3">
                {data.reminders.slice(0, 4).map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryAvatar name={r.title} type={r.type} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">{r.title}</p>
                        <div
                          className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {r.paymentBankName && (
                            <AccountInlineBadge
                              bankName={r.paymentBankName}
                              label={r.paymentBankName}
                            />
                          )}
                          <span>
                            {r.paymentBankName ? "· " : ""}
                            {formatDateID(r.dueDate)} · {r.urgencyLabel}
                          </span>
                        </div>
                      </div>
                    </div>
                    <span className="text-sm font-extrabold tabular-nums-idr shrink-0">
                      {formatIDR(r.amount, privacyMode)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data.budgetAlerts.length > 0 && (
            <div className="surface-card rounded-[22px] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Budget Hampir Penuh</h2>
                <Link
                  href="/budgets"
                  className="text-xs font-bold"
                  style={{ color: "var(--brand-primary)" }}
                >
                  Atur budget
                </Link>
              </div>
              <ul className="space-y-3">
                {data.budgetAlerts.slice(0, 4).map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryAvatar name={b.categoryName} type="expense" size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">{b.categoryName}</p>
                        <p className="text-xs tabular-nums-idr" style={{ color: "var(--text-secondary)" }}>
                          {formatIDR(b.spentAmount, privacyMode)} dari {formatIDR(b.limitAmount, privacyMode)}
                        </p>
                      </div>
                    </div>
                    <StatusChip tone={b.status === "overbudget" ? "danger" : "warning"}>
                      {b.usagePercent}%
                    </StatusChip>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <GsapRevealSection>
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight">Rekening Kamu</h2>
            <Link
              href="/accounts"
              className="text-xs font-bold"
              style={{ color: "var(--brand-primary)" }}
            >
              Kelola rekening
            </Link>
          </div>
          {data.accounts.length === 0 ? (
            <EmptyState
              title="Belum ada rekening terdaftar"
              description="Tambah dulu rekening gaji, e-wallet, atau rekening tabungan kamu di halaman Rekening."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.accounts.slice(0, 6).map((acc) => (
                <div key={acc.id} className="surface-card rounded-[22px] p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <BankMonogramBadge bankName={acc.bankName} color={acc.color} />
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">{acc.name}</p>
                      <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                        {acc.bankName}
                      </p>
                    </div>
                  </div>
                  <p className="text-2xl font-extrabold tabular-nums-idr tracking-tight">
                    {formatIDR(acc.currentBalance, privacyMode)}
                  </p>
                  <CopyAccountNumber accountNumber={acc.accountNumber} bankName={acc.bankName} compact />
                </div>
              ))}
            </div>
          )}
        </section>
      </GsapRevealSection>

      <GsapRevealSection delay={0.05} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="surface-card rounded-[22px] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Pos Tabungan 1-ke-1</h2>
            <Link
              href="/savings"
              className="text-xs font-bold"
              style={{ color: "var(--brand-primary)" }}
            >
              Lihat semua
            </Link>
          </div>
          {data.savingsGoals.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              Belum ada pos tabungan. Yuk bikin Dana Darurat atau target lain pakai rekening terpisah.
            </p>
          ) : (
            <ul className="space-y-4">
              {data.savingsGoals.slice(0, 4).map((g) => (
                <li key={g.id} className="flex items-center gap-3.5">
                  <CategoryAvatar name={g.name} type="saving_contribution" size="sm" />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-bold truncate">{g.name}</span>
                      <span className="font-bold tabular-nums-idr text-xs">
                        {g.progress.progressPercent}%
                      </span>
                    </div>
                    <GsapProgressBar percent={g.progress.progressPercent} heightClass="h-2" />
                    <div className="flex justify-between items-center text-xs tabular-nums-idr" style={{ color: "var(--text-secondary)" }}>
                      <AccountInlineBadge bankName={g.bankName} label={g.bankName} />
                      <span>
                        {formatIDR(g.currentAmount, privacyMode)} / {formatIDR(g.targetAmount, privacyMode)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="surface-card rounded-[22px] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Cashflow Terbaru</h2>
            <Link
              href="/transactions"
              className="text-xs font-bold"
              style={{ color: "var(--brand-primary)" }}
            >
              Lihat semua
            </Link>
          </div>
          {data.recentTransactions.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              Belum ada transaksi bulan ini. Klik + Catat buat mulai rekam pemasukan atau jajan hari ini.
            </p>
          ) : (
            <ul className="space-y-3.5">
              {data.recentTransactions.slice(0, 5).map((tx) => {
                const isPos = tx.type === "income";
                const isNeutral = tx.type === "transfer" || tx.type === "saving_contribution";
                const parsedNote = parseQrisNote(tx.note);
                const title = parsedNote.cleanNote || tx.categoryName || tx.type;
                return (
                  <li key={tx.id} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryAvatar
                        name={tx.categoryName || title}
                        type={tx.type}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="text-sm font-bold truncate">{title}</p>
                          {parsedNote.isQris && <QrisChipBadge />}
                        </div>
                        <div
                          className="mt-1 flex flex-wrap items-center gap-1.5 text-xs"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          <span>{formatDateID(tx.date)}</span>
                          <span>·</span>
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
                        </div>
                      </div>
                    </div>
                    <span
                      className="text-sm font-extrabold tabular-nums-idr shrink-0"
                      style={{
                        color: isPos
                          ? "var(--status-success)"
                          : isNeutral
                            ? "var(--text-primary)"
                            : "var(--status-danger)",
                      }}
                    >
                      {isNeutral
                        ? formatIDR(tx.amount, privacyMode)
                        : formatSignedIDR(isPos ? tx.amount : -tx.amount, privacyMode)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </GsapRevealSection>
    </div>
  );
}
