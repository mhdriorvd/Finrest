"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { DEBT_ORDER_OPTIONS, type DebtOrder } from "@/src/lib/finance/debt-plan";
import { calculateSmartSplit, type SmartSplitGroups } from "@/src/lib/finance/smart-split";
import { formatAmount, formatMonthLabelID } from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { PaydaySetup } from "@/src/modules/planner/service";
import { AnimatedIDR } from "@/src/components/motion/GsapPrimitives";
import { useFeedback } from "@/src/components/ui/Feedback";
import {
  FintechMonthPicker,
  FintechSelect,
  FintechSwitch,
  IDRInput,
  buildAccountOptions,
} from "@/src/components/ui/FormControls";
import { ChevronDownIcon } from "@/src/components/ui/Icons";

const GROUPS: { key: keyof SmartSplitGroups; label: string; fill: string }[] = [
  { key: "essentials", label: "Essentials", fill: "var(--chart-6)" },
  { key: "debts", label: "Debt payments", fill: "var(--chart-5)" },
  { key: "emergency", label: "Emergency fund", fill: "var(--chart-1)" },
  { key: "goals", label: "Savings goals", fill: "var(--chart-3)" },
  {
    key: "unassigned",
    label: "Not assigned",
    // Striped: this part has no place yet.
    fill: "repeating-linear-gradient(135deg, var(--series-rest) 0 2px, transparent 2px 5px)",
  },
];

const MISSING_GOAL = {
  emergency: { note: "No emergency fund goal yet", action: "Add an emergency fund" },
  general: { note: "No savings goal to fill", action: "Add a savings goal" },
};

/** Percentages as typed, in the user's own split. */
interface Shares {
  emergency: string;
  debt: string;
  goals: string;
}

const SHARE_FIELDS: { key: keyof Shares; label: string }[] = [
  { key: "emergency", label: "Emergency" },
  { key: "debt", label: "Debts" },
  { key: "goals", label: "Goals" },
];

function toPercent(value: string): number {
  return Math.min(100, Math.max(0, Math.round(Number(value) || 0)));
}

function Hint({ tone = "quiet", children }: { tone?: "quiet" | "danger"; children: ReactNode }) {
  return (
    <p
      role={tone === "danger" ? "alert" : undefined}
      className={`mt-1.5 text-sm leading-[1.5] ${tone === "danger" ? "font-bold" : "font-normal"}`}
      style={{ color: tone === "danger" ? "var(--status-danger)" : "var(--text-secondary)" }}
    >
      {children}
    </p>
  );
}

