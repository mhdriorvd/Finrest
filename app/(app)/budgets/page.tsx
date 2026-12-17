"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  formatIDR,
  formatMonthLabelID,
  getCurrentMonthISO,
} from "@/src/lib/format/currency";
import { formatShortCategory } from "@/src/lib/format/category";
import type { BudgetItem } from "@/src/modules/budgets/repository";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import {
  AnimatedIDR,
  GsapBlurStagger,
  GsapProgressBar,
} from "@/src/components/motion/GsapPrimitives";
import { EditIcon, PlusIcon, TrashIcon } from "@/src/components/ui/Icons";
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
  StatusChip,
} from "@/src/components/ui/Primitives";

interface BudgetResponse {
  month: string;
  totalLimit: number;
  totalSpent: number;
  warningCount: number;
  overbudgetCount: number;
  items: BudgetItem[];
}

const SEGMENT_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-expense)",
];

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
  const [categoryId, setCategoryId] = useState("");
  const [limitAmount, setLimitAmount] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [budgetRes, catRes] = await Promise.all([
        apiRequest<BudgetResponse>(`/api/budgets?month=${month}`),
        apiRequest<{ categories: CategoryRecord[] }>("/api/categories"),
      ]);
      setData(budgetRes);
      setCategories(catRes.categories.filter((c) => c.type === "expense"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load budgets.");
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openAdd(existing?: BudgetItem) {
    setCategoryId(existing?.categoryId ?? categories[0]?.id ?? "");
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
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not remove this limit.", "error");
    }
  }

  const totalPct =
    data && data.totalLimit > 0
      ? Math.min(100, Math.round((data.totalSpent / data.totalLimit) * 100))
      : 0;
  const totalRemaining = data ? data.totalLimit - data.totalSpent : 0;
  const remainingDays = useMemo(() => getRemainingDaysInMonth(month), [month]);
  const dailyAllowance =
    remainingDays && totalRemaining > 0 ? Math.floor(totalRemaining / remainingDays) : null;

  const segmentedBar = useMemo(() => {
    if (!data || data.items.length === 0) return [];
    const denom = Math.max(data.totalLimit, data.totalSpent, 1);
    const active = [...data.items]
      .filter((i) => i.spentAmount > 0)
      .sort((a, b) => b.spentAmount - a.spentAmount);
    return active.slice(0, 6).map((item, idx) => ({
      id: item.id,
      name: formatShortCategory(item.categoryName),
      amount: item.spentAmount,
      widthPct: Math.max(2, (item.spentAmount / denom) * 100),
      color:
        item.status === "overbudget"
          ? "var(--chart-expense)"
          : item.status === "warning"
            ? "var(--status-warning)"
            : SEGMENT_COLORS[idx % 4],
    }));
  }, [data]);

  return (
    <div className="space-y-5">
      {/* Compact Neo-Bank Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[length:var(--type-title)] font-bold leading-[1.2] tracking-[-0.025em]">Monthly Budgets</h1>
          <p className="hidden sm:block text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Category spending caps with alerts at 80% and 100%.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:[&>button]:flex-auto">
          <FintechMonthPicker
            id="budget-month"
            ariaLabel="Select budget month"
            value={month}
            onChange={setMonth}
            className="sm:w-[196px]"
          />
          <button
            type="button"
            onClick={handleCopyPrev}
            className="btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 text-sm"
          >
            Copy Last Month
          </button>
          <button
            type="button"
            onClick={() => openAdd()}
            className="btn-primary min-h-[44px] sm:min-h-[40px] px-4 text-sm"
          >
            <PlusIcon size={16} />
            <span>Set Limit</span>
          </button>
        </div>
      </div>

      {/* Clean Data-First Summary Bento Card with Segmented Allocation Bar + Daily Allowance */}
      {data && (
        <section className="bento-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                Spent in {formatMonthLabelID(month)}
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-2 tabular-nums-idr">
                <p
                  className="text-[length:var(--type-title)] font-bold tracking-[-0.025em] leading-[1.2]"
                  style={{
                    color:
                      totalRemaining < 0 ? "var(--status-danger)" : "var(--text-primary)",
                  }}
                >
                  <AnimatedIDR value={data.totalSpent} privacyMode={privacyMode} />
                </p>
                <span className="text-sm font-bold leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                  / {formatIDR(data.totalLimit, privacyMode)}
                </span>
              </div>

              {/* Smart Daily Allowance or Remaining Summary */}
              {data.totalLimit > 0 && (
                <p
                  className="mt-1.5 text-sm font-normal leading-[1.5] tabular-nums-idr"
                  style={{
                    color:
                      totalRemaining < 0 ? "var(--status-danger)" : "var(--text-secondary)",
                  }}
                >
                  {totalRemaining < 0 ? (
                    <>Over total budget by {formatIDR(Math.abs(totalRemaining), privacyMode)}</>
                  ) : dailyAllowance !== null && remainingDays !== null ? (
                    <>
                      Safe to spend:{" "}
                      <strong className="font-bold" style={{ color: "var(--brand-accent)" }}>
                        {formatIDR(dailyAllowance, privacyMode)} / day
                      </strong>{" "}
                      ({remainingDays} {remainingDays === 1 ? "day" : "days"} left)
                    </>
                  ) : (
                    <>
                      Remaining:{" "}
                      <strong className="font-bold" style={{ color: "var(--text-primary)" }}>
                        {formatIDR(totalRemaining, privacyMode)}
                      </strong>
                    </>
                  )}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <StatusChip
                tone={
                  data.overbudgetCount > 0
                    ? "danger"
                    : data.warningCount > 0
                      ? "warning"
                      : "success"
                }
              >
                {totalPct}% used
              </StatusChip>
              {data.warningCount > 0 && (
                <StatusChip tone="warning">{data.warningCount} near limit</StatusChip>
              )}
              {data.overbudgetCount > 0 && (
                <StatusChip tone="danger">{data.overbudgetCount} over limit</StatusChip>
              )}
            </div>
          </div>

          {/* iOS-Style Segmented Category Allocation Bar */}
          {data.totalLimit > 0 && (
            <div className="space-y-2.5 pt-1">
              <div
                className="flex h-3 w-full overflow-hidden rounded-full gap-0.5 p-0.5"
                style={{ backgroundColor: "var(--bg-subtle)" }}
                aria-hidden="true"
              >
                {segmentedBar.length > 0 ? (
                  segmentedBar.map((seg, i) => (
                    <span
                      key={seg.id}
                      className={`h-full transition-all duration-500 ${
                        i === 0 ? "rounded-l-full" : ""
                      } ${
                        i === segmentedBar.length - 1 && totalPct >= 98 ? "rounded-r-full" : "rounded-[2px]"
                      }`}
                      style={{
                        width: `${Math.min(100, seg.widthPct)}%`,
                        backgroundColor: seg.color,
                      }}
                    />
                  ))
                ) : (
                  <span className="h-full w-0" />
                )}
              </div>

              {segmentedBar.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm leading-[1.5] tabular-nums-idr">
                  {segmentedBar.map((seg) => (
                    <span
                      key={seg.id}
                      className="inline-flex items-center gap-1.5 font-normal"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate max-w-[140px]">{seg.name}</span>
                      <strong className="font-bold" style={{ color: "var(--text-primary)" }}>
                        {formatIDR(seg.amount, privacyMode)}
                      </strong>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {error && <ErrorPanel message={error} onRetry={loadData} />}
      {loading && <LoadingPanel label="Checking your monthly budgets..." />}

      {!loading && data && data.items.length === 0 && (
        <EmptyState
          title={`No budgets set for ${formatMonthLabelID(month)}`}
          description="Add monthly limits for key categories like groceries, transport, and dining to keep spending on track."
          actionLabel="Set first budget"
          onAction={() => openAdd()}
        />
      )}

      {/* Crisp Neo-Bank Category Budget Grid */}
      {!loading && data && data.items.length > 0 && (
        <section aria-label="Category budgets">
          <GsapBlurStagger
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
            refreshKey={`${month}-${data.items.length}`}
          >
            {data.items.map((item) => {
              const tone =
                item.status === "overbudget"
                  ? "danger"
                  : item.status === "warning"
                    ? "warning"
                    : "success";
              const statusText =
                item.status === "overbudget"
                  ? "Over limit"
                  : item.status === "warning"
                    ? `${item.usagePercent}%`
                    : `${item.usagePercent}%`;
              const barColor =
                item.status === "overbudget"
                  ? "var(--status-danger)"
                  : item.status === "warning"
                    ? "var(--status-warning)"
                    : "var(--brand-accent)";
              const itemDailyLeft =
                remainingDays && item.remainingAmount > 0
                  ? Math.floor(item.remainingAmount / remainingDays)
                  : null;

              const itemLabel = formatShortCategory(item.categoryName);

              return (
                <article
                  key={item.id}
                  className="@container bento-card bento-card-interactive p-5 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryAvatar name={item.categoryName} icon={item.categoryIcon} size="sm" />
                      <div className="min-w-0">
                        <h2 className="text-base font-bold leading-[1.2] max-w-[55cqw] truncate">{itemLabel}</h2>
                        <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                          {item.isEssential ? "Essential" : "Discretionary"}
                        </p>
                      </div>
                    </div>
                    <StatusChip tone={tone}>{statusText}</StatusChip>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2 tabular-nums-idr">
                      <span className="text-base font-bold leading-[1.2]">
                        {formatIDR(item.spentAmount, privacyMode)}
                      </span>
                      <span className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
                        of {formatIDR(item.limitAmount, privacyMode)}
                      </span>
                    </div>
                    <GsapProgressBar
                      percent={item.usagePercent}
                      barColor={barColor}
                      heightClass="h-2"
                    />
                  </div>

                  <div
                    className="pt-2 sm:pt-3 flex items-center justify-between gap-2"
                    style={{ borderTop: "1px solid var(--border-subtle)" }}
                  >
                    <span
                      className="text-sm font-normal leading-[1.5] tabular-nums-idr"
                      style={{
                        color:
                          item.remainingAmount < 0
                            ? "var(--status-danger)"
                            : "var(--text-secondary)",
                      }}
                    >
                      {item.remainingAmount < 0
                        ? `Over by ${formatIDR(Math.abs(item.remainingAmount), privacyMode)}`
                        : itemDailyLeft !== null
                          ? `${formatIDR(item.remainingAmount, privacyMode)} left · ${formatIDR(itemDailyLeft, privacyMode)}/day`
                          : `${formatIDR(item.remainingAmount, privacyMode)} left`}
                    </span>

                    <div className="flex items-center sm:gap-1">
                      <button
                        type="button"
                        onClick={() => openAdd(item)}
                        aria-label={`Edit budget limit for ${itemLabel}`}
                        title="Edit budget limit"
                        className="inline-flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-[10px] transition-colors hover:bg-[var(--bg-subtle)]"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        <EditIcon size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        aria-label={`Delete budget for ${itemLabel}`}
                        title="Delete budget"
                        className="inline-flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-[10px] transition-colors hover:bg-[var(--status-danger-bg)]"
                        style={{ color: "var(--status-danger)" }}
                      >
                        <TrashIcon size={15} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </GsapBlurStagger>
        </section>
      )}

      <Modal
        open={modalOpen}
        title="Set Category Budget Limit"
        description={`For ${formatMonthLabelID(month)}`}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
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
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary px-5">
              {saving ? "Saving..." : "Save limit"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
