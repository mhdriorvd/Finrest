"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, apiRequest } from "@/src/lib/api/client";
import { daysBetween, type Frequency } from "@/src/lib/finance/due-dates";
import {
  formatAmount,
  formatDateID,
  formatIDR,
  formatMonthLabelID,
  formatShortDate,
  getTodayISO,
} from "@/src/lib/format/currency";
import { formatShortCategory } from "@/src/lib/format/category";
import { urgencyColor } from "@/src/lib/format/reminder";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { BillRecord, BillsOverview } from "@/src/modules/recurring/service";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { BillForm } from "@/src/components/recurring/BillForm";
import { useFeedback } from "@/src/components/ui/Feedback";
import { IDRInput } from "@/src/components/ui/FormControls";
import { PlusIcon } from "@/src/components/ui/Icons";
import { ProgressSummary } from "@/src/components/ui/ProgressPanels";
import { RowLogo } from "@/src/components/ui/RowLogo";
import {
  CopyAccountNumber,
  DetailRow,
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Modal,
  PageHeader,
} from "@/src/components/ui/Primitives";

const FREQUENCY_LABELS: Record<Frequency, string> = {
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
};

/** One sheet at a time: a bill's details lead on to editing it. */
type Sheet = { kind: "details" | "edit"; billId: string } | { kind: "add" };

interface PageData extends BillsOverview {
  accounts: AccountRecord[];
  categories: CategoryRecord[];
}

/** "Jan 5", with the year only when it is at least a year away. */
function nearDate(isoDate: string): string {
  const far = daysBetween(getTodayISO(), isoDate) >= 365;
  return formatShortDate(isoDate, far ? {} : { now: new Date(`${isoDate}T00:00`) });
}

/** How long until it is due in the last week before, the date when it is further away. */
function dueText(bill: BillRecord): string {
  if (bill.type === "income" && bill.daysUntilDue < 0) {
    return `Expected ${nearDate(bill.dueDate)}`;
  }
  return bill.daysUntilDue <= 7 ? bill.urgencyLabel : nearDate(bill.dueDate);
}

/** Money that still has to come in is nothing to warn about. */
function dueColor(bill: BillRecord): string {
  return bill.type === "income" ? "var(--text-secondary)" : urgencyColor(bill.urgency);
}

