"use client";

import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { getCurrentMonthISO } from "@/src/lib/format/currency";
import {
  downloadMonthlyPdfReport,
  downloadTransactionsCsv,
  downloadTransactionsXlsx,
  parseSpreadsheetFile,
} from "@/src/lib/portability/client-export";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { AnalyticsOverview } from "@/src/modules/analytics/service";
import type { BackupPayload } from "@/src/modules/portability/service";
import type {
  CategoryRecord,
  TransactionListResult,
} from "@/src/modules/transactions/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { GsapRevealSection } from "@/src/components/motion/GsapPrimitives";
import { HoldButton } from "@/src/components/reactbits";
import { ErrorPanel, LoadingPanel, Modal } from "@/src/components/ui/Primitives";
import {
  FintechMonthPicker,
  FintechSelect,
  FintechSwitch,
  buildAccountOptions,
} from "@/src/components/ui/FormControls";

export default function ReportsPage() {
  const { privacyMode } = useAppPreferences();
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [maskPdfAccounts, setMaskPdfAccounts] = useState(true);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // 3-step CSV/XLSX import state
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [colDate, setColDate] = useState("0");
  const [colType, setColType] = useState("1");
  const [colAmount, setColAmount] = useState("4");
  const [colNote, setColNote] = useState("6");
  const [importAccountId, setImportAccountId] = useState("");
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  const [restoreCandidate, setRestoreCandidate] = useState<BackupPayload | null>(null);

  const loadBase = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [accRes, catRes] = await Promise.all([
        apiRequest<{ accounts: AccountRecord[] }>("/api/accounts"),
        apiRequest<{ categories: CategoryRecord[] }>("/api/categories"),
      ]);
      setAccounts(accRes.accounts);
      setCategories(catRes.categories);
      if (accRes.accounts.length > 0) {
        setImportAccountId(accRes.accounts[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data portabilitas.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  async function handleExportPdf() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const overview = await apiRequest<AnalyticsOverview>(`/api/analytics?month=${month}&range=6`);
      downloadMonthlyPdfReport(overview, { maskAccountNumbers: maskPdfAccounts });
      setNotice(`Laporan Bulanan PDF (${month}) berhasil diunduh.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat laporan PDF.");
    } finally {
      setBusy(false);
    }
  }

  async function handleExportSpreadsheet(format: "csv" | "xlsx") {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<TransactionListResult>(
        `/api/transactions?fromDate=${month}-01&toDate=${month}-31&limit=500`
      );
      if (format === "csv") {
        downloadTransactionsCsv(res.transactions, `Finrest-Transaksi-${month}.csv`);
      } else {
        await downloadTransactionsXlsx(res.transactions, `Finrest-Transaksi-${month}.xlsx`);
      }
      setNotice(`${res.transactions.length} transaksi berhasil diekspor ke format ${format.toUpperCase()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekspor transaksi.");
    } finally {
      setBusy(false);
    }
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    try {
      const matrix = await parseSpreadsheetFile(file);
      if (matrix.length < 2) {
        throw new Error("File harus memuat minimal 1 baris header dan 1 baris data.");
      }
      setRawHeaders(matrix[0]);
      setRawRows(matrix.slice(1));
      setColDate("0");
      setColType(matrix[0].length > 1 ? "1" : "0");
      setColAmount(matrix[0].length > 4 ? "4" : String(Math.max(0, matrix[0].length - 1)));
      setColNote(matrix[0].length > 6 ? "6" : String(Math.max(0, matrix[0].length - 1)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membaca file spreadsheet.");
    }
  }

  async function handleRunImport() {
    if (!importAccountId || rawRows.length === 0) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const parsedRows = rawRows
        .map((r) => {
          const rawDate = (r[Number(colDate)] ?? "").slice(0, 10);
          const rawType = (r[Number(colType)] ?? "").toLowerCase();
          const type: "income" | "expense" =
            rawType.includes("in") || rawType.includes("masuk") || rawType.includes("kredit")
              ? "income"
              : "expense";
          const digits = (r[Number(colAmount)] ?? "").replace(/[^\d]/g, "");
          const amount = Number.parseInt(digits, 10);
          const note = r[Number(colNote)] ?? "";
          return {
            date: rawDate,
            type,
            amount,
            accountId: importAccountId,
            categoryId: categories.find((c) => c.type === type)?.id ?? null,
            note,
          };
        })
        .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && Number.isFinite(r.amount) && r.amount > 0);

      if (parsedRows.length === 0) {
        throw new Error("Tidak ada baris valid ditemukan. Periksa pemetaan kolom Tanggal (YYYY-MM-DD) dan Nominal.");
      }

      const res = await apiRequest<{
        totalRows: number;
        importedCount: number;
        skippedDuplicateCount: number;
      }>("/api/portability/import", {
        method: "POST",
        body: JSON.stringify({ rows: parsedRows, skipDuplicates }),
      });

      setNotice(
        `Impor selesai: ${res.importedCount} transaksi tersimpan, ${res.skippedDuplicateCount} duplikat dilewati.`
      );
      setRawRows([]);
      setRawHeaders([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impor transaksi gagal.");
    } finally {
      setBusy(false);
    }
  }

  async function handleBackupDownload() {
    setBusy(true);
    setError(null);
    try {
      const backup = await apiRequest<BackupPayload>("/api/portability/backup");
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Finrest-Backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice("Backup JSON akun kamu sudah diunduh.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengunduh backup JSON.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSelectBackupJson(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (parsed.schema_version !== 1 || !Array.isArray(parsed.accounts)) {
        throw new Error("File JSON bukan format backup Finrest versi 1 yang valid.");
      }
      setRestoreCandidate(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "File backup JSON tidak valid.");
    }
  }

  async function handleConfirmRestore() {
    if (!restoreCandidate) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ restoredAccounts: number; restoredTransactions: number }>(
        "/api/portability/backup",
        {
          method: "POST",
          body: JSON.stringify(restoreCandidate),
        }
      );
      setRestoreCandidate(null);
      setNotice(
        `Restore selesai: ${res.restoredAccounts} rekening dan ${res.restoredTransactions} transaksi sudah dipulihkan ke akun kamu.`
      );
      await loadBase();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restore backup gagal.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingPanel label="Lagi nyiapin halaman export & backup..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Export, Import, Backup &amp; PDF</h1>
        <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
          Unduh laporan bulanan PDF, ekspor atau impor mutasi CSV/Excel tanpa duplikat, plus backup JSON pribadi kamu.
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
      {error && <ErrorPanel message={error} onRetry={loadBase} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="surface-card rounded-[22px] p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-bold">Laporan Bulanan PDF &amp; Ekspor Spreadsheet</h2>
          <div>
            <label htmlFor="rep-month" className="field-label">
              Pilih bulan laporan
            </label>
            <FintechMonthPicker
              id="rep-month"
              ariaLabel="Pilih bulan laporan"
              value={month}
              onChange={setMonth}
              className="w-full sm:w-60"
            />
          </div>
          <div
            onClick={() => setMaskPdfAccounts((v) => !v)}
            className="cursor-pointer flex items-center justify-between gap-3 rounded-[13px] px-3.5 py-2.5"
            style={{
              backgroundColor: "var(--bg-input)",
              border: "1px solid var(--border-input)",
              boxShadow: "var(--shadow-input)",
            }}
          >
            <div>
              <p className="text-[13.5px] font-semibold">Sensor nomor rekening di PDF</p>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                Tampilkan sebagai •••• 1234 demi privasi dokumen
              </p>
            </div>
            <div onClick={(e) => e.stopPropagation()}>
              <FintechSwitch
                size="sm"
                checked={maskPdfAccounts}
                onChange={setMaskPdfAccounts}
                ariaLabel="Sensor nomor rekening pada Laporan PDF"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={handleExportPdf} className="btn-primary rounded-full px-5">
              Unduh Laporan PDF
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleExportSpreadsheet("xlsx")}
              className="btn-secondary rounded-full"
            >
              Ekspor Excel (.xlsx)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleExportSpreadsheet("csv")}
              className="btn-secondary rounded-full"
            >
              Ekspor CSV
            </button>
          </div>
        </section>

        <section className="surface-card rounded-[22px] p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-bold">Backup &amp; Restore JSON</h2>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            File backup cuma memuat data akun kamu sendiri tanpa hash kata sandi atau token sesi.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={busy} onClick={handleBackupDownload} className="btn-primary rounded-full px-5">
              Unduh Backup JSON
            </button>
            <label className="btn-secondary rounded-full">
              <span>Pilih File Restore (.json)</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleSelectBackupJson}
                className="sr-only"
              />
            </label>
          </div>
        </section>
      </div>

      <GsapRevealSection>
        <section className="surface-card rounded-[22px] p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold">Import Transaksi dari CSV / Excel (.xlsx)</h2>
          <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
            Upload file mutasi, cocokin kolom Tanggal (YYYY-MM-DD), Tipe, Nominal, dan Catatan, lalu impor otomatis dengan filter duplikat.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="imp-file" className="field-label">
              1. Pilih file CSV atau XLSX
            </label>
            <input
              id="imp-file"
              type="file"
              accept=".csv,.xlsx"
              onChange={handleFileSelect}
              className="control-input text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--brand-tint)] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[var(--brand-text-on-tint)]"
            />
          </div>
          <div>
            <label htmlFor="imp-acc" className="field-label">
              Rekening tujuan impor
            </label>
            <FintechSelect
              id="imp-acc"
              ariaLabel="Rekening tujuan impor"
              value={importAccountId}
              onChange={setImportAccountId}
              options={buildAccountOptions(accounts, { privacyMode })}
              searchPlaceholder="Cari rekening..."
            />
          </div>
        </div>

        {rawHeaders.length > 0 && (
          <div className="space-y-4 pt-3 border-t" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {[
                { id: "c-date", label: "Kolom Tanggal", val: colDate, set: setColDate },
                { id: "c-type", label: "Kolom Tipe", val: colType, set: setColType },
                { id: "c-amt", label: "Kolom Nominal", val: colAmount, set: setColAmount },
                { id: "c-note", label: "Kolom Catatan", val: colNote, set: setColNote },
              ].map((col) => (
                <div key={col.id}>
                  <label htmlFor={col.id} className="field-label">
                    {col.label}
                  </label>
                  <FintechSelect
                    id={col.id}
                    ariaLabel={col.label}
                    value={col.val}
                    onChange={col.set}
                    searchable={false}
                    minPanelWidth={190}
                    options={rawHeaders.map((h, idx) => ({
                      value: String(idx),
                      label: h || `Kolom ${idx + 1}`,
                    }))}
                  />
                </div>
              ))}
            </div>

            <div
              onClick={() => setSkipDuplicates((v) => !v)}
              className="cursor-pointer flex items-center justify-between gap-3 rounded-[13px] px-3.5 py-2.5"
              style={{
                backgroundColor: "var(--bg-input)",
                border: "1px solid var(--border-input)",
                boxShadow: "var(--shadow-input)",
              }}
            >
              <div>
                <p className="text-[13.5px] font-semibold">Lewati baris duplikat otomatis</p>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                  Cegah data ganda jika tanggal, nominal, rekening, dan catatan sama
                </p>
              </div>
              <div onClick={(e) => e.stopPropagation()}>
                <FintechSwitch
                  size="sm"
                  checked={skipDuplicates}
                  onChange={setSkipDuplicates}
                  ariaLabel="Lewati otomatis baris duplikat"
                />
              </div>
            </div>

            <div className="overflow-x-auto border rounded-xl" style={{ borderColor: "var(--border-subtle)" }}>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr style={{ backgroundColor: "var(--bg-subtle)" }}>
                    <th className="p-2.5">Tanggal</th>
                    <th className="p-2.5">Tipe</th>
                    <th className="p-2.5">Nominal</th>
                    <th className="p-2.5">Catatan</th>
                  </tr>
                </thead>
                <tbody className="soft-divide">
                  {rawRows.slice(0, 5).map((r, i) => (
                    <tr key={i}>
                      <td className="p-2.5">{r[Number(colDate)]}</td>
                      <td className="p-2.5">{r[Number(colType)]}</td>
                      <td className="p-2.5">{r[Number(colAmount)]}</td>
                      <td className="p-2.5">{r[Number(colNote)]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              disabled={busy || accounts.length === 0}
              onClick={handleRunImport}
              className="btn-primary rounded-full px-6"
            >
              {busy ? "Mengimpor..." : `Impor ${rawRows.length} Baris ke Akun`}
            </button>
          </div>
        )}
        </section>
      </GsapRevealSection>

      <Modal
        open={Boolean(restoreCandidate)}
        title="Konfirmasi Restore Backup JSON"
        description="Restore bakal mengganti seluruh data rekening, transaksi, cicilan, budget, dan tabungan akun kamu sekarang dengan isi file backup."
        onClose={() => setRestoreCandidate(null)}
      >
        {restoreCandidate && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl p-3.5 space-y-1" style={{ backgroundColor: "var(--bg-subtle)" }}>
              <p>Tanggal backup: {restoreCandidate.exported_at.slice(0, 10)}</p>
              <p>Jumlah rekening: {restoreCandidate.accounts.length}</p>
              <p>Jumlah transaksi: {restoreCandidate.transactions.length}</p>
              <p>Jumlah pos tabungan: {restoreCandidate.savings_goals.length}</p>
              <p>Jumlah hutang: {restoreCandidate.debts.length}</p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestoreCandidate(null)}
                className="btn-secondary rounded-full"
              >
                Batal
              </button>
              <HoldButton
                size="md"
                holdTime={1200}
                disabled={busy}
                backgroundColor="var(--status-danger-bg)"
                fillColor="var(--expense-solid)"
                textColor="var(--status-danger)"
                fillTextColor="#ffffff"
                doneLabel="Memulihkan..."
                onHold={() => void handleConfirmRestore()}
                onTap={() =>
                  setNotice("Tahan tombol merah selama 1,2 detik untuk konfirmasi pemulihan backup.")
                }
                ariaLabel="Tahan untuk memulihkan data akun dari backup"
              >
                {busy ? "Memulihkan..." : "Tahan: Pulihkan Data Akun"}
              </HoldButton>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
