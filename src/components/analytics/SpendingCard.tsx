"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { formatShortCategory } from "@/src/lib/format/category";
import { splitTopCategories } from "@/src/lib/format/category-share";
import { formatAmount, formatIDR, formatMonthLabelID, getCurrentMonthISO } from "@/src/lib/format/currency";
import { monthName } from "@/src/lib/format/period";
import type { CategorySpending, MonthSpending } from "@/src/modules/analytics/spending";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { resolveCategoryMeta, type CategoryToneFamily } from "@/src/components/ui/CategoryAvatar";
import { FintechMonthPicker } from "@/src/components/ui/FormControls";
import { ChevronDownIcon } from "@/src/components/ui/Icons";
import { Donut } from "./Donut";

/** The colour of a category in the donut, near the tint of its icon elsewhere. */
const TONE_SLOTS: Record<CategoryToneFamily, number> = {
  ocean: 0,
  amber: 1,
  indigo: 2,
  slate: 3,
  rose: 4,
};

/** All the small categories together, as one slice and one row that opens. */
const REST = "rest";
const REST_COLOR = "var(--series-rest)";

interface Item {
  id: string;
  name: string;
  amount: number;
  color: string;
  /** Null for transfer fees and entries without a category, which Cashflow cannot filter by. */
  categoryId: string | null;
}

function toItem({ categoryId, name, amount }: CategorySpending, color: string): Item {
  return { id: categoryId ?? name, name: formatShortCategory(name), amount, color, categoryId };
}

