"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import type { EmergencyFundCalculation } from "@/src/lib/finance/savings-planner";
import {
  formatAmount,
  formatDateID,
  formatIDR,
  formatMonthLabelID,
  getCurrentMonthISO,
  getTodayISO,
} from "@/src/lib/format/currency";
import { periodShortTitle, stepPeriod } from "@/src/lib/format/period";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { SavingsGoalRecord } from "@/src/modules/savings/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { GoalForm, type EmergencySuggestion } from "@/src/components/savings/GoalForm";
import { PlusIcon } from "@/src/components/ui/Icons";
import { BankLogoMark } from "@/src/components/ui/BankLogos";
import { FintechSelect, IDRInput, buildAccountOptions } from "@/src/components/ui/FormControls";
import { useFeedback } from "@/src/components/ui/Feedback";
import { ProgressRow, ProgressSummary } from "@/src/components/ui/ProgressPanels";
import {
  CopyAccountNumber,
  DetailRow,
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Modal,
  PageHeader,
} from "@/src/components/ui/Primitives";

interface SavingsApiResponse {
  goals: SavingsGoalRecord[];
  availableAccounts: AccountRecord[];
  accounts: AccountRecord[];
  emergency: {
    emergencyGoal: SavingsGoalRecord | null;
    calculation: EmergencyFundCalculation;
  };
}

/** One sheet at a time: a goal's details lead on to adding money or editing it. */
type Sheet =
  | { kind: "details" | "deposit" | "edit"; goalId: string }
  | { kind: "add"; emergency: boolean };

/** Further away than this, a month is a guess that helps nobody. */
const MAX_MONTHS_AHEAD = 600;

/** The month the target is reached with the monthly deposit, as `2028-11`. */
function reachedMonth({ progress }: SavingsGoalRecord): string | null {
  const months = progress.estimatedMonthsAtCurrentRate;
  if (!months || months > MAX_MONTHS_AHEAD) return null;
  return stepPeriod(getCurrentMonthISO(), months);
}

/** The fullest account to add money from, and a savings account only when there is no other. */
function pickSource(accounts: readonly AccountRecord[], goal: SavingsGoalRecord): string {
  const others = accounts.filter((a) => a.id !== goal.accountId);
  const everyday = others.filter((a) => !a.linkedSavingsGoalId);
  const [fullest] = [...(everyday.length > 0 ? everyday : others)].sort(
    (a, b) => b.currentBalance - a.currentBalance
  );
  return fullest?.id ?? "";
}

