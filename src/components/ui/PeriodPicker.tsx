"use client";

import { useRef, useState } from "react";
import { formatMonthLabelID, getCurrentMonthISO, getTodayISO } from "@/src/lib/format/currency";
import { isDay, periodTitle, stepPeriod, type Period } from "@/src/lib/format/period";
import {
  CalendarDays,
  MonthGrid,
  PickerHeader,
  PickerPopover,
  type PopoverCoords,
  useAnchoredPopover,
} from "./FormControls";
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
} from "./Icons";

const TABS = [
  { value: "month", label: "Month", height: 310 },
  { value: "date", label: "Date", height: 426 },
] as const;

/** The panel is tall, so on a short screen it may cover its button instead of running off. */
function keepOnScreen(coords: PopoverCoords | null, height: number): PopoverCoords | null {
  if (!coords) return null;
  const margin = 12;
  if (coords.placement === "top" && coords.top >= height + margin) return coords;
  const lowest = window.innerHeight - height - margin;
  const top = coords.placement === "top" ? lowest : Math.min(coords.top, lowest);
  return { ...coords, placement: "bottom", top: Math.max(margin, top) };
}

/** Picks what a page covers: a whole month or one day. A field below `lg`, a heading above. */
export function PeriodPicker({
  id,
  value,
  onChange,
  ariaLabel = "Select period",
}: {
  id?: string;
  value: Period;
  onChange: (next: Period) => void;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"month" | "date">("month");
  const [viewMonth, setViewMonth] = useState(value.slice(0, 7));
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const day = isDay(value);
  const title = periodTitle(value);
  const unit = day ? "day" : "month";
  const [viewYear, viewMonthNumber] = viewMonth.split("-").map(Number);

  const coords = useAnchoredPopover(open, setOpen, triggerRef, popoverRef, {
    minWidth: 300,
    matchTriggerWidth: false,
  });

  function toggle() {
    if (!open) {
      setTab(day ? "date" : "month");
      setViewMonth(value.slice(0, 7));
    }
    setOpen(!open);
  }

  function pick(next: Period) {
    onChange(next);
    setOpen(false);
    buttonRef.current?.focus();
  }

  return (
    <div ref={triggerRef} className="relative flex min-w-0 items-center gap-1 max-lg:flex-1">
      <button
        ref={buttonRef}
        id={id}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`${ariaLabel}: ${title}`}
        data-open={open ? "true" : "false"}
        onClick={toggle}
        className="control-shell justify-center gap-2 px-3 text-sm font-bold leading-[1.5] lg:w-auto! lg:gap-1 lg:rounded-lg lg:border-0 lg:bg-transparent lg:p-0 lg:text-base lg:shadow-none"
      >
        <CalendarIcon
          size={16}
          className="shrink-0 lg:hidden"
          style={{ color: "var(--brand-primary)" }}
        />
        <span className="whitespace-nowrap max-lg:truncate">{title}</span>
        <ChevronDownIcon
          size={16}
          className={`shrink-0 transition-transform duration-150 max-lg:hidden ${
            open ? "rotate-180" : ""
          }`}
          style={{ color: "var(--text-secondary)" }}
        />
      </button>

      {day && (
        <button
          type="button"
          onClick={() => onChange(value.slice(0, 7))}
          aria-label={`Show all of ${formatMonthLabelID(value.slice(0, 7))}`}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg max-lg:absolute max-lg:right-0 lg:h-9 lg:w-9"
          style={{ color: "var(--text-secondary)" }}
        >
          <CloseIcon size={14} />
        </button>
      )}

      {([-1, 1] as const).map((delta) => (
        <button
          key={delta}
          type="button"
          onClick={() => onChange(stepPeriod(value, delta))}
          aria-label={`${delta < 0 ? "Previous" : "Next"} ${unit}`}
          className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-[var(--bg-subtle-hover)] lg:inline-flex"
          style={{ color: "var(--text-secondary)" }}
        >
          {delta < 0 ? <ChevronLeftIcon size={16} /> : <ChevronRightIcon size={16} />}
        </button>
      ))}

      <PickerPopover
        open={open}
        coords={keepOnScreen(coords, TABS.find((t) => t.value === tab)!.height)}
        popoverRef={popoverRef}
      >
        <div
          role="group"
          aria-label="Period length"
          className="mb-3 grid grid-cols-2 gap-1 rounded-xl p-1"
          style={{ backgroundColor: "var(--bg-subtle)" }}
        >
          {TABS.map((t) => {
            const active = tab === t.value;
            return (
              <button
                key={t.value}
                type="button"
                aria-pressed={active}
                onClick={() => setTab(t.value)}
                className={`min-h-[36px] rounded-lg text-sm leading-[1.5] transition-colors ${
                  active ? "font-bold" : "font-normal"
                }`}
                style={{
                  backgroundColor: active ? "var(--bg-surface)" : "transparent",
                  color: active ? "var(--text-primary)" : "var(--text-secondary)",
                  boxShadow: active ? "var(--shadow-card)" : undefined,
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === "month" ? (
          <>
            <PickerHeader
              title={String(viewYear)}
              unit="year"
              onStep={(delta) => setViewMonth(stepPeriod(viewMonth, delta * 12))}
            />
            <MonthGrid year={viewYear} selected={value.slice(0, 7)} onPick={pick} />
          </>
        ) : (
          <>
            <PickerHeader
              title={formatMonthLabelID(viewMonth)}
              unit="month"
              onStep={(delta) => setViewMonth(stepPeriod(viewMonth, delta))}
            />
            <CalendarDays
              year={viewYear}
              month={viewMonthNumber}
              selected={value}
              onPick={pick}
              cellClassName="h-9"
            />
          </>
        )}

        <div
          className="mt-3 flex justify-end pt-2.5"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <button
            type="button"
            onClick={() => pick(tab === "month" ? getCurrentMonthISO() : getTodayISO())}
            className="tap-target rounded-lg px-2.5 py-1 text-sm font-bold leading-[1.5]"
            style={{ backgroundColor: "var(--brand-tint)", color: "var(--brand-text-on-tint)" }}
          >
            {tab === "month" ? "This month" : "Today"}
          </button>
        </div>
      </PickerPopover>
    </div>
  );
}
