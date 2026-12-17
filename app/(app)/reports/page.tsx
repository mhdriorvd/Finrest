"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import { ApiError, apiRequest } from "@/src/lib/api/client";
import { formatShortDate, getCurrentMonthISO, getTodayISO } from "@/src/lib/format/currency";
import { monthName } from "@/src/lib/format/period";
import { downloadFile } from "@/src/lib/portability/download";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { MonthlyReport } from "@/src/modules/analytics/report";
import type { BackupPayload } from "@/src/modules/portability/backup-schema";
import type { ExportedTransaction } from "@/src/modules/portability/transactions";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { useAppUser } from "@/src/components/layout/AppShell";
import {
  hasData,
  RestoreSheet,
  type RestoreChoice,
} from "@/src/components/portability/RestoreSheet";
import { UploadFlow } from "@/src/components/upload/UploadFlow";
import { useFeedback } from "@/src/components/ui/Feedback";
import { FintechMonthPicker } from "@/src/components/ui/FormControls";
import {
  ChevronRightIcon,
  FileIcon,
  ReportIcon,
  RestoreIcon,
  TableIcon,
  UploadIcon,
} from "@/src/components/ui/Icons";
import { Modal, PageHeader } from "@/src/components/ui/Primitives";

interface ImportJob {
  id: string;
  file: File;
  accounts: AccountRecord[];
  categories: CategoryRecord[];
}

const HEADING = "text-xl font-bold leading-[1.2] tracking-tight";
const ROW = "flex min-h-[64px] items-center gap-3 py-2 text-left";

function lastBackupKey(userId: string): string {
  return `finrest_last_backup_${userId}`;
}

/** A message for the user. Anything but a refusal by the server means it was not reached. */
function explain(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "That did not work. Check your connection and try again.";
}

function jsonFile(data: BackupPayload): Blob {
  return new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
}

function RowText({
  icon: Icon,
  title,
  detail,
}: {
  icon: typeof FileIcon;
  title: string;
  detail?: string;
}) {
  return (
    <>
      {/* On the narrowest phones the names need this space more. */}
      <span
        className="hidden h-10 w-10 shrink-0 place-items-center rounded-full @min-[270px]:grid"
        style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-secondary)" }}
        aria-hidden="true"
      >
        <Icon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-bold leading-[1.5]">{title}</span>
        {detail !== undefined && (
          <span
            className="block min-h-[21px] truncate text-sm font-normal leading-[1.5]"
            style={{ color: "var(--text-secondary)" }}
          >
            {detail}
          </span>
        )}
      </span>
    </>
  );
}

function ActionRow({
  children,
  ...text
}: Parameters<typeof RowText>[0] & { children: ReactNode }) {
  return (
    <li className={ROW}>
      <RowText {...text} />
      <span className="flex shrink-0 items-center gap-2">{children}</span>
    </li>
  );
}

/** A row that asks for a file. */
function FileRow({
  accept,
  disabled,
  onFile,
  ...text
}: Parameters<typeof RowText>[0] & {
  accept: string;
  disabled: boolean;
  onFile: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Cleared, so choosing the same file again still does something.
    e.target.value = "";
    if (file) onFile(file);
  }

  return (
    <li>
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className={`-mx-2.5 w-[calc(100%+1.25rem)] rounded-[12px] px-2.5 transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)] disabled:opacity-60 ${ROW}`}
      >
        <RowText {...text} />
        <ChevronRightIcon
          size={18}
          className="shrink-0"
          style={{ color: "var(--text-secondary)" }}
        />
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleChange}
        className="hidden"
      />
    </li>
  );
}

