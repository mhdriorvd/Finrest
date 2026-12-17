"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  formatAmount,
  formatIDR,
  formatMonthLabelID,
  getCurrentMonthISO,
} from "@/src/lib/format/currency";
import { formatShortCategory } from "@/src/lib/format/category";
import type { BudgetItem } from "@/src/modules/budgets/repository";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { AnimatedIDR, GsapProgressBar } from "@/src/components/motion/GsapPrimitives";
import { PlusIcon } from "@/src/components/ui/Icons";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import {
  FintechMonthPicker,
  FintechSelect,
  IDRInput,
  buildCategoryOptions,
} from "@/src/components/ui/FormControls";
import { useFeedback } from "@/src/components/ui/Feedback";
import {
  EmptyState,
  ErrorPanel,
  LoadingPanel,
  Modal,
  PageHeader,
} from "@/src/components/ui/Primitives";

interface BudgetResponse {
  month: string;
  totalLimit: number;
  totalSpent: number;
  warningCount: number;
  overbudgetCount: number;
  items: BudgetItem[];
}

/** Blue while there is room, amber from 80%, red once the limit is passed. */
const BAR_COLORS: Record<BudgetItem["status"], string> = {
  safe: "var(--brand-accent)",
  warning: "var(--status-warning)",
  overbudget: "var(--status-danger)",
};

const AMOUNT_COLORS: Record<BudgetItem["status"], string> = {
  ...BAR_COLORS,
  safe: "var(--text-primary)",
};

function getRemainingDaysInMonth(ym: string): number | null {
  const currentYm = getCurrentMonthISO();
  if (ym !== currentYm) return null;
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return Math.max(1, daysInMonth - now.getDate() + 1);
}

