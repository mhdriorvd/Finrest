"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  formatAmount,
  formatDateID,
  formatIDR,
  formatMonthLabelID,
  getCurrentMonthISO,
  getTodayISO,
} from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { PaydayChecklistItemRecord, PaydayChecklistRecord } from "@/src/modules/planner/service";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { SplitForm } from "@/src/components/planner/SplitForm";
import { BankLogoMark, matchBankBrand } from "@/src/components/ui/BankLogos";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import { useFeedback } from "@/src/components/ui/Feedback";
import { CheckIcon, ChevronDownIcon, PlusIcon } from "@/src/components/ui/Icons";
import { ProgressSummary } from "@/src/components/ui/ProgressPanels";
import {
  CopyAccountNumber,
  DetailRow,
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Modal,
  PageHeader,
} from "@/src/components/ui/Primitives";

const ROW_CLASS =
  "-mx-2.5 flex w-[calc(100%+1.25rem)] items-center gap-3 rounded-[12px] px-2.5 text-left transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)]";

function nextMonth(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return getCurrentMonthISO(new Date(year, monthNumber, 1));
}

/** The first month from now on that can still get a checklist. */
function firstFreeMonth(checklists: readonly PaydayChecklistRecord[]): string {
  let month = getCurrentMonthISO();
  while (checklists.some((c) => c.month === month)) month = nextMonth(month);
  return month;
}

/** What to show first: the nearest month with something left to send, else the latest one. */
function pickCurrent(checklists: readonly PaydayChecklistRecord[]): PaydayChecklistRecord | null {
  const month = getCurrentMonthISO();
  const upcoming = checklists.filter((c) => c.month >= month).reverse();
  return upcoming.find((c) => c.sentCount < c.items.length) ?? upcoming.at(-1) ?? null;
}

function sumAmounts(items: readonly PaydayChecklistItemRecord[]): number {
  return items.reduce((sum, i) => sum + i.amount, 0);
}

/** A debt often has no bank of its own filled in, while its name does say which one it is. */
function TransferLogo({ item }: { item: PaydayChecklistItemRecord }) {
  const debt = item.itemType === "debt_payment";
  const bankName =
    matchBankBrand(item.bankName)?.name ??
    (debt ? matchBankBrand(item.title)?.name : item.bankName);
  return (
    // A bank logo and an avatar differ in size, so both stand in a slot of one width.
    <span className="flex w-10 shrink-0 justify-center">
      {bankName ? (
        <BankLogoMark bankName={bankName} size="xs" />
      ) : (
        <CategoryAvatar name={item.title} type={debt ? "debt_payment" : "saving_contribution"} size="sm" />
      )}
    </span>
  );
}

