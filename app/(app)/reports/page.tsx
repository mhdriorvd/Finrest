"use client";

import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { getCurrentMonthISO } from "@/src/lib/format/currency";
import {
  downloadMonthlyPdfReport,
  downloadTransactionsCsv,
  downloadTransactionsXlsx,
} from "@/src/lib/portability/client-export";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { AnalyticsOverview } from "@/src/modules/analytics/service";
import type { BackupPayload } from "@/src/modules/portability/service";
import type {
  CategoryRecord,
  TransactionListResult,
} from "@/src/modules/transactions/repository";
import { GsapRevealSection } from "@/src/components/motion/GsapPrimitives";
import { HoldButton } from "@/src/components/reactbits";
import { UploadFlow } from "@/src/components/upload/UploadFlow";
import { useFeedback } from "@/src/components/ui/Feedback";
import { ErrorPanel, LoadingPanel, Modal } from "@/src/components/ui/Primitives";
import {
  FintechMonthPicker,
  FintechSwitch,
} from "@/src/components/ui/FormControls";

export default function ReportsPage() {
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [maskPdfAccounts, setMaskPdfAccounts] = useState(true);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { notify } = useFeedback();
  const [busy, setBusy] = useState(false);

  const [importing, setImporting] = useState<{ id: string; file: File } | null>(null);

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
    try {
      const overview = await apiRequest<AnalyticsOverview>(`/api/analytics?month=${month}&range=6`);
      downloadMonthlyPdfReport(overview, { maskAccountNumbers: maskPdfAccounts });
      notify(`Downloaded monthly PDF report (${month}).`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not generate the PDF report.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleExportSpreadsheet(format: "csv" | "xlsx") {
    setBusy(true);
    try {
      const res = await apiRequest<TransactionListResult>(
        `/api/transactions?fromDate=${month}-01&toDate=${month}-31&limit=500`
      );
      if (format === "csv") {
        downloadTransactionsCsv(res.transactions, `Finrest-Transactions-${month}.csv`);
      } else {
        await downloadTransactionsXlsx(res.transactions, `Finrest-Transactions-${month}.xlsx`);
      }
      notify(`Exported ${res.transactions.length} transactions to ${format.toUpperCase()}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not export transactions.", "error");
    } finally {
      setBusy(false);
    }
  }

  function handleImportSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Cleared so choosing the same file again still opens the review.
    e.target.value = "";
    if (!file) return;
    setImporting({ id: crypto.randomUUID(), file });
  }

  const closeImport = useCallback(() => setImporting(null), []);

  async function handleBackupDownload() {
    setBusy(true);
    try {
      const backup = await apiRequest<BackupPayload>("/api/portability/backup");
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Finrest-Backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify("Your JSON backup has been downloaded.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not download JSON backup.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleSelectBackupJson(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (parsed.schema_version !== 1 || !Array.isArray(parsed.accounts)) {
        throw new Error("This file is not a valid Finrest v1 JSON backup.");
      }
      setRestoreCandidate(parsed);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Invalid JSON backup file.", "error");
    }
  }

  async function handleConfirmRestore() {
    if (!restoreCandidate) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ restoredAccounts: number; restoredTransactions: number }>(
        "/api/portability/backup",
        {
          method: "POST",
          body: JSON.stringify(restoreCandidate),
        }
      );
      setRestoreCandidate(null);
      notify(
        `Restore complete: ${res.restoredAccounts} accounts and ${res.restoredTransactions} transactions restored.`
      );
      await loadBase();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not restore backup.", "error");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingPanel label="Loading export and backup tools..." />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[length:var(--type-title)] font-bold leading-[1.2] tracking-[-0.025em]">Exports &amp; Backup</h1>
        <p className="hidden sm:block text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
          Download monthly PDF reports, export or import spreadsheets, and back up your account as JSON.
        </p>
      </div>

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
            className="px-5 py-4 flex flex-wrap gap-2 max-sm:[&>*]:flex-auto max-sm:[&>*:first-child]:basis-full"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderTop: "1px solid var(--border-subtle)",
            }}
          >
            <button type="button" disabled={busy} onClick={handleExportPdf} className="btn-primary min-h-[44px] sm:min-h-[40px] px-4 text-sm">
              Download PDF
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleExportSpreadsheet("xlsx")}
              className="btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 text-sm"
            >
              Excel (.xlsx)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleExportSpreadsheet("csv")}
              className="btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 text-sm"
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
            className="px-5 py-4 flex flex-wrap items-center gap-2.5 max-sm:[&>*]:flex-auto"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderTop: "1px solid var(--border-subtle)",
            }}
          >
            <button type="button" disabled={busy} onClick={handleBackupDownload} className="btn-primary min-h-[44px] sm:min-h-[40px] px-4 text-sm">
              Download JSON Backup
            </button>
            <label className="btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 text-sm">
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
            <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]">Import Transactions</h2>
            <p className="text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
              Choose a bank statement, then review every row before it is saved. The file is read on this device and never uploaded.
            </p>
          </div>

          <div className="max-w-md">
            <label htmlFor="imp-file" className="field-label">
              Statement file (.csv, .xlsx, or .pdf)
            </label>
            <input
              id="imp-file"
              type="file"
              accept=".csv,.xlsx,.pdf"
              disabled={accounts.length === 0}
              onChange={handleImportSelect}
              className="control-input text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--brand-tint)] file:px-3 file:py-1 file:text-sm file:font-bold file:text-[var(--brand-text-on-tint)]"
            />
            {accounts.length === 0 && (
              <p className="pt-2 text-sm leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                Add an account first, then come back to import.
              </p>
            )}
          </div>
        </section>
      </GsapRevealSection>

      <Modal
        open={importing !== null}
        title="Import Transactions"
        onClose={closeImport}
        flush
      >
        {importing && (
          <UploadFlow
            // The closing dialog may still be on screen when the next file is chosen.
            key={importing.id}
            hideHeader
            initialFile={importing.file}
            accounts={accounts}
            categories={categories}
            defaultAccountId={accounts[0]?.id ?? ""}
            onSaved={({ count }) => {
              closeImport();
              notify(`Import complete: ${count} ${count === 1 ? "transaction" : "transactions"} added.`);
            }}
            onClose={closeImport}
          />
        )}
      </Modal>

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
                  notify(
                    "Hold the red button for 1.2 seconds to confirm restoring this backup.",
                    "info"
                  )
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
