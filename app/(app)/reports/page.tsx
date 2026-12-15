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
      setError(err instanceof Error ? err.message : "Could not load export and backup tools.");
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
      setNotice(`Downloaded monthly PDF report (${month}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate the PDF report.");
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
        downloadTransactionsCsv(res.transactions, `Finrest-Transactions-${month}.csv`);
      } else {
        await downloadTransactionsXlsx(res.transactions, `Finrest-Transactions-${month}.xlsx`);
      }
      setNotice(`Exported ${res.transactions.length} transactions to ${format.toUpperCase()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export transactions.");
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
        throw new Error("The file needs at least one header row and one data row.");
      }
      setRawHeaders(matrix[0]);
      setRawRows(matrix.slice(1));
      setColDate("0");
      setColType(matrix[0].length > 1 ? "1" : "0");
      setColAmount(matrix[0].length > 4 ? "4" : String(Math.max(0, matrix[0].length - 1)));
      setColNote(matrix[0].length > 6 ? "6" : String(Math.max(0, matrix[0].length - 1)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that spreadsheet file.");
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
        throw new Error("No valid rows found. Check your Date (YYYY-MM-DD) and Amount column mapping.");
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
        `Import complete: ${res.importedCount} transactions added, ${res.skippedDuplicateCount} duplicates skipped.`
      );
      setRawRows([]);
      setRawHeaders([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import transactions.");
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
      setNotice("Your JSON backup has been downloaded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download JSON backup.");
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
        throw new Error("This file is not a valid Finrest v1 JSON backup.");
      }
      setRestoreCandidate(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid JSON backup file.");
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
        `Restore complete: ${res.restoredAccounts} accounts and ${res.restoredTransactions} transactions restored.`
      );
      await loadBase();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not restore backup.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingPanel label="Loading export and backup tools..." />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[28px] font-bold leading-[1.2] tracking-[-0.025em]">Exports &amp; Backup</h1>
        <p className="text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
          Download monthly PDF reports, export or import spreadsheets, and back up your account as JSON.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-[14px] p-3.5 text-sm font-bold leading-[1.5]"
          style={{ backgroundColor: "var(--status-success-bg)", color: "var(--status-success)" }}
        >
          {notice}
        </div>
      )}
      {error && <ErrorPanel message={error} onRetry={loadBase} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="neo-list-group flex flex-col justify-between">
          <div className="p-5 space-y-4">
            <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]">Monthly PDF &amp; Spreadsheets</h2>
            <div>
              <label htmlFor="rep-month" className="field-label">
                Report month
              </label>
              <FintechMonthPicker
                id="rep-month"
                ariaLabel="Report month"
                value={month}
                onChange={setMonth}
                className="w-full sm:w-56"
              />
            </div>
          </div>

          <div
            className="px-5 py-3.5 flex items-center justify-between gap-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <label htmlFor="rep-mask-switch" className="cursor-pointer">
              <p className="text-sm font-bold leading-[1.5]">Mask account numbers in PDF</p>
              <p className="text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                Show numbers as •••• 1234 for document privacy
              </p>
            </label>
            <FintechSwitch
              id="rep-mask-switch"
              size="sm"
              checked={maskPdfAccounts}
              onChange={setMaskPdfAccounts}
              ariaLabel="Mask account numbers in PDF report"
            />
          </div>

          <div
            className="px-5 py-4 flex flex-wrap gap-2"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderTop: "1px solid var(--border-subtle)",
            }}
          >
            <button type="button" disabled={busy} onClick={handleExportPdf} className="btn-primary min-h-[40px] px-4 text-sm">
              Download PDF
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleExportSpreadsheet("xlsx")}
              className="btn-secondary min-h-[40px] px-3.5 text-sm"
            >
              Excel (.xlsx)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleExportSpreadsheet("csv")}
              className="btn-secondary min-h-[40px] px-3.5 text-sm"
            >
              CSV
            </button>
          </div>
        </section>

        <section className="neo-list-group flex flex-col justify-between">
          <div className="p-5 space-y-2.5">
            <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]">JSON Backup &amp; Restore</h2>
            <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
              Exports all accounts, transactions, budgets, debts, and savings goals into one portable JSON snapshot. Password hashes and session tokens are never included.
            </p>
          </div>
          <div
            className="px-5 py-4 flex flex-wrap items-center gap-2.5"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderTop: "1px solid var(--border-subtle)",
            }}
          >
            <button type="button" disabled={busy} onClick={handleBackupDownload} className="btn-primary min-h-[40px] px-4 text-sm">
              Download JSON Backup
            </button>
            <label className="btn-secondary min-h-[40px] px-3.5 text-sm">
              <span>Restore from JSON</span>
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
        <section className="bento-card p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]">Import Transactions (CSV / Excel)</h2>
            <p className="text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
              Upload a bank statement, map columns, and import with automatic duplicate checks.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="imp-file" className="field-label">
                Statement file (.csv or .xlsx)
              </label>
              <input
                id="imp-file"
                type="file"
                accept=".csv,.xlsx"
                onChange={handleFileSelect}
                className="control-input text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--brand-tint)] file:px-3 file:py-1 file:text-sm file:font-bold file:text-[var(--brand-text-on-tint)]"
              />
            </div>
            <div>
              <label htmlFor="imp-acc" className="field-label">
                Destination account
              </label>
              <FintechSelect
                id="imp-acc"
                ariaLabel="Destination account for import"
                value={importAccountId}
                onChange={setImportAccountId}
                options={buildAccountOptions(accounts, { privacyMode })}
                searchPlaceholder="Search accounts..."
              />
            </div>
          </div>

          {rawHeaders.length > 0 && (
            <div className="space-y-4 pt-3 border-t" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                {[
                  { id: "c-date", label: "Date column", val: colDate, set: setColDate },
                  { id: "c-type", label: "Type column", val: colType, set: setColType },
                  { id: "c-amt", label: "Amount column", val: colAmount, set: setColAmount },
                  { id: "c-note", label: "Note column", val: colNote, set: setColNote },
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
                        label: h || `Column ${idx + 1}`,
                      }))}
                    />
                  </div>
                ))}
              </div>

              <div
                className="flex items-center justify-between gap-3 rounded-[12px] px-3.5 py-2.5"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <label htmlFor="imp-dup-switch" className="cursor-pointer">
                  <p className="text-sm font-bold leading-[1.5]">Skip duplicate rows automatically</p>
                  <p className="text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    Avoid double entries when date, amount, account, and note match
                  </p>
                </label>
                <FintechSwitch
                  id="imp-dup-switch"
                  size="sm"
                  checked={skipDuplicates}
                  onChange={setSkipDuplicates}
                  ariaLabel="Skip duplicate rows automatically"
                />
              </div>

              <div className="overflow-x-auto border rounded-[14px]" style={{ borderColor: "var(--border-subtle)" }}>
                <table className="w-full text-left text-sm leading-[1.5]">
                  <thead>
                    <tr style={{ backgroundColor: "var(--bg-subtle)" }}>
                      <th className="p-2.5 font-bold">Date</th>
                      <th className="p-2.5 font-bold">Type</th>
                      <th className="p-2.5 font-bold">Amount</th>
                      <th className="p-2.5 font-bold">Note</th>
                    </tr>
                  </thead>
                  <tbody className="soft-divide">
                    {rawRows.slice(0, 5).map((r, i) => (
                      <tr key={i}>
                        <td className="p-2.5 font-normal">{r[Number(colDate)]}</td>
                        <td className="p-2.5 font-normal">{r[Number(colType)]}</td>
                        <td className="p-2.5 font-normal">{r[Number(colAmount)]}</td>
                        <td className="p-2.5 font-normal">{r[Number(colNote)]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                disabled={busy || accounts.length === 0}
                onClick={handleRunImport}
                className="btn-primary px-5"
              >
                {busy ? "Importing..." : `Import ${rawRows.length} Rows`}
              </button>
            </div>
          )}
        </section>
      </GsapRevealSection>

      <Modal
        open={Boolean(restoreCandidate)}
        title="Confirm JSON Backup Restore"
        description="Restoring replaces your current accounts, transactions, debts, budgets, and savings goals with the contents of this backup file."
        onClose={() => setRestoreCandidate(null)}
      >
        {restoreCandidate && (
          <div className="space-y-4 text-sm font-normal leading-[1.5]">
            <div className="rounded-xl p-3.5 space-y-1" style={{ backgroundColor: "var(--bg-subtle)" }}>
              <p>Backup date: {restoreCandidate.exported_at.slice(0, 10)}</p>
              <p>Accounts: {restoreCandidate.accounts.length}</p>
              <p>Transactions: {restoreCandidate.transactions.length}</p>
              <p>Savings goals: {restoreCandidate.savings_goals.length}</p>
              <p>Debts: {restoreCandidate.debts.length}</p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestoreCandidate(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <HoldButton
                size="md"
                holdTime={1200}
                disabled={busy}
                backgroundColor="var(--status-danger-bg)"
                fillColor="var(--expense-solid)"
                textColor="var(--status-danger)"
                fillTextColor="#ffffff"
                doneLabel="Restoring..."
                onHold={() => void handleConfirmRestore()}
                onTap={() =>
                  setNotice("Hold the red button for 1.2 seconds to confirm restoring this backup.")
                }
                ariaLabel="Hold to restore account data from backup"
              >
                {busy ? "Restoring..." : "Hold: Restore Account Data"}
              </HoldButton>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
