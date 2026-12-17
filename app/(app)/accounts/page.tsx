"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { formatAmount } from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { AccountForm } from "@/src/components/accounts/AccountForm";
import { TransferForm, type RecordedTransfer } from "@/src/components/accounts/TransferForm";
import { ROLE_LABELS, isSavingsAccount } from "@/src/components/accounts/roles";
import { AtmBankCard } from "@/src/components/ui/AtmBankCard";
import { BankLogoMark } from "@/src/components/ui/BankLogos";
import { useFeedback } from "@/src/components/ui/Feedback";
import { ChevronDownIcon, PlusIcon, TransferIcon } from "@/src/components/ui/Icons";
import { ProgressSummary } from "@/src/components/ui/ProgressPanels";
import {
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Modal,
  PageHeader,
} from "@/src/components/ui/Primitives";

const ROW_CLASS =
  "-mx-2.5 flex min-h-[56px] w-[calc(100%+1.25rem)] items-center gap-3 rounded-[12px] px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)]";

interface AccountsApiResponse {
  accounts: AccountRecord[];
  /** Nothing refers to these yet, so they can be deleted. */
  unusedIds: string[];
}

/** One sheet at a time: an account's card leads on to a transfer or editing it. */
type Sheet =
  | { kind: "details" | "edit"; accountId: string }
  | { kind: "transfer"; sourceId?: string }
  | { kind: "add" };

/** The goal an account is for. One that was made together with its goal has the same name. */
function goalOf({ name, linkedSavingsGoalName: goal }: AccountRecord): string | null {
  return goal === name ? null : goal;
}