function BillRows({
  heading,
  bills,
  onOpen,
}: {
  heading: string;
  bills: readonly BillRecord[];
  onOpen: (bill: BillRecord) => void;
}) {
  const { privacyMode } = useAppPreferences();
  if (bills.length === 0) return null;
  return (
    <div>
      <h2 className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
        {heading}
      </h2>
      <ul className={`mt-1 grid grid-cols-1 gap-x-10 ${bills.length > 1 ? "md:grid-cols-2" : ""}`}>
        {bills.map((bill) => (
          <li key={bill.id} className="min-w-0">
            <button
              type="button"
              onClick={() => onOpen(bill)}
              aria-haspopup="dialog"
              className="@container -mx-2.5 flex min-h-[64px] w-[calc(100%+1.25rem)] items-center gap-3 rounded-[12px] px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)]"
            >
              <RowLogo
                banks={
                  bill.source === "debt" ? [bill.paymentBankName, bill.creditor, bill.title] : []
                }
                name={bill.categoryName ?? bill.title}
                type={bill.type}
                icon={bill.categoryIcon}
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="max-w-[55cqw] truncate text-base font-bold leading-[1.5]">
                    {bill.title}
                  </span>
                  <span
                    className="shrink-0 text-base font-bold leading-[1.5] tabular-nums-idr"
                    style={{
                      color: bill.type === "income" ? "var(--money-income)" : "var(--text-primary)",
                    }}
                  >
                    {formatAmount(bill.amount, privacyMode)}
                  </span>
                </span>
                <span
                  className="flex items-center justify-between gap-3 text-sm font-normal leading-[1.5]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <span
                    className={bill.daysUntilDue <= 3 && bill.type !== "income" ? "font-bold" : ""}
                    style={{ color: dueColor(bill) }}
                  >
                    {dueText(bill)}
                  </span>
                  {bill.dueThisMonth > 1 && bill.type !== "income" ? (
                    <span className="shrink-0">{bill.dueThisMonth} to pay</span>
                  ) : (
                    bill.frequency !== "monthly" && (
                      <span className="shrink-0">{FREQUENCY_LABELS[bill.frequency]}</span>
                    )
                  )}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function RecurringPage() {
  const { privacyMode } = useAppPreferences();
  const { notify, confirm } = useFeedback();
  const [data, setData] = useState<PageData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [sheet, setSheet] = useState<Sheet | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  // State only changes after a render, too late for the second tap of a double tap.
  const submitting = useRef(false);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [overview, { accounts }, { categories }] = await Promise.all([
        apiRequest<BillsOverview>(`/api/recurring?today=${getTodayISO()}`),
        apiRequest<{ accounts: AccountRecord[] }>("/api/accounts"),
        apiRequest<{ categories: CategoryRecord[] }>("/api/categories"),
      ]);
      setData({ ...overview, accounts, categories });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your recurring bills.");
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const bills = data?.bills ?? [];
  const income = data?.income ?? [];
  const paidCount = data?.paidCount ?? 0;
  const thisMonth = bills.filter((b) => b.dueThisMonth > 0);
  const leftToPay = thisMonth.reduce((sum, b) => sum + b.amount * b.dueThisMonth, 0);
  const totalCount = paidCount + thisMonth.reduce((sum, b) => sum + b.dueThisMonth, 0);

  const opened =
    sheet && "billId" in sheet
      ? [...bills, ...income].find((b) => b.id === sheet.billId)
      : undefined;

  function openBill(bill: BillRecord) {
    setAmount(String(bill.amount));
    setSheet({ kind: "details", billId: bill.id });
  }

  async function undoRecord(bill: BillRecord, transactionId: string) {
    try {
      await apiRequest(`/api/transactions/${transactionId}`, { method: "DELETE" });
      notify(`${bill.title} is no longer recorded.`);
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not undo this entry.", "error");
    }
  }

  async function handleRecord(e: FormEvent, bill: BillRecord) {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      const { transactionId, nextRunDate } = await apiRequest<{
        transactionId: string;
        nextRunDate: string;
      }>(`/api/recurring/${bill.sourceId}/execute`, {
        method: "POST",
        body: JSON.stringify({
          amount: Math.round(Number(amount) || 0),
          date: getTodayISO(),
          dueDate: bill.dueDate,
        }),
      });
      closeSheet();
      notify(`${bill.title} recorded, next on ${nearDate(nextRunDate)}.`, "success", {
        label: "Undo",
        onAction: () => void undoRecord(bill, transactionId),
      });
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not record this entry.", "error");
      if (err instanceof ApiError && err.status === 409) {
        // Recorded on another device already, so what this sheet shows is behind.
        closeSheet();
        await loadData();
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function handleDelete(bill: BillRecord) {
    const agreed = await confirm({
      title: `Delete ${bill.title}?`,
      message: "Entries you already recorded stay in Cashflow.",
      confirmLabel: "Delete",
    });
    if (!agreed) return;
    try {
      await apiRequest(`/api/recurring/${bill.sourceId}`, { method: "DELETE" });
      closeSheet();
      notify(`${bill.title} deleted.`);
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not delete this schedule.", "error");
    }
  }

  function sheetHeading(): { title: string; description?: string } {
    if (sheet?.kind === "add") return { title: "Add Schedule" };
    if (!sheet || !opened) return { title: "" };
    if (sheet.kind === "edit") return { title: "Edit Schedule", description: opened.title };
    if (opened.source === "debt") return { title: opened.title, description: "Debt payment" };
    return {
      title: opened.title,
      description: opened.categoryName ? formatShortCategory(opened.categoryName) : undefined,
    };
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Recurring Bills" description="What is due, and what you already paid.">
        <button
          type="button"
          onClick={() => setSheet({ kind: "add" })}
          disabled={!data}
          className="btn-primary px-4 text-sm"
        >
          <PlusIcon size={16} />
          <span>Add Schedule</span>
        </button>
      </PageHeader>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {!data && !error && <LoadingPanel label="Loading your recurring bills..." />}

      {data && bills.length === 0 && income.length === 0 && (
        <EmptyState
          title="No recurring bills yet"
          description="Save rent, internet or your salary once, then record it each month without typing it again."
          actionLabel="Add first schedule"
          onAction={() => setSheet({ kind: "add" })}
        />
      )}

      {data && bills.length > 0 && (
        <ProgressSummary
          label={`Left to pay in ${formatMonthLabelID(data.month).split(" ")[0]}`}
          value={leftToPay}
          percent={totalCount > 0 ? Math.round((paidCount / totalCount) * 100) : 0}
          barColor={paidCount === totalCount ? "var(--money-income)" : undefined}
          note={totalCount > 0 ? `${paidCount} of ${totalCount} paid` : "No bills this month"}
          privacyMode={privacyMode}
        />
      )}

      {bills.length + income.length > 0 && (
        <section aria-label="Recurring bills" className="bento-card space-y-4 p-5 pb-2.5">
          <BillRows heading="This month" bills={thisMonth} onOpen={openBill} />
          <BillRows
            heading="Later"
            bills={bills.filter((b) => b.dueThisMonth === 0)}
            onOpen={openBill}
          />
          <BillRows heading="Income" bills={income} onOpen={openBill} />
        </section>
      )}

      <Modal
        open={sheet?.kind === "add" || opened !== undefined}
        {...sheetHeading()}
        onClose={closeSheet}
      >
        {sheet?.kind === "details" && opened?.source === "debt" && (
          <div className="space-y-4">
            <dl className="soft-divide -mt-2.5">
              <DetailRow label="Amount">{formatIDR(opened.amount, privacyMode)}</DetailRow>
              <DetailRow label={opened.urgencyLabel}>{formatDateID(opened.dueDate)}</DetailRow>
              {opened.paymentAccountNumber && (
                <DetailRow label={opened.paymentBankName || "Pay to"}>
                  <CopyAccountNumber
                    accountNumber={opened.paymentAccountNumber}
                    bankName={opened.paymentBankName || opened.creditor}
                    compact
                  />
                </DetailRow>
              )}
            </dl>
            <Link href={`/debts?pay=${opened.sourceId}`} className="btn-primary w-full">
              Record Payment
            </Link>
          </div>
        )}

        {sheet?.kind === "details" && opened?.source === "recurring" && (
          <form onSubmit={(e) => void handleRecord(e, opened)} className="space-y-4">
            <div>
              <label htmlFor="record-amount" className="field-label">
                Amount (IDR)
              </label>
              <IDRInput
                id="record-amount"
                variant="hero"
                required
                value={amount}
                onChange={setAmount}
              />
            </div>
            <dl className="soft-divide">
              <DetailRow label={opened.type === "income" ? "Expected" : opened.urgencyLabel}>
                {formatDateID(opened.dueDate)}
              </DetailRow>
              <DetailRow label={opened.type === "income" ? "Paid into" : "Paid from"}>
                {opened.accountName}
              </DetailRow>
              <DetailRow label="Repeats">{FREQUENCY_LABELS[opened.frequency]}</DetailRow>
            </dl>
            <div className="space-y-2.5">
              <button type="submit" disabled={busy} className="btn-primary w-full">
                {busy ? "Recording..." : opened.type === "income" ? "Record Income" : "Record Payment"}
              </button>
              <p
                className="text-sm font-normal leading-[1.5]"
                style={{ color: "var(--text-secondary)" }}
              >
                It goes into Cashflow, dated today.
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSheet({ kind: "edit", billId: opened.id })}
                  className="btn-secondary"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(opened)}
                  className="btn-danger"
                >
                  Delete
                </button>
              </div>
            </div>
          </form>
        )}

        {data && (sheet?.kind === "add" || (sheet?.kind === "edit" && opened)) && (
          <BillForm
            bill={opened ?? null}
            accounts={data.accounts}
            categories={data.categories}
            onSaved={() => {
              closeSheet();
              notify("Schedule saved.");
              void loadData();
            }}
            onCancel={closeSheet}
          />
        )}
      </Modal>
    </div>
  );
}