export default function SavingsPage() {
  const { privacyMode } = useAppPreferences();
  const { notify, confirm } = useFeedback();
  const router = useRouter();
  const [data, setData] = useState<SavingsApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [sheet, setSheet] = useState<Sheet | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);

  const [sourceId, setSourceId] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  // State only changes after a render, too late for the second tap of a double tap.
  const submitting = useRef(false);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      setData(await apiRequest<SavingsApiResponse>("/api/savings"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load savings goals.");
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Payday Split sends people here for the goal that its split is missing.
  const loaded = data !== null;
  useEffect(() => {
    if (!loaded) return;
    const wanted = new URLSearchParams(window.location.search).get("new");
    if (wanted !== "emergency" && wanted !== "general") return;
    router.replace("/savings", { scroll: false });
    setSheet({ kind: "add", emergency: wanted === "emergency" });
  }, [loaded, router]);

  const goals = data?.goals ?? [];
  const opened = sheet && "goalId" in sheet ? goals.find((g) => g.id === sheet.goalId) : undefined;
  const emergencyGoal = data?.emergency.emergencyGoal ?? null;
  const calculation = data?.emergency.calculation;
  const suggestion: EmergencySuggestion | null =
    calculation && calculation.recommendedTarget > 0
      ? { months: calculation.targetMonths, target: calculation.recommendedTarget }
      : null;

  const totalSaved = goals.reduce((sum, g) => sum + g.currentAmount, 0);
  const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);
  const totalPercent =
    totalTarget > 0
      ? Math.min(100, Math.max(0, Math.floor((totalSaved / totalTarget) * 100)))
      : 0;

  function openDeposit(goal: SavingsGoalRecord) {
    const planned = goal.allocationMode === "fixed" ? goal.allocationValue : 0;
    const next = Math.min(planned, goal.progress.remainingAmount);
    setSourceId(pickSource(data?.accounts ?? [], goal));
    setAmount(next > 0 ? String(next) : "");
    setSheet({ kind: "deposit", goalId: goal.id });
  }

  async function undoDeposit(goal: SavingsGoalRecord, transactionId: string) {
    try {
      await apiRequest(`/api/transactions/${transactionId}`, { method: "DELETE" });
      notify(`The money is out of ${goal.name} again.`);
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not undo this deposit.", "error");
    }
  }

  async function handleDeposit(e: FormEvent, goal: SavingsGoalRecord) {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      const value = Math.round(Number(amount) || 0);
      const { transactionId } = await apiRequest<{ transactionId: string }>(
        `/api/savings/${goal.id}/contribute`,
        {
          method: "POST",
          body: JSON.stringify({ sourceAccountId: sourceId, amount: value, date: getTodayISO() }),
        }
      );
      closeSheet();
      notify(`${formatAmount(value, privacyMode)} added to ${goal.name}.`, "success", {
        label: "Undo",
        onAction: () => void undoDeposit(goal, transactionId),
      });
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not add this money.", "error");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function changeTarget(goal: SavingsGoalRecord, targetAmount: number, undo = true) {
    try {
      await apiRequest(`/api/savings/${goal.id}`, {
        method: "PATCH",
        body: JSON.stringify({ targetAmount }),
      });
      notify(
        `The target is ${formatAmount(targetAmount, privacyMode)} now.`,
        "success",
        undo
          ? { label: "Undo", onAction: () => void changeTarget(goal, goal.targetAmount, false) }
          : undefined
      );
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not change the target.", "error");
    }
  }

  async function handleDelete(goal: SavingsGoalRecord) {
    const agreed = await confirm({
      title: `Delete ${goal.name}?`,
      message: `The account ${goal.accountName} and the money in it stay. So do past deposits in Cashflow.`,
      confirmLabel: "Delete",
    });
    if (!agreed) return;
    try {
      await apiRequest(`/api/savings/${goal.id}`, { method: "DELETE" });
      closeSheet();
      notify(`${goal.name} deleted.`);
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not delete this goal.", "error");
    }
  }

  function sheetHeading(): { title: string; description?: string } {
    if (sheet?.kind === "add") {
      return { title: sheet.emergency ? "Start an Emergency Fund" : "Create Goal" };
    }
    if (!sheet || !opened) return { title: "" };
    if (sheet.kind === "edit") return { title: "Edit Goal", description: opened.name };
    if (sheet.kind === "deposit") return { title: "Add Money", description: `To ${opened.name}` };
    if (opened.goalType === "emergency") {
      return { title: opened.name, description: "Emergency fund" };
    }
    // An account made together with its goal has the same name.
    return {
      title: opened.name,
      description: opened.accountName === opened.name ? undefined : opened.accountName,
    };
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Savings Goals" description="What you put aside, each goal in its own account.">
        <button
          type="button"
          onClick={() => setSheet({ kind: "add", emergency: false })}
          disabled={!data}
          className="btn-primary px-4 text-sm"
        >
          <PlusIcon size={16} />
          <span>Create Goal</span>
        </button>
      </PageHeader>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {!data && !error && <LoadingPanel label="Loading your savings goals..." />}

      {data && goals.length === 0 && (
        <EmptyState
          title="No savings goals yet"
          description="Save for a home, a trip or bad days in an account of its own, and see how far you are."
          actionLabel="Create first goal"
          onAction={() => setSheet({ kind: "add", emergency: false })}
          secondaryLabel="Start an emergency fund"
          onSecondary={() => setSheet({ kind: "add", emergency: true })}
        />
      )}

      {goals.length > 0 && (
        <>
          <ProgressSummary
            label="Total saved"
            value={totalSaved}
            percent={totalPercent}
            note={`of ${formatAmount(totalTarget, privacyMode)}`}
            sideNote={`${totalPercent}%`}
            privacyMode={privacyMode}
          />

          <section aria-label="Savings goals" className="bento-card p-5 py-2.5">
            <ul
              className={`grid grid-cols-1 gap-x-10 ${
                goals.length > 1 || !emergencyGoal ? "md:grid-cols-2" : ""
              }`}
            >
              {goals.map((goal) => {
                const { progressPercent, remainingAmount } = goal.progress;
                const month = reachedMonth(goal);
                return (
                  <li key={goal.id} className="min-w-0">
                    <ProgressRow
                      icon={
                        <span className="flex w-10 shrink-0 justify-center">
                          <BankLogoMark bankName={goal.bankName} size="xs" />
                        </span>
                      }
                      name={goal.name}
                      amount={formatAmount(goal.currentAmount, privacyMode)}
                      percent={progressPercent}
                      note={
                        <span className="flex items-center justify-between gap-3">
                          <span>of {formatAmount(goal.targetAmount, privacyMode)}</span>
                          {remainingAmount === 0 ? (
                            <span style={{ color: "var(--money-income)" }}>Reached</span>
                          ) : (
                            month && <span>{periodShortTitle(month)}</span>
                          )}
                        </span>
                      }
                      spokenNote={`${progressPercent}% of the target${
                        month ? `, reached in ${formatMonthLabelID(month)}` : ""
                      }. Open to add money or edit.`}
                      onOpen={() => setSheet({ kind: "details", goalId: goal.id })}
                    />
                  </li>
                );
              })}
              {!emergencyGoal && (
                <li className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setSheet({ kind: "add", emergency: true })}
                    aria-haspopup="dialog"
                    className="-mx-2.5 flex min-h-[64px] w-[calc(100%+1.25rem)] items-center gap-3 rounded-[12px] px-2.5 py-2.5 text-left transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)]"
                  >
                    <span
                      className="flex w-10 shrink-0 justify-center"
                      style={{ color: "var(--brand-accent)" }}
                    >
                      <PlusIcon size={18} />
                    </span>
                    <span className="min-w-0">
                      <span
                        className="block text-base font-bold leading-[1.5]"
                        style={{ color: "var(--brand-accent)" }}
                      >
                        Start an emergency fund
                      </span>
                      <span
                        className="block text-sm font-normal leading-[1.5] tabular-nums-idr"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {suggestion
                          ? `${suggestion.months} months of essentials is ${formatAmount(suggestion.target, privacyMode)}`
                          : "For when income stops or something breaks"}
                      </span>
                    </span>
                  </button>
                </li>
              )}
            </ul>
          </section>
        </>
      )}

      <Modal
        open={sheet?.kind === "add" || opened !== undefined}
        {...sheetHeading()}
        onClose={closeSheet}
      >
        {sheet?.kind === "details" && opened && (
          <GoalDetails
            goal={opened}
            calculation={opened.id === emergencyGoal?.id ? calculation : undefined}
            canDeposit={(data?.accounts ?? []).some((a) => a.id !== opened.accountId)}
            onDeposit={() => openDeposit(opened)}
            onEdit={() => setSheet({ kind: "edit", goalId: opened.id })}
            onDelete={() => void handleDelete(opened)}
            onUseTarget={(target) => void changeTarget(opened, target)}
          />
        )}

        {data && (sheet?.kind === "add" || (sheet?.kind === "edit" && opened)) && (
          <GoalForm
            goal={opened ?? null}
            startAsEmergency={sheet.kind === "add" && sheet.emergency}
            canBeEmergency={!emergencyGoal || emergencyGoal.id === opened?.id}
            suggestion={suggestion}
            freeAccounts={data.availableAccounts}
            onSaved={() => {
              closeSheet();
              notify("Goal saved.");
              void loadData();
            }}
            onCancel={closeSheet}
          />
        )}

        {sheet?.kind === "deposit" && opened && (
          <form onSubmit={(e) => void handleDeposit(e, opened)} className="space-y-4">
            <div>
              <label htmlFor="deposit-amount" className="field-label">
                Amount (IDR)
              </label>
              <IDRInput
                id="deposit-amount"
                variant="hero"
                required
                value={amount}
                onChange={setAmount}
              />
            </div>
            <div>
              <label htmlFor="deposit-source" className="field-label">
                From
              </label>
              <FintechSelect
                id="deposit-source"
                ariaLabel="From"
                value={sourceId}
                onChange={setSourceId}
                options={buildAccountOptions(data?.accounts ?? [], {
                  privacyMode,
                  excludeId: opened.accountId,
                })}
                searchPlaceholder="Search accounts..."
              />
            </div>
            <p
              className="text-sm font-normal leading-[1.5]"
              style={{ color: "var(--text-secondary)" }}
            >
              Transfer it in your banking app first. This updates your balances here, dated today.
            </p>
            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? "Adding..." : "Add Money"}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}

function GoalDetails({
  goal,
  calculation,
  canDeposit,
  onDeposit,
  onEdit,
  onDelete,
  onUseTarget,
}: {
  goal: SavingsGoalRecord;
  /** Only for the emergency fund. */
  calculation?: EmergencyFundCalculation;
  canDeposit: boolean;
  onDeposit: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onUseTarget: (target: number) => void;
}) {
  const { privacyMode } = useAppPreferences();
  const { remainingAmount, requiredMonthlyContribution: needed } = goal.progress;
  const month = reachedMonth(goal);
  const dateIsPast = goal.targetDate !== null && goal.targetDate < getTodayISO();
  const advised = calculation?.recommendedTarget ?? 0;

  return (
    <div className="space-y-4">
      <dl className="soft-divide -mt-2.5">
        <DetailRow label="Saved">{formatIDR(goal.currentAmount, privacyMode)}</DetailRow>
        <DetailRow label="Left to save">
          {remainingAmount === 0 ? "Nothing, reached" : formatIDR(remainingAmount, privacyMode)}
        </DetailRow>
        {month && (
          <DetailRow label={`With ${formatAmount(goal.allocationValue, privacyMode)} a month`}>
            {formatMonthLabelID(month)}
          </DetailRow>
        )}
        {goal.targetDate && remainingAmount > 0 && (
          <DetailRow
            label={
              dateIsPast
                ? "Target date has passed"
                : `To make it by ${formatDateID(goal.targetDate)}`
            }
          >
            {dateIsPast || needed === null
              ? formatDateID(goal.targetDate)
              : `${formatAmount(needed, privacyMode)} a month`}
          </DetailRow>
        )}
        {calculation && advised > 0 && (
          <>
            <DetailRow label="Covers your essentials for">
              {calculation.coverageMonths} {calculation.coverageMonths === 1 ? "month" : "months"}
            </DetailRow>
            <DetailRow
              label={
                <>
                  {calculation.targetMonths} months of essentials
                  {advised !== goal.targetAmount && (
                    <button
                      type="button"
                      onClick={() => onUseTarget(advised)}
                      className="tap-target block font-bold"
                      style={{ color: "var(--brand-accent)" }}
                    >
                      Use as target
                    </button>
                  )}
                </>
              }
            >
              {formatIDR(advised, privacyMode)}
            </DetailRow>
          </>
        )}
        <DetailRow label={goal.bankName}>
          <CopyAccountNumber
            accountNumber={goal.accountNumber}
            bankName={goal.bankName}
            compact
          />
        </DetailRow>
      </dl>
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={onDeposit}
          disabled={!canDeposit}
          className="btn-primary w-full"
        >
          Add Money
        </button>
        {!canDeposit && (
          <p
            className="text-sm font-normal leading-[1.5]"
            style={{ color: "var(--text-secondary)" }}
          >
            To add money, first add the account it comes from in Cards &amp; Accounts.
          </p>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={onEdit} className="btn-secondary">
            Edit
          </button>
          <button type="button" onClick={onDelete} className="btn-danger">
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