function AccountRows({
  heading,
  accounts,
  onOpen,
}: {
  heading?: string;
  accounts: readonly AccountRecord[];
  onOpen: (account: AccountRecord) => void;
}) {
  const { privacyMode } = useAppPreferences();
  if (accounts.length === 0) return null;
  return (
    <div>
      {heading && (
        <h2 className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
          {heading}
        </h2>
      )}
      <ul
        className={`mt-1 grid grid-cols-1 gap-x-10 ${accounts.length > 1 ? "md:grid-cols-2" : ""}`}
      >
        {accounts.map((account) => {
          const goal = goalOf(account);
          return (
            <li key={account.id} className="min-w-0">
              <button
                type="button"
                onClick={() => onOpen(account)}
                aria-haspopup="dialog"
                className={`@container ${ROW_CLASS}`}
              >
                <span className="flex w-10 shrink-0 justify-center">
                  <BankLogoMark bankName={account.bankName} size="xs" />
                </span>
                <span className="min-w-0 max-w-[55cqw]">
                  <span className="block truncate text-base font-bold leading-[1.5]">
                    {account.name}
                  </span>
                  {goal && (
                    <span
                      className="block truncate text-sm font-normal leading-[1.5]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {goal}
                    </span>
                  )}
                </span>
                <span
                  className="ml-auto shrink-0 text-base font-bold leading-[1.5] tabular-nums-idr"
                  style={{
                    color: account.isArchived
                      ? "var(--text-secondary)"
                      : account.currentBalance < 0
                        ? "var(--money-expense)"
                        : "var(--text-primary)",
                  }}
                >
                  {formatAmount(account.currentBalance, privacyMode)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function AccountsPage() {
  const { privacyMode } = useAppPreferences();
  const { notify, confirm } = useFeedback();
  const [data, setData] = useState<AccountsApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [sheet, setSheet] = useState<Sheet | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);
  const [archivedOpen, setArchivedOpen] = useState(false);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      setData(await apiRequest<AccountsApiResponse>("/api/accounts?includeArchived=true"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your accounts.");
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const byBalance = [...(data?.accounts ?? [])].sort((a, b) => b.currentBalance - a.currentBalance);
  const active = byBalance.filter((a) => !a.isArchived);
  const archived = byBalance.filter((a) => a.isArchived);
  const total = active.reduce((sum, a) => sum + a.currentBalance, 0);
  const opened =
    sheet && "accountId" in sheet ? byBalance.find((a) => a.id === sheet.accountId) : undefined;

  function openAccount(account: AccountRecord) {
    setSheet({ kind: "details", accountId: account.id });
  }

  async function setArchived(account: AccountRecord, isArchived: boolean) {
    try {
      await apiRequest(`/api/accounts/${account.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isArchived }),
      });
      closeSheet();
      notify(
        isArchived ? `${account.name} archived.` : `${account.name} is back in your accounts.`,
        "success",
        isArchived
          ? { label: "Undo", onAction: () => void setArchived(account, false) }
          : undefined
      );
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not change this account.", "error");
    }
  }

  async function handleDelete(account: AccountRecord) {
    const agreed = await confirm({
      title: `Delete ${account.name}?`,
      message: "It has no entries yet, so nothing in Cashflow changes.",
      confirmLabel: "Delete",
    });
    if (!agreed) return;
    try {
      await apiRequest(`/api/accounts/${account.id}`, { method: "DELETE" });
      closeSheet();
      notify(`${account.name} deleted.`);
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not delete this account.", "error");
    }
  }

  async function undoTransfer(transactionId: string) {
    try {
      await apiRequest(`/api/transactions/${transactionId}`, { method: "DELETE" });
      notify("The transfer is undone.");
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not undo this transfer.", "error");
    }
  }

  function handleTransferred({ transactionId, amount, to }: RecordedTransfer) {
    closeSheet();
    notify(`${formatAmount(amount, privacyMode)} moved to ${to.name}.`, "success", {
      label: "Undo",
      onAction: () => void undoTransfer(transactionId),
    });
    void loadData();
  }

  function sheetHeading(): { title: string; description?: string } {
    if (sheet?.kind === "add") return { title: "Add Account" };
    if (sheet?.kind === "transfer") return { title: "Transfer" };
    if (!sheet || !opened) return { title: "" };
    if (sheet.kind === "edit") return { title: "Edit Account", description: opened.name };
    const goal = goalOf(opened);
    return { title: opened.name, description: goal ? `Saved for ${goal}` : undefined };
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Cards & Accounts" description="Where your money is.">
        {active.length >= 2 && (
          <button
            type="button"
            onClick={() => setSheet({ kind: "transfer" })}
            className="btn-secondary px-3.5 text-sm"
          >
            <TransferIcon size={16} />
            <span>Transfer</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setSheet({ kind: "add" })}
          disabled={!data}
          className="btn-primary px-4 text-sm"
        >
          <PlusIcon size={16} />
          <span>Add Account</span>
        </button>
      </PageHeader>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {!data && !error && <LoadingPanel label="Loading your accounts..." />}

      {data && active.length === 0 && (
        <EmptyState
          title="No accounts yet"
          description="Add the bank accounts, e-wallets and cash you use, and see what you have in one place."
          actionLabel="Add first account"
          onAction={() => setSheet({ kind: "add" })}
        />
      )}

      {active.length > 0 && (
        <>
          <ProgressSummary
            label="Total balance"
            value={total}
            valueColor={total < 0 ? "var(--money-expense)" : undefined}
            note={`${active.length} ${active.length === 1 ? "account" : "accounts"}`}
            privacyMode={privacyMode}
          />
          <section aria-label="Accounts" className="bento-card space-y-4 p-5 pb-2.5">
            <AccountRows
              heading="Everyday"
              accounts={active.filter((a) => !isSavingsAccount(a))}
              onOpen={openAccount}
            />
            <AccountRows
              heading="Savings"
              accounts={active.filter(isSavingsAccount)}
              onOpen={openAccount}
            />
          </section>
        </>
      )}

      {archived.length > 0 && (
        <section aria-label="Archived accounts" className="bento-card p-5 py-2.5">
          <button
            type="button"
            onClick={() => setArchivedOpen((open) => !open)}
            aria-expanded={archivedOpen}
            className={`justify-between ${ROW_CLASS}`}
          >
            <span className="text-base font-bold leading-[1.5]">Archived</span>
            <span
              className="flex items-center gap-2 text-sm font-normal leading-[1.5]"
              style={{ color: "var(--text-secondary)" }}
            >
              {archived.length}
              <ChevronDownIcon
                size={16}
                className={`transition-transform duration-150 ${archivedOpen ? "rotate-180" : ""}`}
              />
            </span>
          </button>
          {archivedOpen && <AccountRows accounts={archived} onOpen={openAccount} />}
        </section>
      )}

      <Modal
        open={sheet?.kind === "add" || sheet?.kind === "transfer" || opened !== undefined}
        {...sheetHeading()}
        onClose={closeSheet}
      >
        {sheet?.kind === "details" && opened && (
          <AccountDetails
            account={opened}
            isUnused={data?.unusedIds.includes(opened.id) ?? false}
            canTransfer={!opened.isArchived && active.length >= 2}
            onTransfer={() => setSheet({ kind: "transfer", sourceId: opened.id })}
            onEdit={() => setSheet({ kind: "edit", accountId: opened.id })}
            onArchive={(next) => void setArchived(opened, next)}
            onDelete={() => void handleDelete(opened)}
          />
        )}

        {sheet?.kind === "transfer" && (
          <TransferForm
            accounts={active}
            sourceId={sheet.sourceId}
            onRecorded={handleTransferred}
          />
        )}

        {(sheet?.kind === "add" || (sheet?.kind === "edit" && opened)) && (
          <AccountForm
            account={opened ?? null}
            onSaved={() => {
              closeSheet();
              notify("Account saved.");
              void loadData();
            }}
            onCancel={closeSheet}
          />
        )}
      </Modal>
    </div>
  );
}

function AccountDetails({
  account,
  isUnused,
  canTransfer,
  onTransfer,
  onEdit,
  onArchive,
  onDelete,
}: {
  account: AccountRecord;
  isUnused: boolean;
  canTransfer: boolean;
  onTransfer: () => void;
  onEdit: () => void;
  onArchive: (isArchived: boolean) => void;
  onDelete: () => void;
}) {
  const { privacyMode } = useAppPreferences();
  return (
    <div className="space-y-4">
      <AtmBankCard
        title={account.bankName}
        subtitle={account.accountHolder}
        bankName={account.bankName}
        accountNumber={account.accountNumber}
        balance={account.currentBalance}
        badge={account.isArchived ? "Archived" : ROLE_LABELS[account.role]}
        isArchived={account.isArchived}
        privacyMode={privacyMode}
      />
      <div className="space-y-2.5">
        {canTransfer && (
          <button type="button" onClick={onTransfer} className="btn-primary w-full">
            Transfer
          </button>
        )}
        {account.isArchived && (
          <button type="button" onClick={() => onArchive(false)} className="btn-primary w-full">
            Restore
          </button>
        )}
        {!account.isArchived && !isUnused && (
          <Link href={`/transactions?account=${account.id}`} className="btn-secondary w-full">
            See in Cashflow
          </Link>
        )}
        <div className="flex gap-2.5">
          <button type="button" onClick={onEdit} className="btn-secondary flex-1">
            Edit
          </button>
          {!account.isArchived && !isUnused && (
            <button type="button" onClick={() => onArchive(true)} className="btn-secondary flex-1">
              Archive
            </button>
          )}
          {isUnused && (
            <button type="button" onClick={onDelete} className="btn-danger flex-1">
              Delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
