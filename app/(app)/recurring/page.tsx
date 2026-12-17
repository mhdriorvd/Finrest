"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { formatDateID, formatIDR, getTodayISO } from "@/src/lib/format/currency";
import { formatShortCategory } from "@/src/lib/format/category";
import type { AccountRecord } from "@/src/modules/accounts/repository";
import type { DueReminderItem, RecurringRuleRecord } from "@/src/modules/recurring/service";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { GsapRevealSection } from "@/src/components/motion/GsapPrimitives";
import { PlusIcon, TrashIcon } from "@/src/components/ui/Icons";
import { AccountInlineBadge } from "@/src/components/ui/BankLogos";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import {
  FintechDatePicker,
  FintechSelect,
  FintechSwitch,
  IDRInput,
  SegmentedControl,
  buildAccountOptions,
  buildCategoryOptions,
} from "@/src/components/ui/FormControls";
import { useFeedback } from "@/src/components/ui/Feedback";
import {
  CopyAccountNumber,
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Modal,
  StatusChip,
} from "@/src/components/ui/Primitives";

const FREQ_LABELS = {
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
};

export default function RecurringPage() {
  const { privacyMode } = useAppPreferences();
  const [rules, setRules] = useState<RecurringRuleRecord[]>([]);
  const [reminders, setReminders] = useState<DueReminderItem[]>([]);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { notify, confirm } = useFeedback();

  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<"income" | "expense">("expense");
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [frequency, setFrequency] = useState<"weekly" | "monthly" | "yearly">("monthly");
  const [nextRunDate, setNextRunDate] = useState(getTodayISO());
  const [autoPost, setAutoPost] = useState(false);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [recRes, accRes, catRes] = await Promise.all([
        apiRequest<{ rules: RecurringRuleRecord[]; reminders: DueReminderItem[] }>("/api/recurring"),
        apiRequest<{ accounts: AccountRecord[] }>("/api/accounts"),
        apiRequest<{ categories: CategoryRecord[] }>("/api/categories"),
      ]);
      setRules(recRes.rules);
      setReminders(recRes.reminders);
      setAccounts(accRes.accounts);
      setCategories(catRes.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load recurring schedules.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openCreate() {
    setTitle("");
    setType("expense");
    setAmount("");
    setAccountId(accounts[0]?.id ?? "");
    const firstCat = categories.find((c) => c.type === "expense");
    setCategoryId(firstCat?.id ?? "");
    setFrequency("monthly");
    setNextRunDate(getTodayISO());
    setAutoPost(false);
    setNote("");
    setFormOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest("/api/recurring", {
        method: "POST",
        body: JSON.stringify({
          title,
          type,
          amount: Math.round(Number(amount) || 0),
          accountId,
          categoryId: categoryId || null,
          frequency,
          nextRunDate,
          autoPost,
          note,
        }),
      });
      setFormOpen(false);
      await loadData();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not create recurring schedule.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleExecuteRule(ruleId: string, ruleTitle: string) {
    try {
      const res = await apiRequest<{ nextRunDate: string }>(`/api/recurring/${ruleId}/execute`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      notify(
        `Recorded "${ruleTitle}" in Cashflow. Next due date: ${formatDateID(res.nextRunDate)}.`
      );
      await loadData();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not record this scheduled entry.",
        "error"
      );
    }
  }

  async function handleDeleteRule(rule: RecurringRuleRecord) {
    const agreed = await confirm({
      title: `Delete ${rule.title}?`,
      message: "Entries you already recorded stay in Cashflow.",
      confirmLabel: "Delete",
    });
    if (!agreed) return;
    try {
      await apiRequest(`/api/recurring/${rule.id}`, { method: "DELETE" });
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not delete this schedule.", "error");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[length:var(--type-title)] font-bold leading-[1.2] tracking-[-0.025em]">Recurring Bills</h1>
          <p className="hidden sm:block text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Track upcoming bills and fixed monthly schedules due in the next 7 days.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          disabled={accounts.length === 0}
          className="btn-primary min-h-[44px] sm:min-h-[40px] px-4 text-sm"
        >
          <PlusIcon size={16} />
          <span>Add Schedule</span>
        </button>
      </div>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Checking upcoming bills..." />}

      {!loading && (
        <>
          <section className="space-y-3">
            <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]">Due in the Next 7 Days</h2>
            {reminders.length === 0 ? (
              <div className="bento-card p-5 text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                All clear. No bills or debt payments are due within the next 7 days.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {reminders.map((rem) => {
                  const urgencyColor =
                    rem.urgency === "overdue" || rem.urgency === "today"
                      ? "var(--status-danger)"
                      : rem.urgency === "h1" || rem.urgency === "h3"
                        ? "var(--status-warning)"
                        : "var(--text-secondary)";
                  return (
                    <article key={rem.id} className="bento-card bento-card-interactive p-5 space-y-3.5">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <CategoryAvatar
                            name={rem.title}
                            type={rem.source === "debt" ? "debt_payment" : "expense"}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <h3 className="font-bold text-base leading-[1.2] line-clamp-2">{rem.title}</h3>
                            <div
                              className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm font-normal leading-[1.5]"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {rem.paymentBankName && (
                                <AccountInlineBadge
                                  bankName={rem.paymentBankName}
                                  label={rem.paymentBankName}
                                />
                              )}
                              <span>
                                {rem.paymentBankName ? "· " : ""}
                                Due {formatDateID(rem.dueDate)}
                              </span>
                              <span className="whitespace-nowrap font-bold" style={{ color: urgencyColor }}>
                                · {rem.urgencyLabel}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <p
                          className="text-xl font-bold leading-[1.2] tabular-nums-idr"
                          style={{ color: "var(--money-expense)" }}
                        >
                          {formatIDR(rem.amount, privacyMode)}
                        </p>
                        {rem.source === "recurring" ? (
                          <button
                            type="button"
                            onClick={() => handleExecuteRule(rem.sourceId, rem.title)}
                            className="btn-primary min-h-[44px] sm:min-h-[38px] px-4 text-sm"
                          >
                            Record Now
                          </button>
                        ) : (
                          <Link href="/debts" className="btn-primary min-h-[44px] sm:min-h-[38px] px-4 text-sm">
                            Pay on Debts
                          </Link>
                        )}
                      </div>

                      {rem.paymentAccountNumber && (
                        <div>
                          <CopyAccountNumber
                            accountNumber={rem.paymentAccountNumber}
                            bankName={rem.paymentBankName}
                          />
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <GsapRevealSection className="space-y-3">
            <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]">Saved Recurring Schedules</h2>
            {rules.length === 0 ? (
              <EmptyState
                title="No recurring schedules yet"
                description="Save monthly salary, rent, internet, utilities, or subscriptions so you can log them in one click."
                actionLabel={accounts.length > 0 ? "Create first schedule" : undefined}
                onAction={accounts.length > 0 ? openCreate : undefined}
              />
            ) : (
              <div className="neo-list-group">
                <ul className="soft-divide">
                  {rules.map((r) => (
                    <li
                      key={r.id}
                      className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CategoryAvatar
                          name={r.categoryName || r.title}
                          type={r.type}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-base leading-[1.2]">{r.title}</span>
                            <StatusChip tone={r.type === "income" ? "success" : "neutral"}>
                              {FREQ_LABELS[r.frequency]}
                            </StatusChip>
                          </div>
                          <div
                            className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm font-normal leading-[1.5]"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            <AccountInlineBadge
                              bankName={r.accountBankName}
                              label={r.accountName}
                            />
                            <span>· Next {formatDateID(r.nextRunDate)}</span>
                            {r.categoryName && <span>· {formatShortCategory(r.categoryName)}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-2">
                        <span
                          className="font-bold tabular-nums-idr text-base leading-[1.2] mr-1"
                          style={{
                            color:
                              r.type === "income"
                                ? "var(--money-income)"
                                : "var(--money-expense)",
                          }}
                        >
                          {formatIDR(r.amount, privacyMode)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleExecuteRule(r.id, r.title)}
                          className="btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 text-sm"
                        >
                          Record
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(r)}
                          aria-label={`Delete recurring schedule ${r.title}`}
                          title="Delete schedule"
                          className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-[10px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--status-danger-bg)] hover:text-[var(--money-expense)]"
                        >
                          <TrashIcon size={15} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </GsapRevealSection>
        </>
      )}

      <Modal
        open={formOpen}
        title="Add Recurring Schedule"
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <SegmentedControl
            layoutId="rec-type-tab"
            value={type}
            onChange={(next) => {
              setType(next);
              setCategoryId(categories.find((c) => c.type === next)?.id ?? "");
            }}
            options={[
              { value: "expense", label: "Recurring Expense", tone: "expense" },
              { value: "income", label: "Recurring Income", tone: "income" },
            ]}
          />

          <div>
            <label htmlFor="rec-title" className="field-label">
              Schedule title
            </label>
            <input
              id="rec-title"
              required
              placeholder="e.g. Monthly Salary or Home Internet"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="control-input"
            />
          </div>

          <div>
            <label htmlFor="rec-amt" className="field-label">
              Amount (IDR)
            </label>
            <IDRInput
              id="rec-amt"
              variant="hero"
              tone={type}
              required
              value={amount}
              onChange={setAmount}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="rec-freq" className="field-label">
                Frequency
              </label>
              <FintechSelect
                id="rec-freq"
                ariaLabel="Schedule frequency"
                value={frequency}
                onChange={(v) => setFrequency(v as "weekly" | "monthly" | "yearly")}
                searchable={false}
                options={[
                  { value: "monthly", label: "Monthly" },
                  { value: "weekly", label: "Weekly" },
                  { value: "yearly", label: "Yearly" },
                ]}
              />
            </div>
            <div>
              <label htmlFor="rec-date" className="field-label">
                Next due date
              </label>
              <FintechDatePicker
                id="rec-date"
                ariaLabel="Next due date"
                value={nextRunDate}
                onChange={setNextRunDate}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="rec-acc" className="field-label">
                Linked account
              </label>
              <FintechSelect
                id="rec-acc"
                ariaLabel="Linked account"
                value={accountId}
                onChange={setAccountId}
                options={buildAccountOptions(accounts, { privacyMode })}
                searchPlaceholder="Search accounts..."
              />
            </div>
            <div>
              <label htmlFor="rec-cat" className="field-label">
                Category
              </label>
              <FintechSelect
                id="rec-cat"
                ariaLabel="Category"
                value={categoryId}
                onChange={setCategoryId}
                options={buildCategoryOptions(
                  categories.filter((c) => c.type === type),
                  { includeEmptyLabel: "Uncategorized" }
                )}
                searchPlaceholder="Search categories..."
              />
            </div>
          </div>

          <div
            className="flex items-center justify-between gap-3 rounded-[13px] px-3.5 py-2.5"
            style={{
              backgroundColor: "var(--bg-input)",
              border: "1px solid var(--border-input)",
              boxShadow: "var(--shadow-input)",
            }}
          >
            <label htmlFor="rec-fixed-switch" className="cursor-pointer">
              <p className="text-sm font-bold leading-[1.5]">Fixed amount</p>
              <p className="text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                Ready for one-click recording without editing the amount
              </p>
            </label>
            <FintechSwitch
              id="rec-fixed-switch"
              checked={autoPost}
              onChange={setAutoPost}
              ariaLabel="Mark as fixed amount"
            />
          </div>

          <div
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary px-5">
              {saving ? "Saving..." : "Save Schedule"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