function TransferRows({
  checklist,
  privacyMode,
  onOpen,
  onDelete,
}: {
  checklist: PaydayChecklistRecord;
  privacyMode: boolean;
  onOpen: (item: PaydayChecklistItemRecord) => void;
  onDelete: () => void;
}) {
  return (
    <>
      <ul
        className={`grid grid-cols-1 gap-x-10 ${checklist.items.length > 1 ? "md:grid-cols-2" : ""}`}
      >
        {checklist.items.map((item) => (
          <li key={item.id} className="min-w-0">
            <button
              type="button"
              onClick={() => onOpen(item)}
              aria-haspopup="dialog"
              className={`@container min-h-[64px] py-2 ${ROW_CLASS}`}
            >
              <TransferLogo item={item} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="max-w-[55cqw] truncate text-base font-bold leading-[1.5]">
                    {item.title}
                  </span>
                  <span
                    className="shrink-0 text-base font-bold leading-[1.5] tabular-nums-idr"
                    style={{ color: item.sent ? "var(--text-secondary)" : "var(--text-primary)" }}
                  >
                    {formatAmount(item.amount, privacyMode)}
                  </span>
                </span>
                <span
                  className="flex items-center justify-between gap-3 text-sm font-normal leading-[1.5]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <span className="max-w-[55cqw] truncate">
                    {item.itemType === "debt_payment" ? "Debt payment" : "Savings"}
                  </span>
                  {item.sent ? (
                    <span
                      className="flex shrink-0 items-center gap-1 font-bold"
                      style={{ color: "var(--money-income)" }}
                    >
                      <CheckIcon size={14} />
                      Sent
                    </span>
                  ) : (
                    <span className="shrink-0">Not sent</span>
                  )}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onDelete}
        className={`min-h-[44px] text-sm font-bold leading-[1.5] ${ROW_CLASS}`}
        style={{ color: "var(--status-danger)" }}
      >
        Delete checklist
      </button>
    </>
  );
}

export default function PlannerPage() {
  const router = useRouter();
  const { privacyMode } = useAppPreferences();
  const { notify, confirm } = useFeedback();
  const [accounts, setAccounts] = useState<AccountRecord[] | null>(null);
  const [checklists, setChecklists] = useState<PaydayChecklistRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [splitting, setSplitting] = useState(false);
  const [openMonthId, setOpenMonthId] = useState<string | null>(null);
  const [opened, setOpened] = useState<{
    item: PaydayChecklistItemRecord;
    checklist: PaydayChecklistRecord;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const closeSheet = useCallback(() => setOpened(null), []);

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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your payday checklists.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const current = pickCurrent(checklists);
  const others = checklists.filter((c) => c.id !== current?.id);
  const formShown = splitting || !current;

  async function handleCreated() {
    await loadData();
    setSplitting(false);
    window.scrollTo({ top: 0 });
  }

  async function handleUndo(item: PaydayChecklistItemRecord) {
    setSaving(true);
    try {
      await apiRequest(`/api/planner/transfers/${item.id}/sent`, { method: "DELETE" });
      closeSheet();
      notify(`${item.title} is back to not sent.`);
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not undo this transfer.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleSent(item: PaydayChecklistItemRecord) {
    setSaving(true);
    try {
      await apiRequest(`/api/planner/transfers/${item.id}/sent`, {
        method: "POST",
        body: JSON.stringify({ date: getTodayISO() }),
      });
      closeSheet();
      notify(`${item.title} marked as sent.`, "success", {
        label: "Undo",
        onAction: () => void handleUndo(item),
      });
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not record this transfer.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(checklist: PaydayChecklistRecord) {
    const agreed = await confirm({
      title: `Delete the ${formatMonthLabelID(checklist.month)} checklist?`,
      message:
        checklist.sentCount > 0
          ? "Transfers you marked as sent stay in Cashflow."
          : "Your accounts stay as they are.",
      confirmLabel: "Delete",
    });
    if (!agreed) return;
    try {
      await apiRequest(`/api/planner/checklists/${checklist.id}`, { method: "DELETE" });
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not delete this checklist.", "error");
    }
  }

  const unsent = current?.items.filter((i) => !i.sent) ?? [];
  const currentTotal = current ? sumAmounts(current.items) : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payday Split"
        description="What goes to debts and savings when your pay arrives."
      >
        {current && accounts && (
          <button
            type="button"
            onClick={() => setSplitting((v) => !v)}
            className={`${splitting ? "btn-secondary" : "btn-primary"} px-4 text-sm`}
          >
            {splitting ? (
              "Back to checklist"
            ) : (
              <>
                <PlusIcon size={16} />
                <span>New Split</span>
              </>
            )}
          </button>
        )}
      </PageHeader>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && !accounts && <LoadingPanel label="Loading your payday checklists..." />}

      {accounts && accounts.length === 0 && (
        <EmptyState
          title="Add an account first"
          description="Payday Split starts from the account your salary is paid into."
          actionLabel="Add account"
          onAction={() => router.push("/accounts")}
        />
      )}

      {accounts && accounts.length > 0 && formShown && (
        <SplitForm
          accounts={accounts}
          firstMonth={firstFreeMonth(checklists)}
          takenMonths={checklists.map((c) => c.month)}
          privacyMode={privacyMode}
          onCreated={handleCreated}
        />
      )}

      {current && !formShown && (
        <>
          <ProgressSummary
            label={unsent.length > 0 ? "Left to send" : "All sent"}
            value={unsent.length > 0 ? sumAmounts(unsent) : currentTotal}
            percent={
              currentTotal > 0
                ? Math.round(((currentTotal - sumAmounts(unsent)) / currentTotal) * 100)
                : 100
            }
            note={`${current.sentCount} of ${current.items.length} sent`}
            sideNote={formatMonthLabelID(current.month)}
            privacyMode={privacyMode}
          />
          <section aria-label="Transfers" className="bento-card p-5 py-2.5">
            <TransferRows
              checklist={current}
              privacyMode={privacyMode}
              onOpen={(item) => setOpened({ item, checklist: current })}
              onDelete={() => handleDelete(current)}
            />
          </section>
        </>
      )}

      {others.length > 0 && (
        <section className="bento-card p-5 pb-2.5">
          <h2 className="text-xl font-bold leading-[1.2] tracking-tight">Other Months</h2>
          <ul className="mt-2">
            {others.map((checklist) => {
              const open = openMonthId === checklist.id;
              return (
                <li key={checklist.id}>
                  <button
                    type="button"
                    onClick={() => setOpenMonthId(open ? null : checklist.id)}
                    aria-expanded={open}
                    className={`min-h-[48px] justify-between py-2 ${ROW_CLASS}`}
                  >
                    <span className="text-base font-bold leading-[1.5]">
                      {formatMonthLabelID(checklist.month)}
                    </span>
                    <span
                      className="flex items-center gap-2 text-sm font-normal leading-[1.5]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {checklist.sentCount} of {checklist.items.length} sent
                      <ChevronDownIcon
                        size={16}
                        className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`}
                      />
                    </span>
                  </button>
                  {open && (
                    <TransferRows
                      checklist={checklist}
                      privacyMode={privacyMode}
                      onOpen={(item) => setOpened({ item, checklist })}
                      onDelete={() => handleDelete(checklist)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Modal
        open={opened !== null}
        title={opened?.item.title ?? ""}
        description={opened?.item.itemType === "debt_payment" ? "Debt payment" : "Savings"}
        onClose={closeSheet}
      >
        {opened && (
          <div className="space-y-4">
            <dl className="soft-divide -mt-2.5">
              <DetailRow label="Amount">{formatIDR(opened.item.amount, privacyMode)}</DetailRow>
              <DetailRow label="From">{opened.checklist.sourceAccountName}</DetailRow>
              {(opened.item.accountNumber || opened.item.bankName) && (
                <DetailRow label={opened.item.accountNumber ? opened.item.bankName || "To" : "To"}>
                  {opened.item.accountNumber ? (
                    <CopyAccountNumber
                      accountNumber={opened.item.accountNumber}
                      bankName={opened.item.bankName}
                      compact
                    />
                  ) : (
                    opened.item.bankName
                  )}
                </DetailRow>
              )}
              {opened.item.sentAt && (
                <DetailRow label="Marked as sent">
                  {formatDateID(getTodayISO(new Date(opened.item.sentAt)))}
                </DetailRow>
              )}
            </dl>
            {opened.item.sent ? (
              <button
                type="button"
                onClick={() => handleUndo(opened.item)}
                disabled={saving}
                className="btn-secondary w-full"
              >
                {saving ? "Undoing..." : "Undo, not sent yet"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSent(opened.item)}
                disabled={saving}
                className="btn-primary w-full"
              >
                {saving ? "Recording..." : "Mark as Sent"}
              </button>
            )}
            <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
              {opened.item.sent
                ? `This removes it from Cashflow and puts the amount back in ${opened.checklist.sourceAccountName}.`
                : "Transfer it in your banking app first. Marking it updates your balances here."}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
