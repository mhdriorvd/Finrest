"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiRequest } from "@/src/lib/api/client";
import { formatIDR, formatMonthLabelID, getCurrentMonthISO } from "@/src/lib/format/currency";
import type { AnalyticsOverview } from "@/src/modules/analytics/service";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { GsapRevealSection } from "@/src/components/motion/GsapPrimitives";
import { MotionTabPill } from "@/src/components/motion/MotionPrimitives";
import { ErrorPanel, LoadingPanel, StatusChip } from "@/src/components/ui/Primitives";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import { FintechMonthPicker } from "@/src/components/ui/FormControls";

export default function AnalyticsPage() {
  const { privacyMode } = useAppPreferences();
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [range, setRange] = useState<6 | 12>(6);
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AnalyticsOverview>(
        `/api/analytics?month=${month}&range=${range}`
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat analitik.");
    } finally {
      setLoading(false);
    }
  }, [month, range]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analitik &amp; Skor Keuangan</h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            Cek tren cashflow 6-12 bulan, kategori paling boros, Burn Rate, dan skor 4 pilar kamu.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FintechMonthPicker
            id="an-month"
            ariaLabel="Bulan acuan analitik"
            value={month}
            onChange={setMonth}
            className="w-[218px]"
          />
          <div
            className="inline-flex rounded-full p-1"
            style={{ backgroundColor: "var(--bg-subtle)" }}
            role="tablist"
            aria-label="Rentang bulan"
          >
            {([6, 12] as const).map((r) => (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={range === r}
                onClick={() => setRange(r)}
                className="relative min-h-[36px] rounded-full px-3.5 text-xs font-bold"
                style={{
                  color: range === r ? "var(--brand-btn-text)" : "var(--text-primary)",
                }}
              >
                {range === r && (
                  <MotionTabPill
                    layoutId="analytics-range-pill"
                    className="absolute inset-0 rounded-full"
                    style={{ backgroundColor: "var(--brand-primary)" }}
                  />
                )}
                <span className="relative z-10">{r} Bulan</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Lagi hitung tren dan skor keuangan kamu..." />}

      {!loading && data && (
        <>
          <section className="hero-emerald-card rounded-[26px] p-6 sm:p-7">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
              <div>
                <p className="text-xs font-semibold text-white/80">
                  Skor Keuangan ({formatMonthLabelID(data.month)})
                </p>
                <p className="mt-1 text-4xl font-extrabold tabular-nums-idr">
                  {data.healthScore.totalScore} / 100
                </p>
                <p className="mt-1 text-sm font-semibold text-white/90">
                  Status: {data.healthScore.gradeLabel}
                </p>
              </div>
              <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {data.healthScore.pillars.map((p) => (
                  <div key={p.key} className="hero-glass-tile rounded-2xl p-3.5">
                    <p className="text-[11px] font-semibold text-white/80">{p.label}</p>
                    <p className="mt-1 text-lg font-extrabold tabular-nums-idr">
                      {p.status === "not_configured" ? "-" : `${p.score}/${p.maxScore}`}
                    </p>
                    <p className="mt-0.5 text-[11px] text-white/80">{p.metricText}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {data.healthScore.recommendations.length > 0 && (
            <section className="surface-card rounded-[22px] p-5 sm:p-6 space-y-3">
              <h2 className="text-base font-bold">Langkah yang Bisa Kamu Ambil</h2>
              <ul className="space-y-2 text-sm">
                {data.healthScore.recommendations.map((rec, i) => (
                  <li
                    key={i}
                    className="rounded-2xl p-3.5"
                    style={{ backgroundColor: "var(--bg-subtle)" }}
                  >
                    {rec}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <GsapRevealSection>
            <section className="surface-card rounded-[22px] p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">
                    Uang Masuk vs Uang Keluar ({range} Bulan Terakhir)
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    Lihat apakah cashflow kamu konsisten surplus tiap bulan.
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" aria-hidden="true" />
                    <span style={{ color: "var(--status-success)" }}>Pemasukan</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" aria-hidden="true" />
                    <span style={{ color: "var(--status-danger)" }}>Pengeluaran</span>
                  </span>
                </div>
              </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.trends} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="label" tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
                  <YAxis
                    tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
                    tickFormatter={(v: number) =>
                      privacyMode ? "•••" : `${Math.round(v / 1_000_000)}jt`
                    }
                  />
                  <Tooltip
                    formatter={(value: unknown) => formatIDR(Number(value) || 0, privacyMode)}
                    contentStyle={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                      borderRadius: "10px",
                      color: "var(--text-primary)",
                    }}
                  />
                  <Bar dataKey="income" name="Uang Masuk" fill="#059669" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expense" name="Uang Keluar" fill="#DC2626" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            </section>
          </GsapRevealSection>

          <GsapRevealSection delay={0.06} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="surface-card rounded-[22px] p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base font-bold">
                  Pengeluaran per Kategori ({formatMonthLabelID(data.month)})
                </h2>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                  Bandingin pengeluaran bulan ini sama rata-rata 3 bulan terakhir.
                </p>
              </div>
              {data.categoryBreakdown.length === 0 ? (
                <p className="text-sm py-8 text-center" style={{ color: "var(--text-secondary)" }}>
                  Belum ada data pengeluaran pada periode ini.
                </p>
              ) : (
                <>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.categoryBreakdown}
                          dataKey="amount"
                          nameKey="categoryName"
                          innerRadius={52}
                          outerRadius={84}
                          paddingAngle={2}
                        >
                          {data.categoryBreakdown.map((entry) => (
                            <Cell key={entry.categoryId} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value: unknown) => formatIDR(Number(value) || 0, privacyMode)}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="space-y-2.5 text-xs sm:text-sm tabular-nums-idr">
                    {data.categoryBreakdown.slice(0, 6).map((c) => (
                      <li key={c.categoryId} className="flex items-center justify-between gap-2.5">
                        <span className="inline-flex items-center gap-2.5 truncate">
                          <CategoryAvatar name={c.categoryName} size="sm" />
                          <span className="truncate font-semibold">{c.categoryName}</span>
                        </span>
                        <span className="shrink-0 text-right">
                          <strong>{formatIDR(c.amount, privacyMode)}</strong>{" "}
                          <span style={{ color: "var(--text-secondary)" }}>({c.sharePercent}%)</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            <section className="surface-card rounded-[22px] p-5 sm:p-6 space-y-4">
              <h2 className="text-base font-bold">Burn Rate &amp; Daya Tahan Saldo</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 tabular-nums-idr">
                <div className="rounded-2xl p-4" style={{ backgroundColor: "var(--bg-subtle)" }}>
                  <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                    Rata-rata Pengeluaran / Bulan
                  </p>
                  <p className="mt-1 text-xl font-extrabold">
                    {formatIDR(data.burnRate.averageMonthlyExpense, privacyMode)}
                  </p>
                </div>
                <div className="rounded-2xl p-4" style={{ backgroundColor: "var(--bg-subtle)" }}>
                  <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                    Dana Bertahan (Runway)
                  </p>
                  <p className="mt-1 text-xl font-extrabold">
                    {data.burnRate.runwayMonths} bulan
                  </p>
                </div>
              </div>
              <div className="space-y-2 text-sm" style={{ color: "var(--text-secondary)" }}>
                <p>
                  Total saldo rekening aktif kamu sekarang:{" "}
                  <strong style={{ color: "var(--text-primary)" }}>
                    {formatIDR(data.burnRate.liquidAssets, privacyMode)}
                  </strong>
                  .
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <StatusChip tone={data.kpi.dtiPercent <= 30 ? "success" : "danger"}>
                    DTI Ratio: {data.kpi.dtiPercent}%
                  </StatusChip>
                  <StatusChip tone={data.kpi.savingsRatePercent >= 20 ? "success" : "warning"}>
                    Savings Rate: {data.kpi.savingsRatePercent}%
                  </StatusChip>
                </div>
              </div>
            </section>
          </GsapRevealSection>
        </>
      )}
    </div>
  );
}
