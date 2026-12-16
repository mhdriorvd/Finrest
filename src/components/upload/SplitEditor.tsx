"use client";

import { useMemo } from "react";
import { buildCategoryOptions, FintechSelect, IDRInput } from "@/src/components/ui/FormControls";
import { TrashIcon } from "@/src/components/ui/Icons";
import { formatShortCategory } from "@/src/lib/format/category";
import { formatIDR } from "@/src/lib/format/currency";
import type { SplitGroup } from "@/src/modules/scan/split";
import type { ScanItem } from "@/src/modules/scan/types";
import type { CategoryRecord } from "@/src/modules/transactions/repository";

/** Assigns receipt items to categories. The parent owns the items and the resulting groups. */
export function SplitEditor({
  items,
  adjustment,
  gap,
  groups,
  categories,
  privacyMode,
  onChange,
  onUseGap,
}: {
  items: ScanItem[];
  /** Tax, service, and discounts together. */
  adjustment: number;
  /** What is still missing to reach the total. Splitting waits until it is zero. */
  gap: number;
  groups: SplitGroup[];
  categories: CategoryRecord[];
  privacyMode: boolean;
  onChange: (items: ScanItem[]) => void;
  onUseGap: () => void;
}) {
  const options = useMemo(
    () => buildCategoryOptions(categories, { includeEmptyLabel: "Uncategorized" }),
    [categories]
  );
  const names = useMemo(
    () => new Map(categories.map((c) => [c.id, formatShortCategory(c.name)])),
    [categories]
  );
  const update = (id: string, patch: Partial<ScanItem>) =>
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));

  const signed = (amount: number) =>
    `${amount < 0 ? "−" : "+"}${formatIDR(Math.abs(amount), privacyMode)}`;

  return (
    <div className="space-y-3">
      <ul className="space-y-2.5">
        {items.map((item) => (
          <li
            key={item.id}
            className="space-y-2 rounded-[16px] p-3"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate text-sm font-bold leading-[1.5]">{item.name}</span>
              <button
                type="button"
                aria-label={`Remove ${item.name}`}
                onClick={() => onChange(items.filter(({ id }) => id !== item.id))}
                className="-my-1.5 -mr-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-focus)]"
                style={{ color: "var(--text-secondary)" }}
              >
                <TrashIcon size={16} />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <FintechSelect
                ariaLabel={`Category for ${item.name}`}
                value={item.categoryId ?? ""}
                onChange={(value) => update(item.id, { categoryId: value || null })}
                options={options}
              />
              {item.amount < 0 ? (
                <p className="self-center px-2 text-sm font-bold tabular-nums-idr">
                  {signed(item.amount)}
                </p>
              ) : (
                <IDRInput
                  id={`${item.id}-amount`}
                  value={item.amount ? String(item.amount) : ""}
                  onChange={(digits) => update(item.id, { amount: Number(digits.slice(0, 12)) })}
                />
              )}
            </div>
          </li>
        ))}
      </ul>

      {adjustment !== 0 && (
        <p className="flex justify-between gap-3 px-1 text-sm leading-[1.5]">
          <span style={{ color: "var(--text-secondary)" }}>Tax and discounts</span>
          <span className="font-bold tabular-nums-idr">{signed(adjustment)}</span>
        </p>
      )}

      {gap !== 0 ? (
        <div
          className="space-y-2 rounded-[14px] px-3.5 py-2.5 text-sm leading-[1.5]"
          style={{ backgroundColor: "var(--status-warning-bg)", color: "var(--status-warning)" }}
        >
          <p role="status" className="font-bold">
            Fix the items or the total before splitting. They differ by{" "}
            {formatIDR(Math.abs(gap), privacyMode)}.
          </p>
          <button
            type="button"
            onClick={onUseGap}
            className="btn-secondary min-h-[44px] w-full text-sm"
          >
            {gap > 0 ? "Count it as tax or service" : "Count it as a discount"}
          </button>
        </div>
      ) : (
        <dl
          aria-label="Transactions to save"
          className="soft-divide rounded-[16px] px-4"
          style={{ backgroundColor: "var(--bg-subtle)" }}
        >
          {groups.map((group) => (
            <div
              key={group.categoryId ?? "none"}
              className="flex justify-between gap-3 py-2.5 text-sm leading-[1.5]"
            >
              <dt className="min-w-0 truncate">
                {group.categoryId ? names.get(group.categoryId) : "Uncategorized"}
              </dt>
              <dd className="shrink-0 font-bold tabular-nums-idr">
                {formatIDR(group.amount, privacyMode)}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
