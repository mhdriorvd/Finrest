"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  formatIDR,
  formatMonthLabelID,
  getCurrentMonthISO,
} from "@/src/lib/format/currency";
import type { BudgetItem } from "@/src/modules/budgets/repository";
import type { CategoryRecord } from "@/src/modules/transactions/repository";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import {
  AnimatedIDR,
  GsapProgressBar,
  GsapRevealSection,
} from "@/src/components/motion/GsapPrimitives";
import { EditIcon, PlusIcon, TrashIcon } from "@/src/components/ui/Icons";
import { CategoryAvatar } from "@/src/components/ui/CategoryAvatar";
import {
  FintechMonthPicker,
  FintechSelect,
  IDRInput,
  buildCategoryOptions,
} from "@/src/components/ui/FormControls";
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

export default function BudgetsPage() {
  const { privacyMode } = useAppPreferences();
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [data, setData] = useState<BudgetResponse | null>(null);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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
    setNotice(null);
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
      setError(err instanceof Error ? err.message : "Could not save budget limit.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyPrev() {
    setNotice(null);
    try {
      const res = await apiRequest<{ copiedCount: number }>("/api/budgets", {
        method: "PUT",
        body: JSON.stringify({ targetMonth: month }),
      });
      setNotice(
        res.copiedCount > 0
          ? `Copied ${res.copiedCount} ${res.copiedCount === 1 ? "budget" : "budgets"} from last month.`
          : "No new budgets to copy from last month."
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not copy budgets from last month.");
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Remove this category budget limit?")) return;
    await apiRequest(`/api/budgets/${id}`, { method: "DELETE" });
    await loadData();
  }

  const totalPct =
    data && data.totalLimit > 0
      ? Math.min(100, Math.round((data.totalSpent / data.totalLimit) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Monthly Budgets</h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            Set spending limits per category. Alerts appear at 80% and 100% of each limit.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FintechMonthPicker
            id="budget-month"
            ariaLabel="Select budget month"
            value={month}
            onChange={setMonth}
            className="w-[218px]"
          />
          <button type="button" onClick={handleCopyPrev} className="btn-secondary rounded-full">
            Copy Last Month
          </button>
          <button type="button" onClick={() => openAdd()} className="btn-primary rounded-full px-5">
            <PlusIcon size={17} />
            <span>Set Limit</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-2xl p-3.5 text-sm font-medium"
          style={{ backgroundColor: "var(--status-success-bg)", color: "var(--status-success)" }}
        >
          {notice}
        </div>
      )}

      {data && (
        <section className="hero-navy-card rounded-[26px] p-6 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-white/85">
                Total Budget · {formatMonthLabelID(month)}
              </p>
              <p className="mt-1 text-3xl font-extrabold tabular-nums-idr">
                <AnimatedIDR value={data.totalLimit} privacyMode={privacyMode} />
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="hero-glass-tile rounded-full px-3 py-1">
                Spent: {formatIDR(data.totalSpent, privacyMode)} ({totalPct}%)
              </span>
              {data.warningCount > 0 && (
                <span className="rounded-full bg-amber-300/25 px-3 py-1 text-amber-100">
                  {data.warningCount} near limit
                </span>
              )}
              {data.overbudgetCount > 0 && (
                <span className="rounded-full bg-red-300/25 px-3 py-1 text-red-100">
                  {data.overbudgetCount} over limit
                </span>
              )}
            </div>
          </div>

          <div className="mt-4">
            <GsapProgressBar
              percent={totalPct}
              barColor="#ffffff"
              trackColor="rgba(255,255,255,0.22)"
              heightClass="h-2.5"
            />
          </div>
          <div className="mt-2 flex justify-between text-xs text-white/85 tabular-nums-idr">
            <span>Spent {formatIDR(data.totalSpent, privacyMode)}</span>
            <span>
              Left {formatIDR(Math.max(0, data.totalLimit - data.totalSpent), privacyMode)}
            </span>
          </div>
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

      {!loading && data && data.items.length > 0 && (
        <GsapRevealSection>
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.items.map((item) => {
            const tone =
              item.status === "overbudget"
                ? "danger"
                : item.status === "warning"
                  ? "warning"
                  : "success";
            const statusText =
              item.status === "overbudget"
                ? `Over by ${formatIDR(Math.abs(item.remainingAmount), privacyMode)}`
                : item.status === "warning"
                  ? `Near limit (${item.usagePercent}%)`
                  : `On track (${item.usagePercent}%)`;
            const barColor =
              item.status === "overbudget"
                ? "var(--status-danger)"
                : item.status === "warning"
                  ? "var(--status-warning)"
                  : "var(--brand-primary)";

            return (
              <article key={item.id} className="surface-card rounded-[22px] p-5 sm:p-6 space-y-4">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <CategoryAvatar name={item.categoryName} size="sm" />
                    <div className="min-w-0">
                      <h2 className="text-base font-bold truncate">{item.categoryName}</h2>
                      <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                        {item.isEssential ? "Essential expense" : "Discretionary expense"}
                      </p>
                    </div>
                  </div>
                  <StatusChip tone={tone}>{statusText}</StatusChip>
                </div>

                <div>
                  <GsapProgressBar percent={item.usagePercent} barColor={barColor} heightClass="h-2.5" />
                  <div className="mt-2.5 flex justify-between text-xs sm:text-sm tabular-nums-idr">
                    <span style={{ color: "var(--text-secondary)" }}>
                      Spent:{" "}
                      <strong style={{ color: "var(--text-primary)" }}>
                        {formatIDR(item.spentAmount, privacyMode)}
                      </strong>
                    </span>
                    <span style={{ color: "var(--text-secondary)" }}>
                      Limit:{" "}
                      <strong style={{ color: "var(--text-primary)" }}>
                        {formatIDR(item.limitAmount, privacyMode)}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs font-medium tabular-nums-idr" style={{ color: "var(--text-secondary)" }}>
                    {item.remainingAmount >= 0
                      ? `${formatIDR(item.remainingAmount, privacyMode)} left`
                      : `Over by ${formatIDR(Math.abs(item.remainingAmount), privacyMode)}`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openAdd(item)}
                      aria-label={`Edit budget limit for ${item.categoryName}`}
                      title="Edit budget limit"
                      className="btn-icon"
                    >
                      <EditIcon size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Delete budget for ${item.categoryName}`}
                      title="Delete budget"
                      className="btn-icon-danger"
                    >
                      <TrashIcon size={16} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
          </section>
        </GsapRevealSection>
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
              placeholder="2.000.000"
              value={limitAmount}
              onChange={setLimitAmount}
              quickAmounts={[500_000, 1_000_000, 2_000_000]}
            />
          </div>
          <div
            className="flex justify-end gap-2 pt-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary rounded-full px-5">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary rounded-full px-6">
              {saving ? "Saving..." : "Save limit"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