export default function BudgetsPage() {
  const { privacyMode } = useAppPreferences();
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [data, setData] = useState<BudgetResponse | null>(null);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { notify, confirm } = useFeedback();

  const [modalOpen, setModalOpen] = useState(false);
  /** The budget whose row was opened, or null while a new limit is set. */
  const [editing, setEditing] = useState<BudgetItem | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [limitAmount, setLimitAmount] = useState("");
  const [saving, setSaving] = useState(false);

  const latestLoad = useRef(0);

  const loadData = useCallback(async () => {
    // Stepping through the months quickly must not end on the answer for an earlier one.
    const load = (latestLoad.current += 1);
    setLoading(true);
    setError(null);
    try {
      const [budgetRes, catRes] = await Promise.all([
        apiRequest<BudgetResponse>(`/api/budgets?month=${month}`),
        apiRequest<{ categories: CategoryRecord[] }>("/api/categories"),
      ]);
      if (load !== latestLoad.current) return;
      setData(budgetRes);
      setCategories(catRes.categories.filter((c) => c.type === "expense"));
    } catch (err) {
      if (load !== latestLoad.current) return;
      setData(null);
      setError(err instanceof Error ? err.message : "Could not load budgets.");
    } finally {
      if (load === latestLoad.current) setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openLimit(existing: BudgetItem | null = null) {
    const limited = new Set(data?.items.map((i) => i.categoryId));
    const firstFree = categories.find((c) => !limited.has(c.id)) ?? categories[0];
    setEditing(existing);
    setCategoryId(existing?.categoryId ?? firstFree?.id ?? "");
    setLimitAmount(existing ? String(existing.limitAmount) : "");
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest("/api/budgets", {
        method: "POST",
        body: JSON.stringify({
          categoryId,
          month,
          limitAmount: Math.round(Number(limitAmount) || 0),
        }),
      });
      setModalOpen(false);
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save budget limit.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyPrev() {
    try {
      const res = await apiRequest<{ copiedCount: number }>("/api/budgets", {
        method: "PUT",
        body: JSON.stringify({ targetMonth: month }),
      });
      notify(
        res.copiedCount > 0
          ? `Copied ${res.copiedCount} ${res.copiedCount === 1 ? "budget" : "budgets"} from last month.`
          : "No new budgets to copy from last month.",
        res.copiedCount > 0 ? "success" : "info"
      );
      setModalOpen(false);
      await loadData();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not copy budgets from last month.",
        "error"
      );
    }
  }

  async function handleDelete(item: BudgetItem) {
    const agreed = await confirm({
      title: `Remove the ${formatShortCategory(item.categoryName)} limit?`,
      message: "Your transactions stay as they are.",
      confirmLabel: "Remove",
    });
    if (!agreed) return;
    try {
      await apiRequest(`/api/budgets/${item.id}`, { method: "DELETE" });
      setModalOpen(false);
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not remove this limit.", "error");
    }
  }

  const items = data?.items ?? [];
  const totalLeft = data ? data.totalLimit - data.totalSpent : 0;
  const totalPercent =
    data && data.totalLimit > 0 ? Math.round((data.totalSpent / data.totalLimit) * 100) : 0;
  const totalStatus: BudgetItem["status"] =
    totalLeft < 0 ? "overbudget" : totalPercent >= 80 ? "warning" : "safe";
  const shownMonth = data?.month ?? month;
  const remainingDays = getRemainingDaysInMonth(shownMonth);
  const perDay = remainingDays && totalLeft > 0 ? Math.floor(totalLeft / remainingDays) : null;
  const totalLabel =
    totalLeft < 0
      ? "Over budget"
      : shownMonth < getCurrentMonthISO()
        ? "Left unspent"
        : "Left to spend";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Monthly Budgets"
        description="Amber from 80% of a limit, red once it is passed."
      >
        <FintechMonthPicker
          id="budget-month"
          ariaLabel="Select budget month"
          value={month}
          onChange={setMonth}
          className="max-sm:max-w-[270px] max-sm:flex-[100_1_180px] sm:w-[168px]"
        />
        <button type="button" onClick={() => openLimit()} className="btn-primary px-4 text-sm">
          <PlusIcon size={16} />
          <span>Set Limit</span>
        </button>
      </PageHeader>

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && !data && <LoadingPanel label="Checking your monthly budgets..." />}

      {data && items.length === 0 && !loading && (
        <EmptyState
          title={`No budgets set for ${formatMonthLabelID(shownMonth)}`}
          description="Set a limit for categories like groceries, transport and dining, or start from the limits of last month."
          actionLabel="Set first budget"
          onAction={() => openLimit()}
          secondaryLabel="Copy Last Month"
          onSecondary={handleCopyPrev}
        />
      )}

      {data && items.length > 0 && (
        // Another month replaces the figures in place, so the page does not jump while it loads.
        <div
          className={`space-y-5 transition-opacity duration-150 ${loading ? "opacity-50" : ""}`}
          aria-busy={loading}
          inert={loading}
        >
          <section className="@container bento-card p-5 lg:flex lg:items-center lg:gap-10">
            <div className="space-y-1 lg:shrink-0">
              <h2 className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                {totalLabel}
              </h2>
              <p
                className="text-[length:min(var(--type-display),11cqw)] font-bold tracking-[-0.03em] leading-[1.2] tabular-nums-idr"
                style={{ color: totalLeft < 0 ? "var(--status-danger)" : "var(--text-primary)" }}
              >
                <AnimatedIDR value={Math.abs(totalLeft)} privacyMode={privacyMode} />
              </p>
            </div>
            <div className="mt-4 space-y-2 lg:mt-0 lg:min-w-0 lg:flex-1">
              <GsapProgressBar
                percent={totalPercent}
                barColor={BAR_COLORS[totalStatus]}
                heightClass="h-2"
              />
              <p
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 whitespace-nowrap text-sm font-normal leading-[1.5] tabular-nums-idr"
                style={{ color: "var(--text-secondary)" }}
              >
                <span>
                  {formatAmount(data.totalSpent, privacyMode)} of{" "}
                  {formatAmount(data.totalLimit, privacyMode)}
                </span>
                {perDay !== null && <span>{formatAmount(perDay, privacyMode)} a day</span>}
              </p>
            </div>
          </section>

          <section aria-label="Category budgets" className="bento-card p-5 py-2.5">
            <ul className={`grid grid-cols-1 gap-x-10 ${items.length > 1 ? "md:grid-cols-2" : ""}`}>
              {items.map((item) => (
                <li key={item.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => openLimit(item)}
                    aria-haspopup="dialog"
                    className="@container -mx-2.5 flex min-h-[64px] w-[calc(100%+1.25rem)] items-center gap-3 rounded-[12px] px-2.5 py-2.5 text-left transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)]"
                  >
                    <CategoryAvatar name={item.categoryName} icon={item.categoryIcon} size="sm" />
                    <span className="min-w-0 flex-1 space-y-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="max-w-[55cqw] truncate text-base font-bold leading-[1.5]">
                          {formatShortCategory(item.categoryName)}
                        </span>
                        <span
                          className="shrink-0 text-sm font-normal leading-[1.5] tabular-nums-idr"
                          style={{ color: AMOUNT_COLORS[item.status] }}
                        >
                          <span className="text-base font-bold">
                            {formatAmount(Math.abs(item.remainingAmount), privacyMode)}
                          </span>{" "}
                          {item.remainingAmount < 0 ? "over" : "left"}
                        </span>
                      </span>
                      <GsapProgressBar
                        percent={item.usagePercent}
                        barColor={BAR_COLORS[item.status]}
                        heightClass="h-1.5"
                      />
                      <span
                        className="block text-sm font-normal leading-[1.5] tabular-nums-idr"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {formatAmount(item.spentAmount, privacyMode)} of{" "}
                        {formatAmount(item.limitAmount, privacyMode)}
                      </span>
                      <span className="sr-only">{item.usagePercent}% used. Open to change the limit.</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? formatShortCategory(editing.categoryName) : "Set Limit"}
        description={formatMonthLabelID(month)}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {editing ? (
            <p
              className="flex items-baseline justify-between gap-3 text-sm font-normal leading-[1.5] tabular-nums-idr"
              style={{ color: "var(--text-secondary)" }}
            >
              Spent
              <span className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
                {formatIDR(editing.spentAmount, privacyMode)}
              </span>
            </p>
          ) : (
            <div>
              <label htmlFor="b-cat" className="field-label">
                Expense category
              </label>
              <FintechSelect
                id="b-cat"
                ariaLabel="Expense category"
                value={categoryId}
                onChange={setCategoryId}
                options={buildCategoryOptions(categories)}
                searchPlaceholder="Search categories..."
              />
            </div>
          )}
          <div>
            <label htmlFor="b-limit" className="field-label">
              Monthly limit (IDR)
            </label>
            <IDRInput
              id="b-limit"
              variant="hero"
              required
              value={limitAmount}
              onChange={setLimitAmount}
            />
          </div>
          <div
            className="flex flex-wrap justify-between gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            {editing ? (
              <button type="button" onClick={() => handleDelete(editing)} className="btn-danger">
                Remove limit
              </button>
            ) : items.length > 0 ? (
              <button type="button" onClick={handleCopyPrev} className="btn-secondary">
                Copy Last Month
              </button>
            ) : null}
            <button type="submit" disabled={saving} className="btn-primary ml-auto px-5">
              {saving ? "Saving..." : "Save limit"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