/** The paycheck on one side, and on the other where it goes, worked out while typing. */
export function SplitForm({
  accounts,
  firstMonth,
  takenMonths,
  privacyMode,
  onCreated,
}: {
  accounts: AccountRecord[];
  firstMonth: string;
  /** Months that already have a checklist. */
  takenMonths: readonly string[];
  privacyMode: boolean;
  onCreated: () => Promise<void>;
}) {
  const { notify } = useFeedback();
  const [month, setMonth] = useState(firstMonth);
  const [setup, setSetup] = useState<PaydaySetup | null>(null);

  // Null until the user types: then what Finrest knows of the month fills the field.
  const [typedPaycheck, setTypedPaycheck] = useState<string | null>(null);
  const [typedEssentials, setTypedEssentials] = useState<string | null>(null);
  const [chosenAccountId, setChosenAccountId] = useState<string | null>(null);
  const [order, setOrder] = useState<DebtOrder>("avalanche");
  const [shares, setShares] = useState<Shares | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  // State only changes after a render, too late for the second tap of a double tap.
  const submitting = useRef(false);
  const latestLoad = useRef(0);

  useEffect(() => {
    const load = ++latestLoad.current;
    apiRequest<{ setup: PaydaySetup }>(`/api/planner/setup?month=${month}`)
      .then((res) => {
        if (load === latestLoad.current) setSetup(res.setup);
      })
      .catch((err) => {
        if (load !== latestLoad.current) return;
        notify(err instanceof Error ? err.message : "Could not load your debts and goals.", "error");
      });
  }, [month, notify]);

  const recorded = setup?.paycheck ?? null;
  const average = setup?.essentials ?? null;
  const paycheck = typedPaycheck ?? (recorded ? String(recorded.amount) : "");
  const essentials = typedEssentials ?? (average ? String(average.amount) : "");
  const accountId =
    chosenAccountId ??
    (accounts.find((a) => a.id === recorded?.accountId) ??
      accounts.find((a) => a.role === "operational") ??
      accounts[0])!.id;

  const override = useMemo(
    () =>
      shares
        ? {
            emergencyPercent: toPercent(shares.emergency),
            extraDebtPercent: toPercent(shares.debt),
            goalsPercent: toPercent(shares.goals),
          }
        : undefined,
    [shares]
  );
  const sharesTotal = override
    ? override.emergencyPercent + override.extraDebtPercent + override.goalsPercent
    : 0;

  const split = useMemo(
    () =>
      setup &&
      calculateSmartSplit({
        ...setup.basis,
        incomeAmount: Number(paycheck) || 0,
        essentialExpenseAmount: Number(essentials) || 0,
        debtStrategy: order,
        override,
      }),
    [setup, paycheck, essentials, order, override]
  );

  const monthTaken = takenMonths.includes(month);
  const debtCount = setup?.basis.debts.length ?? 0;
  const ready = split !== null && split.incomeAmount > 0;
  const short = ready && split.shortfallAmount > 0;
  const total = split ? Object.values(split.groups).reduce((sum, value) => sum + value, 0) : 0;
  const groups = ready ? GROUPS.filter((g) => split.groups[g.key] > 0) : [];
  const missing = split?.missingGoal ? MISSING_GOAL[split.missingGoal] : null;

  function transferNames(key: keyof SmartSplitGroups): string {
    const items = split?.checklistItems ?? [];
    return items
      .filter((i) =>
        key === "debts"
          ? i.itemType === "debt_payment"
          : key === "emergency"
            ? i.category === "emergency_fund"
            : key === "goals" && i.category === "savings_goal"
      )
      .map((i) => i.title)
      .join(", ");
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!split || submitting.current) return;
    if (monthTaken || sharesTotal > 100) {
      setMoreOpen(true);
      notify(
        monthTaken
          ? `${formatMonthLabelID(month)} already has a checklist. Choose another month.`
          : "Your percentages add up to more than 100%.",
        "error"
      );
      return;
    }
    if (split.checklistItems.length === 0) {
      notify("There is nothing to transfer yet. Add a savings goal or a debt first.", "error");
      return;
    }
    submitting.current = true;
    setCreating(true);
    try {
      await apiRequest("/api/planner/checklists", {
        method: "POST",
        body: JSON.stringify({
          month,
          sourceAccountId: accountId,
          incomeAmount: Number(paycheck),
          essentialExpenseAmount: Number(essentials) || 0,
          debtStrategy: order,
          override,
        }),
      });
      await onCreated();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not create the checklist.", "error");
    } finally {
      submitting.current = false;
      setCreating(false);
    }
  }

  return (
    <form
      onSubmit={handleCreate}
      className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12"
      aria-label="Split a paycheck"
    >
      <section className="bento-card min-w-0 p-5 pb-2 lg:col-span-5" aria-label="Your paycheck">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <div>
            <label htmlFor="pl-paycheck" className="field-label">
              Paycheck (IDR)
            </label>
            <IDRInput id="pl-paycheck" required value={paycheck} onChange={setTypedPaycheck} />
            {recorded && typedPaycheck === null && (
              <Hint>Recorded as Salary in {formatMonthLabelID(month)}.</Hint>
            )}
          </div>
          <div>
            <label htmlFor="pl-essentials" className="field-label">
              Essentials a month (IDR)
            </label>
            <IDRInput id="pl-essentials" value={essentials} onChange={setTypedEssentials} />
            <Hint>
              {average && typedEssentials === null
                ? average.monthsCount > 1
                  ? `Your average over ${average.monthsCount} months.`
                  : "What you spent in one month so far."
                : "Food, rent, transport and bills."}
            </Hint>
          </div>
          <div>
            <label htmlFor="pl-account" className="field-label">
              Paid into
            </label>
            <FintechSelect
              id="pl-account"
              ariaLabel="Paid into"
              value={accountId}
              onChange={setChosenAccountId}
              options={buildAccountOptions(accounts, { privacyMode })}
              searchPlaceholder="Search accounts..."
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          aria-controls="pl-more"
          className="mt-2 flex min-h-[44px] w-full items-center justify-between gap-3 text-sm font-bold leading-[1.5]"
          style={{ color: "var(--brand-accent)" }}
        >
          More options
          <ChevronDownIcon
            size={16}
            className={`transition-transform duration-150 ${moreOpen ? "rotate-180" : ""}`}
          />
        </button>
        <div id="pl-more" hidden={!moreOpen}>
          <div className="grid grid-cols-1 gap-4 pb-3 pt-2 sm:grid-cols-2 lg:grid-cols-1">
            <div>
              <label htmlFor="pl-month" className="field-label">
                Month
              </label>
              <FintechMonthPicker
                id="pl-month"
                ariaLabel="Payday month"
                value={month}
                onChange={setMonth}
                className="max-w-[270px]"
              />
              {monthTaken && (
                <Hint tone="danger">{formatMonthLabelID(month)} already has a checklist.</Hint>
              )}
            </div>
            {debtCount > 1 && (
              <div>
                <label htmlFor="pl-order" className="field-label">
                  Pay off first
                </label>
                <FintechSelect
                  id="pl-order"
                  ariaLabel="Pay off first"
                  value={order}
                  onChange={(v) => setOrder(v as DebtOrder)}
                  searchable={false}
                  options={DEBT_ORDER_OPTIONS}
                />
              </div>
            )}
            <div className="sm:col-span-2 lg:col-span-1">
              <div className="flex min-h-[44px] items-center justify-between gap-3">
                <label htmlFor="pl-own" className="cursor-pointer text-sm font-bold leading-[1.5]">
                  My own percentages
                </label>
                <FintechSwitch
                  id="pl-own"
                  checked={shares !== null}
                  // Starts from the split on screen, so there is something real to change.
                  onChange={(on) =>
                    setShares(
                      on && split
                        ? {
                            emergency: String(split.ratios.emergencyPercent),
                            debt: String(split.ratios.extraDebtPercent),
                            goals: String(split.ratios.goalsPercent),
                          }
                        : null
                    )
                  }
                  ariaLabel="Split by my own percentages"
                />
              </div>
              {shares && (
                <>
                  <div className="mt-1 grid grid-cols-3 gap-2.5">
                    {SHARE_FIELDS.map(({ key, label }) => (
                      <div key={key} className="flex flex-col justify-end">
                        <label htmlFor={`pl-share-${key}`} className="field-label">
                          {label}
                        </label>
                        <input
                          id={`pl-share-${key}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={100}
                          value={shares[key]}
                          onChange={(e) => setShares({ ...shares, [key]: e.target.value })}
                          className="control-input tabular-nums-idr"
                        />
                      </div>
                    ))}
                  </div>
                  {sharesTotal > 100 ? (
                    <Hint tone="danger">Together {sharesTotal}%. Keep it at 100% or less.</Hint>
                  ) : (
                    <Hint>{sharesTotal}% of what is left to split.</Hint>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="@container bento-card min-w-0 p-5 lg:col-span-7" aria-label="The split">
        <h2 className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
          {short ? "Short in" : "Left to split in"} {formatMonthLabelID(month)}
        </h2>
        {ready ? (
          <>
            <p
              className="mt-1 text-[length:min(var(--type-display),11cqw)] font-bold leading-[1.2] tracking-[-0.03em] tabular-nums-idr"
              style={{ color: short ? "var(--money-expense)" : "var(--text-primary)" }}
            >
              <AnimatedIDR
                value={short ? split.shortfallAmount : split.surplusAmount}
                privacyMode={privacyMode}
              />
            </p>
            <p
              className="mt-1 text-sm font-normal leading-[1.5]"
              style={{ color: "var(--text-secondary)" }}
            >
              {short
                ? "Essentials and minimum debt payments are more than this paycheck."
                : override
                  ? "After essentials and minimum debt payments."
                  : split.reason}
            </p>
          </>
        ) : (
          <p className="mt-1 text-base font-normal leading-[1.5]">
            Enter your paycheck to see where it goes.
          </p>
        )}

        <div
          className="mt-4 flex h-3 w-full gap-0.5 overflow-hidden rounded-full"
          style={{ backgroundColor: ready ? undefined : "var(--bg-subtle)" }}
          aria-hidden="true"
        >
          {groups.map((g) => (
            <span
              key={g.key}
              className="h-full min-w-[3px] transition-[flex-grow] duration-300"
              style={{
                flex: `${split!.groups[g.key] / Math.max(1, total)} 1 0`,
                background: g.fill,
              }}
            />
          ))}
        </div>

        <ul className="mt-2">
          {groups.map((g) => {
            const note =
              g.key === "unassigned" ? (missing?.note ?? "Stays in your account") : transferNames(g.key);
            return (
              <li key={g.key} className="flex items-start gap-3 py-2">
                <span
                  className="mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: g.fill }}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-base font-normal leading-[1.5]">
                      {g.label}
                    </span>
                    <span className="shrink-0 text-base font-bold leading-[1.5] tabular-nums-idr">
                      {formatAmount(split!.groups[g.key], privacyMode)}
                    </span>
                  </span>
                  {note && (
                    <span
                      className="block max-w-[55cqw] truncate text-sm font-normal leading-[1.5]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {note}
                    </span>
                  )}
                  {g.key === "unassigned" && missing && (
                    <Link
                      href={`/savings?new=${split!.missingGoal}`}
                      className="inline-flex min-h-[44px] items-center text-sm font-bold leading-[1.5]"
                      style={{ color: "var(--brand-accent)" }}
                    >
                      {missing.action}
                    </Link>
                  )}
                </span>
              </li>
            );
          })}
        </ul>

        <button
          type="submit"
          disabled={creating || !setup}
          className="btn-primary mt-3 w-full px-6 sm:w-auto"
        >
          {creating ? "Creating..." : "Create Checklist"}
        </button>
      </section>
    </form>
  );
}