export default function ReportsPage() {
  const user = useAppUser();
  const userId = user?.id;
  const { notify } = useFeedback();
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [lastBackup, setLastBackup] = useState<string | null>();
  const [importing, setImporting] = useState<ImportJob | null>(null);
  const [restoring, setRestoring] = useState<RestoreChoice | null>(null);

  // One thing at a time: a second tap would download the same file twice.
  const [busy, setBusy] = useState<string | null>(null);
  const busyRef = useRef(false);
  async function run(action: string, work: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(action);
    try {
      await work();
    } catch (error) {
      notify(explain(error), "error");
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  useEffect(() => {
    if (!userId) return;
    try {
      setLastBackup(localStorage.getItem(lastBackupKey(userId)));
    } catch {
      setLastBackup(null);
    }
  }, [userId]);

  const downloadReport = () =>
    run("pdf", async () => {
      const report = await apiRequest<MonthlyReport>(`/api/analytics/report?month=${month}`);
      if (report.entries === 0) {
        notify(`No transactions in ${monthName(month)}.`, "info");
        return;
      }
      const { monthlyReportToPdf } = await import("@/src/lib/portability/report-pdf");
      downloadFile(
        monthlyReportToPdf(report, user?.displayName ?? ""),
        `Finrest-Report-${month}.pdf`
      );
      notify(`${monthName(month)} report downloaded.`);
    });

  /** Of the chosen month ("2026-12") or its whole year ("2026"). */
  const downloadTransactions = (period: string, format: "xlsx" | "csv") =>
    run(`${period}.${format}`, async () => {
      const name = period === month ? monthName(month) : period;
      const { transactions } = await apiRequest<{ transactions: ExportedTransaction[] }>(
        `/api/portability/transactions?period=${period}`
      );
      const count = transactions.length;
      if (count === 0) {
        notify(`No transactions in ${name}.`, "info");
        return;
      }
      const { transactionsToCsv, transactionsToExcel } = await import(
        "@/src/lib/portability/transaction-file"
      );
      downloadFile(
        format === "csv" ? transactionsToCsv(transactions) : await transactionsToExcel(transactions),
        `Finrest-Transactions-${period}.${format}`
      );
      notify(`${count} ${count === 1 ? "transaction" : "transactions"} of ${name} downloaded.`);
    });

  const downloadBackup = () =>
    run("backup", async () => {
      const today = getTodayISO();
      const backup = await apiRequest<BackupPayload>("/api/portability/backup");
      downloadFile(jsonFile(backup), `Finrest-Backup-${today}.json`);
      setLastBackup(today);
      try {
        if (userId) localStorage.setItem(lastBackupKey(userId), today);
      } catch {}
      notify("Backup downloaded. Keep it private, your account numbers are in it.");
    });

  const openRestore = (file: File) =>
    run("restore", async () => {
      const { backupPayloadSchema, DAMAGED_BACKUP } = await import(
        "@/src/modules/portability/backup-schema"
      );
      let content: unknown = null;
      try {
        content = JSON.parse(await file.text());
      } catch {}
      if (!content || typeof content !== "object" || !("schema_version" in content)) {
        notify("This is not a Finrest backup. Choose a file that Back Up made.", "error");
        return;
      }
      const backup = backupPayloadSchema.safeParse(content);
      if (!backup.success) {
        notify(DAMAGED_BACKUP, "error");
        return;
      }
      const current = await apiRequest<BackupPayload>("/api/portability/backup");
      setRestoring({ backup: backup.data, current });
    });

  async function replaceData(data: BackupPayload) {
    await apiRequest("/api/portability/backup", { method: "POST", body: JSON.stringify(data) });
    // The name in the top bar is part of a backup too.
    window.dispatchEvent(
      new CustomEvent("finrest:user-updated", { detail: { ...user, ...data.profile } })
    );
  }

  const restore = ({ backup, current }: RestoreChoice) =>
    run("replace", async () => {
      const canGoBack = hasData(current);
      if (canGoBack) {
        downloadFile(jsonFile(current), `Finrest-Before-Restore-${getTodayISO()}.json`);
      }
      await replaceData(backup);
      setRestoring(null);
      notify(
        "Backup restored.",
        "success",
        canGoBack
          ? {
              label: "Undo",
              onAction: () =>
                void run("replace", async () => {
                  await replaceData(current);
                  notify("Everything is back as it was.");
                }),
            }
          : undefined
      );
    });

  const openImport = (file: File) =>
    run("import", async () => {
      const [{ accounts }, { categories }] = await Promise.all([
        apiRequest<{ accounts: AccountRecord[] }>("/api/accounts"),
        apiRequest<{ categories: CategoryRecord[] }>("/api/categories"),
      ]);
      if (accounts.length === 0) {
        notify("Add an account first, then import the statement.", "info");
        return;
      }
      setImporting({ id: crypto.randomUUID(), file, accounts, categories });
    });

  const closeImport = useCallback(() => setImporting(null), []);
  const closeRestore = useCallback(() => {
    if (!busyRef.current) setRestoring(null);
  }, []);

  const year = month.slice(0, 4);
  const fileButtons = (period: string, name: string) =>
    (["xlsx", "csv"] as const).map((format) => {
      const label = format === "xlsx" ? "Excel" : "CSV";
      return (
        <button
          key={format}
          type="button"
          disabled={busy === `${period}.${format}`}
          onClick={() => void downloadTransactions(period, format)}
          aria-label={`${label}, transactions of ${name}`}
          className="btn-secondary px-3.5!"
        >
          {label}
        </button>
      );
    });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Exports & Backup"
        description="Take your data with you, or bring it back."
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <section aria-labelledby="reports-download" className="bento-card @container px-5 pb-3 pt-3.5">
          <div className="mb-1 flex min-h-[44px] items-center justify-between gap-1">
            <h2 id="reports-download" className={HEADING}>
              Download
            </h2>
            <FintechMonthPicker
              id="reports-month"
              ariaLabel={`Month: ${monthName(month)}`}
              value={month}
              onChange={setMonth}
              hideIcon
              className="w-[160px]! shrink-0"
            />
          </div>
          <ul>
            <ActionRow icon={FileIcon} title="Monthly report">
              <button
                type="button"
                disabled={busy === "pdf"}
                onClick={() => void downloadReport()}
                aria-label={`PDF, report of ${monthName(month)}`}
                className="btn-secondary px-3.5!"
              >
                PDF
              </button>
            </ActionRow>
            <ActionRow icon={TableIcon} title="Transactions" detail={monthName(month)}>
              {fileButtons(month, monthName(month))}
            </ActionRow>
            <ActionRow icon={TableIcon} title="Transactions" detail={`All of ${year}`}>
              {fileButtons(year, year)}
            </ActionRow>
          </ul>
        </section>

        <section aria-labelledby="reports-backup" className="bento-card @container px-5 pb-3 pt-3.5">
          <div className="mb-1 flex min-h-[44px] items-center">
            <h2 id="reports-backup" className={HEADING}>
              Backup &amp; import
            </h2>
          </div>
          <ul>
            <ActionRow
              icon={ReportIcon}
              title="Back up everything"
              detail={
                lastBackup === undefined
                  ? ""
                  : lastBackup
                    ? `Last backup ${formatShortDate(lastBackup)}`
                    : "No backup here yet"
              }
            >
              <button
                type="button"
                disabled={busy === "backup"}
                onClick={() => void downloadBackup()}
                className="btn-primary px-3.5!"
              >
                Back Up
              </button>
            </ActionRow>
            <FileRow
              icon={RestoreIcon}
              title="Restore a backup"
              accept=".json,application/json"
              disabled={busy === "restore"}
              onFile={(file) => void openRestore(file)}
            />
            <FileRow
              icon={UploadIcon}
              title="Import a bank statement"
              detail="PDF, Excel, or CSV"
              accept=".csv,.xlsx,.pdf"
              disabled={busy === "import"}
              onFile={(file) => void openImport(file)}
            />
          </ul>
        </section>
      </div>

      <Modal open={importing !== null} title="Import Transactions" onClose={closeImport} flush>
        {importing && (
          <UploadFlow
            // The closing dialog may still be on screen when the next file is chosen.
            key={importing.id}
            hideHeader
            initialFile={importing.file}
            accounts={importing.accounts}
            categories={importing.categories}
            defaultAccountId={importing.accounts[0].id}
            onSaved={({ count }) => {
              closeImport();
              notify(`${count} ${count === 1 ? "transaction" : "transactions"} added.`);
            }}
            onClose={closeImport}
          />
        )}
      </Modal>

      <RestoreSheet
        choice={restoring}
        busy={busy === "replace"}
        onCancel={closeRestore}
        onRestore={(choice) => void restore(choice)}
      />
    </div>
  );
}
