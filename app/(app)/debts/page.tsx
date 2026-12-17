"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  compareDebtStrategies,
  sortDebtsByStrategy,
  type InterestType,
} from "@/src/lib/finance/debt-engine";
import {
  DEBT_ORDER_OPTIONS,
  EMPTY_DEBT_PLAN,
  describePlanLead,
  findCheaperOrder,
  ordinalDay,
  parseDebtPlan,
  type DebtOrder,
  type DebtPlan,
} from "@/src/lib/finance/debt-plan";
import {
  formatAmount,
  formatIDR,
  formatMonthLabelID,
  getCurrentMonthISO,
  getTodayISO,
} from "@/src/lib/format/currency";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { DebtRecord } from "@/src/modules/debts/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { ChevronDownIcon, ChevronRightIcon, PlusIcon } from "@/src/components/ui/Icons";
import {
  FintechDatePicker,
  FintechSelect,
  IDRInput,
  buildAccountOptions,
} from "@/src/components/ui/FormControls";
import { useFeedback } from "@/src/components/ui/Feedback";
import { ProgressRow, ProgressSummary } from "@/src/components/ui/ProgressPanels";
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

const DEBT_TYPE_LABELS: Record<DebtRecord["debtType"], string> = {
  credit_card: "Credit Card",
  paylater: "PayLater",
  kta: "Personal Loan",
  kpr: "Mortgage",
  vehicle: "Vehicle Loan",
  personal: "Family / Friend Loan",
  other: "Other",
};

/** One sheet at a time: a debt's details lead on to paying or editing it. */
type Sheet =
  | { kind: "details" | "pay" | "edit"; debt: DebtRecord }
  | { kind: "add" }
  | { kind: "schedule" };

function planKey(userId: string): string {
  return `finrest_debt_plan_${userId}`;
}

/** The bank to pay to often is not filled in, while a name does say which one it is. */
function DebtLogo({ debt }: { debt: DebtRecord }) {
  return (
    <RowLogo
      banks={[debt.paymentBankName, debt.creditor, debt.name]}
      name={debt.name}
      type="debt_payment"
    />
  );
}