/** Where the month's money went. Choosing a category shows it in the middle of the donut. */
export function SpendingCard({
  spending,
  month,
  onMonthChange,
  error,
  onRetry,
  className = "",
}: {
  /** Of the month before while a newly chosen one is loading. */
  spending: MonthSpending;
  month: string;
  onMonthChange: (month: string) => void;
  error: string | null;
  onRetry: () => void;
  className?: string;
}) {
  const { privacyMode } = useAppPreferences();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const { top, rest, total } = useMemo(() => {
    const split = splitTopCategories(
      spending.categories,
      (c) => TONE_SLOTS[resolveCategoryMeta(c.name, "expense").tone]
    );
    return {
      top: split.top.map((c) => toItem(c, `var(--series-${c.slot + 1})`)),
      rest: split.rest.map((c) => toItem(c, REST_COLOR)),
      total: spending.categories.reduce((sum, c) => sum + c.amount, 0),
    };
  }, [spending]);

  // One small category left over is shown by its name; more are folded into one row.
  const folded = rest.length > 1;
  const restItem: Item = {
    id: REST,
    name: `${rest.length} more categories`,
    amount: rest.reduce((sum, c) => sum + c.amount, 0),
    color: REST_COLOR,
    categoryId: null,
  };
  const slices = folded ? [...top, restItem] : [...top, ...rest];

  const find = (id: string | null) => [...slices, ...rest].find((item) => item.id === id) ?? null;
  const chosen = find(chosenId);
  const shown = find(hoveredId) ?? chosen;
  const isSmall = (item: Item | null) => folded && rest.some((c) => c.id === item?.id);
  // The small ones stay in view while one of them is chosen.
  const restOpen = folded && (chosen?.id === REST || isSmall(chosen));

  const toggle = (id: string) => setChosenId(chosenId === id ? null : id);
  const isLoading = spending.month !== month && !error;

  const middle = shown
    ? { label: shown.name, amount: formatAmount(shown.amount, privacyMode) }
    : { label: "Spent", amount: formatIDR(total, privacyMode) };
  const share = shown ? Math.round((shown.amount / total) * 100) : null;

  const row = (item: Item) => (
    <CategoryRow
      key={item.id}
      item={item}
      chosen={chosen?.id === item.id}
      href={
        item.categoryId
          ? `/transactions?category=${item.categoryId}&month=${spending.month}`
          : undefined
      }
      onToggle={() => toggle(item.id)}
      onHover={setHoveredId}
      privacyMode={privacyMode}
    />
  );

  return (
    <section
      aria-labelledby="analytics-spending"
      aria-busy={isLoading}
      className={`bento-card @container p-5 ${className}`}
    >
      <div className="-my-1.5 flex items-center justify-between gap-3">
        <h2 id="analytics-spending" className="text-xl font-bold leading-[1.2] tracking-tight">
          Spending
        </h2>
        <FintechMonthPicker
          id="analytics-month"
          ariaLabel={`Month: ${formatMonthLabelID(month)}`}
          value={month}
          onChange={onMonthChange}
          hideIcon
          className="w-[160px]! shrink-0"
        />
      </div>

      {error ? (
        <div className="py-10 text-center" role="alert">
          <p className="text-sm font-normal leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
            {error}
          </p>
          <button type="button" onClick={onRetry} className="btn-secondary mt-3 text-sm">
            Try again
          </button>
        </div>
      ) : (
        <div className={`transition-opacity duration-150 ${isLoading ? "opacity-40" : ""}`}>
          {total === 0 ? (
            <p
              className="py-14 text-center text-sm font-normal leading-[1.5]"
              style={{ color: "var(--text-secondary)" }}
            >
              No expenses in {monthName(spending.month)}
              {spending.month >= getCurrentMonthISO() && " yet"}.
            </p>
          ) : (
            <div className="mt-5 flex flex-col items-center gap-3 @min-[500px]:mt-4 @min-[500px]:flex-row @min-[500px]:items-start @min-[500px]:gap-8 @min-[560px]:gap-12">
              <div className="@min-[500px]:my-7 @min-[560px]:my-3.5">
                <Donut
                  slices={slices}
                  shownId={isSmall(shown) ? REST : (shown?.id ?? null)}
                  onPick={toggle}
                  onHover={setHoveredId}
                >
                  <span
                    className="max-w-full truncate text-sm font-normal leading-[1.5]"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {middle.label}
                  </span>
                  <strong
                    className="whitespace-nowrap font-bold leading-[1.25] tracking-[-0.02em] tabular-nums-idr"
                    // A long amount shrinks, so it never reaches the ring.
                    style={{
                      fontSize: `min(var(--type-subtitle), ${Math.round(170 / middle.amount.length)}cqw)`,
                    }}
                  >
                    {middle.amount}
                  </strong>
                  {share !== null && (
                    <span
                      className="text-sm font-normal leading-[1.5] tabular-nums-idr"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {share > 0 ? `${share}%` : "<1%"}
                    </span>
                  )}
                </Donut>
              </div>
              <ul className="w-full min-w-0 flex-1 @min-[500px]:self-center">
                {top.map(row)}
                {folded ? (
                  <CategoryRow
                    item={restItem}
                    label={
                      <>
                        {rest.length} more<span className="@max-[279px]:hidden"> categories</span>
                      </>
                    }
                    chosen={restOpen}
                    open={restOpen}
                    onToggle={() => setChosenId(restOpen ? null : REST)}
                    onHover={setHoveredId}
                    privacyMode={privacyMode}
                  >
                    {rest.map(row)}
                  </CategoryRow>
                ) : (
                  rest.map(row)
                )}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** A category and what it took. The chosen one is tinted and leads on to its entries. */
function CategoryRow({
  item,
  label,
  chosen,
  href,
  open,
  onToggle,
  onHover,
  privacyMode,
  children,
}: {
  item: Item;
  /** In place of the name, with the whole row to itself. */
  label?: ReactNode;
  chosen: boolean;
  href?: string;
  /** For the row that opens the small categories under it. */
  open?: boolean;
  onToggle: () => void;
  onHover: (id: string | null) => void;
  privacyMode: boolean;
  children?: ReactNode;
}) {
  const opens = open !== undefined;
  const tinted = chosen && !opens;
  return (
    <li>
      <div
        className={`@container -mx-2.5 rounded-[12px] transition-colors ${tinted ? "bg-[var(--bg-subtle)]" : ""}`}
        onPointerEnter={(event) => {
          if (event.pointerType !== "touch") onHover(item.id);
        }}
        onPointerLeave={() => onHover(null)}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={opens ? undefined : chosen}
          aria-expanded={open}
          className="flex min-h-[44px] w-full items-center gap-3 rounded-[12px] px-2.5 text-left text-base font-bold leading-[1.5] transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)]"
        >
          <span
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: item.color }}
            aria-hidden="true"
          />
          <span className={`truncate ${label ? "" : "max-w-[55cqw]"}`}>{label ?? item.name}</span>
          {opens && (
            <ChevronDownIcon
              size={16}
              className={`-ml-1.5 shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
              style={{ color: "var(--text-secondary)" }}
            />
          )}
          <span className="ml-auto shrink-0 tabular-nums-idr">
            {formatAmount(item.amount, privacyMode)}
          </span>
        </button>
        {tinted && href && (
          <Link
            href={href}
            className="tap-target -mt-1.5 ml-8 inline-flex min-h-[38px] items-center pb-2 text-sm font-bold leading-[1.5] hover:underline"
            style={{ color: "var(--brand-accent)" }}
          >
            See in Cashflow
          </Link>
        )}
      </div>
      {open && <ul>{children}</ul>}
    </li>
  );
}
