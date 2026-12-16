"use client";

import { useMemo, useState } from "react";
import { FintechSelect } from "@/src/components/ui/FormControls";
import type { ColumnMap } from "@/src/modules/scan/table";

const FIELDS = [
  { key: "date", label: "Date" },
  { key: "note", label: "Description" },
  { key: "amount", label: "Amount" },
  { key: "debit", label: "Money out" },
  { key: "credit", label: "Money in" },
  { key: "type", label: "Income or expense" },
] as const;

type FieldKey = (typeof FIELDS)[number]["key"];

/** Shown when the columns of a spreadsheet could not be recognised. */
export function ColumnPicker({
  rows,
  onPick,
}: {
  rows: string[][];
  onPick: (map: ColumnMap) => void;
}) {
  const [picked, setPicked] = useState<Partial<Record<FieldKey, string>>>({});

  const options = useMemo(() => {
    const sample = rows.slice(0, 30);
    const width = Math.max(...sample.map((row) => row.length));
    const columns = Array.from({ length: width }, (_, index) => {
      const values = sample.map((row) => row[index]?.trim() ?? "").filter(Boolean);
      return {
        value: String(index),
        label: values[0]?.slice(0, 40) || `Column ${index + 1}`,
        description: values.slice(1, 3).join(", ").slice(0, 60) || undefined,
      };
    });
    return [{ value: "", label: "Not in this file" }, ...columns];
  }, [rows]);

  const indexOf = (key: FieldKey) => (picked[key] ? Number(picked[key]) : null);
  const date = indexOf("date");
  const hasAmount = [indexOf("amount"), indexOf("debit"), indexOf("credit")].some((i) => i !== null);

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto thin-scroll px-4 pb-4 pt-1 sm:px-5">
        <p className="text-base leading-[1.5]" style={{ color: "var(--text-secondary)" }}>
          We could not recognise the columns in this file. Choose the date, then one amount column or
          the money in and money out columns.
        </p>
        {FIELDS.map(({ key, label }) => (
          <div key={key}>
            <label htmlFor={`column-${key}`} className="field-label">
              {label}
            </label>
            <FintechSelect
              id={`column-${key}`}
              ariaLabel={label}
              value={picked[key] ?? ""}
              onChange={(value) => setPicked((current) => ({ ...current, [key]: value }))}
              options={options}
            />
          </div>
        ))}
      </div>
      <div
        className="px-4 pb-5 pt-3 sm:px-5"
        style={{ borderTop: "1px solid var(--border-subtle)" }}
      >
        <button
          type="button"
          disabled={date === null || !hasAmount}
          onClick={() => {
            if (date === null) return;
            const note = indexOf("note");
            onPick({
              headerRow: -1,
              date,
              note: note === null ? [] : [note],
              amount: indexOf("amount"),
              debit: indexOf("debit"),
              credit: indexOf("credit"),
              type: indexOf("type"),
              category: null,
            });
          }}
          className="btn-primary min-h-[48px] w-full text-base"
        >
          Continue
        </button>
      </div>
    </div>
  );
}