export default function DebtsPage() {
  const { privacyMode } = useAppPreferences();
  const { notify, confirm } = useFeedback();
  const router = useRouter();
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [plan, setPlan] = useState<DebtPlan>(EMPTY_DEBT_PLAN);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);

  const [name, setName] = useState("");
  const [creditor, setCreditor] = useState("");
  const [debtType, setDebtType] = useState<DebtRecord["debtType"]>("other");
  const [principalAmount, setPrincipalAmount] = useState("");
  const [remainingAmount, setRemainingAmount] = useState("");
  const [annualInterestRate, setAnnualInterestRate] = useState("");
  const [interestType, setInterestType] = useState<InterestType>("effective");
  const [minimumPayment, setMinimumPayment] = useState("");
  const [dueDay, setDueDay] = useState("");
  const [defaultSourceAccountId, setDefaultSourceAccountId] = useState("");
  const [paymentBankName, setPaymentBankName] = useState("");
  const [paymentAccountNumber, setPaymentAccountNumber] = useState("");
  const [customPriority, setCustomPriority] = useState("1");
  const [moreOpen, setMoreOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [paySourceId, setPaySourceId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payInterest, setPayInterest] = useState("");
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payNote, setPayNote] = useState("");
  const [paySaving, setPaySaving] = useState(false);
  // State only changes after a render, too late for the second tap of a double tap.
  const paying = useRef(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [debtRes, accRes] = await Promise.all([
        apiRequest<{ debts: DebtRecord[] }>("/api/debts"),
        apiRequest<{ accounts: AccountRecord[] }>("/api/accounts"),
      ]);
      setDebts(debtRes.debts);
      setAccounts(accRes.accounts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load debt records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // The plan is only a what-if, so it stays on this device, apart for each user of it.
  const userId = debts[0]?.userId;
  useEffect(() => {
    if (!userId) return;
    try {
      setPlan(parseDebtPlan(localStorage.getItem(planKey(userId))));
    } catch {}
  }, [userId]);

  function changePlan(next: Partial<DebtPlan>) {
    const changed = { ...plan, ...next };
    setPlan(changed);
    if (!userId) return;
    try {
      localStorage.setItem(planKey(userId), JSON.stringify(changed));
    } catch {}
  }

  // In the order the plan pays them off, so extra money goes to the first row.
  const activeDebts = useMemo(() => {
    const active = debts.filter((d) => d.status === "active" && d.remainingAmount > 0);
    const byId = new Map(active.map((d) => [d.id, d]));
    return sortDebtsByStrategy(active, plan.order).map((d) => byId.get(d.id)!);
  }, [debts, plan.order]);
  const paidOffDebts = useMemo(() => debts.filter((d) => d.status === "paid_off"), [debts]);

  const totalRemaining = activeDebts.reduce((s, d) => s + d.remainingAmount, 0);
  const totalMinimum = activeDebts.reduce((s, d) => s + d.minimumPayment, 0);
  const totalPrincipal = debts.reduce((s, d) => s + d.principalAmount, 0);
  const paidPercent =
    totalPrincipal > 0
      ? Math.min(
          100,
          Math.max(0, Math.round(((totalPrincipal - totalRemaining) / totalPrincipal) * 100))
        )
      : 0;

  const comparison = useMemo(
    () => compareDebtStrategies(activeDebts, Number(plan.extra) || 0, getCurrentMonthISO()),
    [activeDebts, plan.extra]
  );
  const activeSim = comparison[plan.order];
  const planLead = describePlanLead(comparison, plan.order, (n) => formatAmount(n, privacyMode));
  const cheaper = findCheaperOrder(comparison, plan.order);

  function openForm(debt: DebtRecord | null) {
    setName(debt?.name ?? "");
    setCreditor(debt?.creditor ?? "");
    setDebtType(debt?.debtType ?? "other");
    setPrincipalAmount(debt ? String(debt.principalAmount) : "");
    setRemainingAmount(debt ? String(debt.remainingAmount) : "");
    setAnnualInterestRate(debt ? String(debt.annualInterestRate) : "");
    setInterestType(debt?.interestType === "flat" ? "flat" : "effective");
    setMinimumPayment(debt ? String(debt.minimumPayment) : "");
    setDueDay(debt ? String(debt.dueDay) : "");
    setDefaultSourceAccountId(debt?.defaultSourceAccountId ?? "");
    setPaymentBankName(debt?.paymentBankName ?? "");
    setPaymentAccountNumber(debt?.paymentAccountNumber ?? "");
    setCustomPriority(String(debt?.customPriority ?? activeDebts.length + 1));
    setMoreOpen(false);
    setSheet(debt ? { kind: "edit", debt } : { kind: "add" });
  }

  function openPayment(debt: DebtRecord) {
    setPaySourceId(debt.defaultSourceAccountId ?? accounts[0]?.id ?? "");
    setPayAmount(String(Math.min(debt.minimumPayment, debt.remainingAmount)));
    setPayInterest("");
    setPayDate(getTodayISO());
    setPayNote(`Payment for ${debt.name}`);
    setSheet({ kind: "pay", debt });
  }

  // Recurring Bills sends people here to pay one of these debts.
  useEffect(() => {
    if (loading) return;
    const wanted = new URLSearchParams(window.location.search).get("pay");
    if (!wanted) return;
    router.replace("/debts", { scroll: false });
    const debt = activeDebts.find((d) => d.id === wanted);
    if (!debt) return;
    if (accounts.length > 0) openPayment(debt);
    else setSheet({ kind: "details", debt });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, router]);

  async function handleSaveDebt(e: FormEvent) {
    e.preventDefault();
    const editing = sheet?.kind === "edit" ? sheet.debt : null;
    setSaving(true);
    try {
      const principal = Math.round(Number(principalAmount) || 0);
      const rate = Number(annualInterestRate) || 0;
      await apiRequest(editing ? `/api/debts/${editing.id}` : "/api/debts", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          name,
          creditor,
          debtType,
          principalAmount: principal,
          remainingAmount: remainingAmount ? Math.round(Number(remainingAmount)) : principal,
          annualInterestRate: rate,
          interestType: rate === 0 ? "zero" : interestType,
          minimumPayment: Math.round(Number(minimumPayment) || 0),
          dueDay: Math.min(31, Math.max(1, Number(dueDay) || 1)),
          defaultSourceAccountId: defaultSourceAccountId || null,
          paymentBankName,
          paymentAccountNumber,
          customPriority: Math.max(1, Number(customPriority) || 1),
        }),
      });
      closeSheet();
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save debt.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    if (sheet?.kind !== "pay" || paying.current) return;
    paying.current = true;
    setPaySaving(true);
    try {
      await apiRequest(`/api/debts/${sheet.debt.id}/pay`, {
        method: "POST",
        body: JSON.stringify({
          sourceAccountId: paySourceId,
          amount: Math.round(Number(payAmount) || 0),
          interestAmount: Math.max(0, Math.round(Number(payInterest) || 0)),
          adminFee: 0,
          date: payDate,
          note: payNote,
        }),
      });
      closeSheet();
      notify("Payment recorded.");
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not record debt payment.", "error");
    } finally {
      paying.current = false;
      setPaySaving(false);
    }
  }

  async function handleDeleteDebt(debt: DebtRecord) {
    const agreed = await confirm({
      title: `Delete ${debt.name}?`,
      message: "Payments you already recorded stay in Cashflow.",
      confirmLabel: "Delete",
    });
    if (!agreed) return;
    try {
      await apiRequest(`/api/debts/${debt.id}`, { method: "DELETE" });
      closeSheet();
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not delete this debt.", "error");
    }
  }

  function sheetHeading(): { title: string; description?: string } {
    switch (sheet?.kind) {
      case "add":
        return { title: "Add Debt" };
      case "edit":
        return { title: "Edit Debt", description: sheet.debt.name };
      case "pay":
        return { title: "Record Payment", description: sheet.debt.name };
      case "schedule":
        return {
          title: "Monthly Schedule",
          description: `${formatIDR(activeSim.totalInterestPaid, privacyMode)} interest in total`,
        };
      case "details": {
        const { name: title, creditor: lender, debtType: type } = sheet.debt;
        return {
          title,
          description: type === "other" ? lender : `${lender} · ${DEBT_TYPE_LABELS[type]}`,
        };
      }
      default:
        return { title: "" };
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Debt Payoff" description="What you still owe, and when it can be gone.">
        <button type="button" onClick={() => openForm(null)} className="btn-primary px-4 text-sm">
          <PlusIcon size={16} />
          <span>Add Debt</span>
        </button>
      </PageHeader>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && debts.length === 0 && <LoadingPanel label="Loading your debts..." />}

      {!loading && !error && debts.length === 0 && (
        <EmptyState
          title="No debts yet"
          description="Add a credit card, PayLater balance, mortgage or loan to see when it can be paid off."
          actionLabel="Add first debt"
          onAction={() => openForm(null)}
        />
      )}

      {debts.length > 0 && (
        <ProgressSummary
          label="Remaining debt"
          value={totalRemaining}
          percent={paidPercent}
          note={`${paidPercent}% paid off`}
          sideNote={totalMinimum > 0 && `${formatAmount(totalMinimum, privacyMode)} a month`}
          privacyMode={privacyMode}
        />
      )}

      {/* The plan stands beside both lists on wide screens, and between them on small ones. */}
      <div className="grid grid-cols-1 items-start gap-5 empty:hidden lg:grid-cols-12 lg:grid-rows-[auto_1fr]">
        {activeDebts.length > 0 && (
          <section
            aria-label="Active debts"
            className="bento-card min-w-0 p-5 py-2.5 lg:col-span-7 lg:col-start-1"
          >
            <ul>
              {activeDebts.map((debt) => (
                <li key={debt.id} className="min-w-0">
                  <ProgressRow
                    icon={<DebtLogo debt={debt} />}
                    name={debt.name}
                    amount={formatAmount(debt.remainingAmount, privacyMode)}
                    unit="left"
                    percent={debt.progressPercent}
                    note={`${formatAmount(debt.minimumPayment, privacyMode)} due on the ${ordinalDay(debt.dueDay)}`}
                    spokenNote={`${debt.progressPercent}% paid off. Open to record a payment or edit.`}
                    onOpen={() => setSheet({ kind: "details", debt })}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}

        {activeDebts.length > 0 && (
          <section className="bento-card min-w-0 p-5 pb-2 lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1">
            <h2 className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
              Debt-free by
            </h2>
            <p className="mt-1 text-[length:var(--type-title)] font-bold leading-[1.2] tracking-[-0.025em]">
              {activeSim.debtFreeMonth
                ? formatMonthLabelID(activeSim.debtFreeMonth)
                : "No end date yet"}
            </p>
            {planLead && (
              <p
                className="mt-1 text-sm font-normal leading-[1.5] tabular-nums-idr"
                style={{ color: "var(--text-secondary)" }}
              >
                {planLead}
              </p>
            )}
            {!activeSim.debtFreeMonth && activeSim.warningMessage && (
              <p
                role="alert"
                className="mt-3 rounded-[12px] p-3.5 text-sm font-bold leading-[1.5]"
                style={{
                  backgroundColor: "var(--status-warning-bg)",
                  color: "var(--status-warning)",
                }}
              >
                {activeSim.warningMessage}
              </p>
            )}

            <div className="mt-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                <label htmlFor="debt-extra" className="min-w-24 text-sm font-bold leading-[1.5]">
                  Extra a month
                </label>
                <IDRInput
                  id="debt-extra"
                  value={plan.extra}
                  onChange={(extra) => changePlan({ extra })}
                  className="min-w-0 max-w-[240px] flex-[1_1_165px] [&>.control-shell]:py-0"
                />
              </div>
              {activeDebts.length > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                  <label htmlFor="debt-order" className="min-w-24 text-sm font-bold leading-[1.5]">
                    Pay off first
                  </label>
                  <FintechSelect
                    id="debt-order"
                    ariaLabel="Pay off first"
                    value={plan.order}
                    onChange={(order) => changePlan({ order: order as DebtOrder })}
                    searchable={false}
                    options={DEBT_ORDER_OPTIONS}
                    minPanelWidth={216}
                    className="min-w-0 max-w-[240px] flex-[1_1_165px]"
                  />
                </div>
              )}
              {cheaper && (
                <p
                  className="text-sm font-normal leading-[1.5] tabular-nums-idr"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {cheaper.label} first costs {formatAmount(cheaper.saved, privacyMode)} less interest.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSheet({ kind: "schedule" })}
              aria-haspopup="dialog"
              className="-mx-2.5 mt-3 flex min-h-[44px] w-[calc(100%+1.25rem)] items-center justify-between gap-3 rounded-[12px] px-2.5 text-sm font-bold leading-[1.5] transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)]"
              style={{ color: "var(--brand-accent)" }}
            >
              Monthly schedule
              <ChevronRightIcon size={16} />
            </button>
          </section>
        )}

        {paidOffDebts.length > 0 && (
          <section className="bento-card min-w-0 p-5 pb-2.5 lg:col-span-7 lg:col-start-1">
            <h2 className="text-xl font-bold leading-[1.2] tracking-tight">Paid Off</h2>
            <ul className="mt-2">
              {paidOffDebts.map((debt) => (
                <li key={debt.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setSheet({ kind: "details", debt })}
                    aria-haspopup="dialog"
                    className="@container -mx-2.5 flex min-h-[56px] w-[calc(100%+1.25rem)] items-center gap-3 rounded-[12px] px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)]"
                  >
                    <DebtLogo debt={debt} />
                    <span className="max-w-[55cqw] truncate text-base font-bold leading-[1.5]">
                      {debt.name}
                    </span>
                    <span
                      className="ml-auto shrink-0 text-sm font-normal leading-[1.5] tabular-nums-idr"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {formatAmount(debt.principalAmount, privacyMode)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <Modal open={sheet !== null} {...sheetHeading()} onClose={closeSheet}>
        {sheet?.kind === "details" && (
          <div className="space-y-4">
            <dl className="soft-divide -mt-2.5">
              <DetailRow label="Remaining">
                {formatIDR(sheet.debt.remainingAmount, privacyMode)}
              </DetailRow>
              <DetailRow label="Original amount">
                {formatIDR(sheet.debt.principalAmount, privacyMode)}
              </DetailRow>
              <DetailRow label="Interest">
                {sheet.debt.annualInterestRate > 0
                  ? `${sheet.debt.annualInterestRate}% a year${sheet.debt.interestType === "flat" ? ", flat" : ""}`
                  : "None"}
              </DetailRow>
              {sheet.debt.status === "active" && (
                <DetailRow label={`Due on the ${ordinalDay(sheet.debt.dueDay)}`}>
                  {formatIDR(sheet.debt.minimumPayment, privacyMode)}
                </DetailRow>
              )}
              {sheet.debt.paymentAccountNumber && (
                <DetailRow label={sheet.debt.paymentBankName || "Pay to"}>
                  <CopyAccountNumber
                    accountNumber={sheet.debt.paymentAccountNumber}
                    bankName={sheet.debt.paymentBankName || sheet.debt.creditor}
                    compact
                  />
                </DetailRow>
              )}
            </dl>
            <div className="space-y-2.5">
              {sheet.debt.status === "active" && (
                <button
                  type="button"
                  onClick={() => openPayment(sheet.debt)}
                  disabled={accounts.length === 0}
                  className="btn-primary w-full"
                >
                  Record Payment
                </button>
              )}
              {sheet.debt.status === "active" && accounts.length === 0 && (
                <p
                  className="text-sm font-normal leading-[1.5]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  To record a payment, first add the account you pay from in Cards &amp; Accounts.
                </p>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button type="button" onClick={() => openForm(sheet.debt)} className="btn-secondary">
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteDebt(sheet.debt)}
                  className="btn-danger"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {(sheet?.kind === "add" || sheet?.kind === "edit") && (
          <form onSubmit={handleSaveDebt} className="space-y-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="d-name" className="field-label">
                  Debt name
                </label>
                <input
                  id="d-name"
                  required
                  placeholder="e.g. BCA Credit Card"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="control-input"
                />
              </div>
              <div>
                <label htmlFor="d-creditor" className="field-label">
                  Lender
                </label>
                <input
                  id="d-creditor"
                  required
                  placeholder="e.g. BCA, Kredivo, family"
                  value={creditor}
                  onChange={(e) => setCreditor(e.target.value)}
                  className="control-input"
                />
              </div>
              <div>
                <label htmlFor="d-principal" className="field-label">
                  Original amount (IDR)
                </label>
                <IDRInput
                  id="d-principal"
                  required
                  value={principalAmount}
                  onChange={setPrincipalAmount}
                />
              </div>
              <div>
                <label htmlFor="d-remaining" className="field-label">
                  Still owed (IDR)
                </label>
                <IDRInput
                  id="d-remaining"
                  placeholder="Same as original"
                  value={remainingAmount}
                  onChange={setRemainingAmount}
                />
              </div>
              <div>
                <label htmlFor="d-min" className="field-label">
                  Payment each month (IDR)
                </label>
                <IDRInput
                  id="d-min"
                  required
                  value={minimumPayment}
                  onChange={setMinimumPayment}
                />
              </div>
              <div className="grid grid-cols-[4fr_5fr] gap-3.5">
                <div>
                  <label htmlFor="d-due" className="field-label">
                    Due on day
                  </label>
                  <input
                    id="d-due"
                    type="number"
                    min={1}
                    max={31}
                    required
                    placeholder="1–31"
                    value={dueDay}
                    onChange={(e) => setDueDay(e.target.value)}
                    className="control-input tabular-nums-idr"
                  />
                </div>
                <div>
                  <label htmlFor="d-rate" className="field-label whitespace-nowrap">
                    Interest (% a year)
                  </label>
                  <input
                    id="d-rate"
                    type="number"
                    step="0.01"
                    min={0}
                    max={200}
                    required
                    placeholder="0"
                    value={annualInterestRate}
                    onChange={(e) => setAnnualInterestRate(e.target.value)}
                    className="control-input tabular-nums-idr"
                  />
                </div>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                aria-expanded={moreOpen}
                aria-controls="debt-more"
                className="flex min-h-[44px] w-full items-center justify-between gap-3 text-sm font-bold leading-[1.5]"
                style={{ color: "var(--brand-accent)" }}
              >
                More details
                <ChevronDownIcon
                  size={16}
                  className={`transition-transform duration-150 ${moreOpen ? "rotate-180" : ""}`}
                />
              </button>
              <div id="debt-more" hidden={!moreOpen}>
                <div className="grid grid-cols-1 gap-3.5 pt-2 sm:grid-cols-2">
                  <div>
                    <label htmlFor="d-type" className="field-label">
                      Debt type
                    </label>
                    <FintechSelect
                      id="d-type"
                      ariaLabel="Debt type"
                      value={debtType}
                      onChange={(v) => setDebtType(v as DebtRecord["debtType"])}
                      searchable={false}
                      options={Object.entries(DEBT_TYPE_LABELS).map(([value, label]) => ({
                        value,
                        label,
                      }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="d-int-type" className="field-label">
                      Interest is counted on
                    </label>
                    <FintechSelect
                      id="d-int-type"
                      ariaLabel="Interest is counted on"
                      value={interestType}
                      onChange={(v) => setInterestType(v as InterestType)}
                      searchable={false}
                      options={[
                        { value: "effective", label: "What is left", description: "Effective rate" },
                        { value: "flat", label: "Original amount", description: "Flat rate" },
                      ]}
                    />
                  </div>
                  <div>
                    <label htmlFor="d-va-bank" className="field-label">
                      Pay to bank
                    </label>
                    <input
                      id="d-va-bank"
                      placeholder="e.g. BCA VA"
                      value={paymentBankName}
                      onChange={(e) => setPaymentBankName(e.target.value)}
                      className="control-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="d-va-num" className="field-label">
                      VA or account number
                    </label>
                    <input
                      id="d-va-num"
                      placeholder="To copy when you pay"
                      value={paymentAccountNumber}
                      onChange={(e) => setPaymentAccountNumber(e.target.value)}
                      className="control-input font-mono-account"
                    />
                  </div>
                  <div>
                    <label htmlFor="d-source" className="field-label">
                      Usually paid from
                    </label>
                    <FintechSelect
                      id="d-source"
                      ariaLabel="Usually paid from"
                      value={defaultSourceAccountId}
                      onChange={setDefaultSourceAccountId}
                      options={buildAccountOptions(accounts, {
                        privacyMode,
                        includeAllLabel: "Choose later",
                      })}
                      searchPlaceholder="Search accounts..."
                    />
                  </div>
                  <div>
                    <label htmlFor="d-prio" className="field-label">
                      Place in my own order
                    </label>
                    <input
                      id="d-prio"
                      type="number"
                      min={1}
                      max={999}
                      value={customPriority}
                      onChange={(e) => setCustomPriority(e.target.value)}
                      className="control-input tabular-nums-idr"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div
              className="flex justify-end gap-2 pt-3"
              style={{ borderTop: "1px solid var(--border-subtle)" }}
            >
              <button type="button" onClick={closeSheet} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary px-5">
                {saving ? "Saving..." : "Save Debt"}
              </button>
            </div>
          </form>
        )}

        {sheet?.kind === "pay" && (
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div>
              <label htmlFor="pay-src" className="field-label">
                Pay from account
              </label>
              <FintechSelect
                id="pay-src"
                ariaLabel="Pay from account"
                value={paySourceId}
                onChange={setPaySourceId}
                options={buildAccountOptions(accounts, { privacyMode })}
                searchPlaceholder="Search source account..."
              />
            </div>
            <div>
              <label htmlFor="pay-amt" className="field-label">
                Payment amount (IDR)
              </label>
              <IDRInput
                id="pay-amt"
                variant="hero"
                tone="expense"
                required
                value={payAmount}
                onChange={setPayAmount}
              />
            </div>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="pay-int" className="field-label">
                  Interest portion (optional)
                </label>
                <IDRInput id="pay-int" value={payInterest} onChange={setPayInterest} />
              </div>
              <div>
                <label htmlFor="pay-date" className="field-label">
                  Payment date
                </label>
                <FintechDatePicker
                  id="pay-date"
                  ariaLabel="Payment date"
                  value={payDate}
                  onChange={setPayDate}
                />
              </div>
            </div>
            <div>
              <label htmlFor="pay-note" className="field-label">
                Note
              </label>
              <input
                id="pay-note"
                value={payNote}
                placeholder="e.g. Monthly installment"
                onChange={(e) => setPayNote(e.target.value)}
                className="control-input"
              />
            </div>
            <div
              className="flex justify-end gap-2 pt-3"
              style={{ borderTop: "1px solid var(--border-subtle)" }}
            >
              <button type="button" onClick={closeSheet} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={paySaving} className="btn-expense px-5">
                {paySaving ? "Recording..." : "Confirm Payment"}
              </button>
            </div>
          </form>
        )}

        {sheet?.kind === "schedule" && (
          <table className="w-full text-left text-sm leading-[1.5] tabular-nums-idr">
            <thead style={{ color: "var(--text-secondary)" }}>
              <tr>
                <th className="pb-2 font-bold">Month</th>
                <th className="pb-2 text-right font-bold">Payment</th>
                <th className="pb-2 text-right font-bold">Left</th>
              </tr>
            </thead>
            <tbody className="soft-divide">
              {activeSim.schedule.map((row) => {
                const finished = row.debts.filter((d) => d.paidOffThisMonth);
                return (
                  <tr key={row.monthIndex} className="align-top">
                    <td className="py-2.5 pr-3 font-bold">
                      {formatMonthLabelID(row.monthLabel)}
                      {finished.length > 0 && (
                        <span className="block font-normal" style={{ color: "var(--money-income)" }}>
                          {finished.map((d) => d.debtName).join(", ")} paid off
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right font-normal">
                      {formatAmount(row.totalPayment, privacyMode)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-bold">
                      {formatAmount(row.totalRemaining, privacyMode)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Modal>
    </div>
  );
}
