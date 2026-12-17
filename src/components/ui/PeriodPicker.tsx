"use client";

import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { formatMonthLabelID, getTodayISO } from "@/src/lib/format/currency";
import {
  daysInMonth,
  isDay,
  isMonth,
  isRange,
  type Period,
  periodFromDays,
  periodMonth,
  periodRange,
  periodShortTitle,
  periodTitle,
  stepPeriod,
} from "@/src/lib/format/period";
import { MonthGrid, PickerPopover, type PopoverCoords, useAnchoredPopover } from "./FormControls";
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
} from "./Icons";

const PANEL_HEIGHT = 240;

/** On a short screen the panel may cover its button instead of running off. */
function keepOnScreen(coords: PopoverCoords | null): PopoverCoords | null {
  if (!coords) return null;
  const margin = 12;
  const lowest = window.innerHeight - PANEL_HEIGHT - margin;
  const top = coords.placement === "top" ? lowest : Math.min(coords.top, lowest);
  return { ...coords, placement: "bottom", top: Math.max(margin, top) };
}

function dayText(iso: string): string {
  return String(Number(iso.slice(8)));
}

/** The digits of a day. A third one starts over. */
function typedDay(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  return digits.length > 2 ? digits.slice(-1) : digits;
}

/** A third digit cannot follow, nor can a second one after 4 to 9. */
function isWholeDay(text: string): boolean {
  return text.length === 2 || Number(text) > 3;
}

/** Why these days make no period. */
function refusal(month: Period, first?: number, last?: number): string {
  if (first === undefined) return "Type the first day too.";
  const firstExists = periodFromDays(month, first) !== null;
  const inNextMonth = firstExists && last !== undefined && last < first;
  return `Type a day from 1 to ${daysInMonth(inNextMonth ? stepPeriod(month, 1) : month)}.`;
}

/**
 * A year to step, months to tap and a day to type, or the first and last day of a range.
 * The page changes only on Done, or on Today, which shows up while days are being picked.
 * Closing the panel in any other way leaves the page as it was.
 */
function PeriodPanel({
  value,
  onDone,
}: {
  value: Period;
  onDone: (next: Period) => void;
}) {
  const { fromDate, toDate } = periodRange(value);
  const [month, setMonth] = useState(periodMonth(value));
  const [ranged, setRanged] = useState(isRange(value));
  const [firstText, setFirstText] = useState(isMonth(value) ? "" : dayText(fromDate));
  const [lastText, setLastText] = useState(isRange(value) ? dayText(toDate) : "");
  const [refused, setRefused] = useState(false);
  const firstRef = useRef<HTMLInputElement | null>(null);
  const lastRef = useRef<HTMLInputElement | null>(null);

  const first = firstText ? Number(firstText) : undefined;
  const last = ranged && lastText ? Number(lastText) : undefined;
  const period =
    first === undefined && last !== undefined ? null : periodFromDays(month, first, last);
  // A half-typed day is not wrong yet, unless Done was pressed with it.
  const typedWhole = isWholeDay(firstText) && (last === undefined || isWholeDay(lastText));
  const error = !period && (refused || typedWhole) ? refusal(month, first, last) : null;

  const picksDays = ranged || firstText !== "";

  useEffect(() => {
    // With a mouse there is a keyboard too. On a phone, focus would bring one up unasked.
    if (window.matchMedia("(pointer: fine)").matches) {
      firstRef.current?.focus({ preventScroll: true });
    }
  }, []);

  function typeFirst(raw: string) {
    const text = typedDay(raw);
    setFirstText(text);
    setRefused(false);
    if (ranged && isWholeDay(text) && periodFromDays(month, Number(text))) {
      lastRef.current?.focus();
    }
  }

  function typeLast(raw: string) {
    setLastText(typedDay(raw));
    setRefused(false);
  }

  function finish() {
    if (period) onDone(period);
    else setRefused(true);
  }

  function clearDays() {
    // iOS opens the keyboard only when the field is focused inside the tap itself.
    flushSync(() => {
      setFirstText("");
      setLastText("");
      setRefused(false);
    });
    firstRef.current?.focus();
  }

  function toggleRange() {
    if (ranged && lastText) clearDays();
    flushSync(() => setRanged(!ranged));
    (!ranged && firstText ? lastRef : firstRef).current?.focus();
  }

  const dayInput = {
    type: "text",
    inputMode: "numeric",
    enterKeyHint: "done",
    autoComplete: "off",
    "aria-invalid": Boolean(error),
    "aria-describedby": error ? "period-error" : undefined,
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key !== "Enter") return;
      // Otherwise the same key press reaches the button that gets the focus back.
      event.preventDefault();
      const lastIsNext = ranged && firstText && !lastText;
      if (lastIsNext && event.currentTarget === firstRef.current) lastRef.current?.focus();
      else finish();
    },
    // A new day replaces the old one, so the old one is selected. A mouse press would put
    // a caret in it instead.
    onFocus: (event: FocusEvent<HTMLInputElement>) => event.currentTarget.select(),
    onMouseDown: (event: MouseEvent<HTMLInputElement>) => {
      if (!window.matchMedia("(pointer: fine)").matches) return;
      event.preventDefault();
      event.currentTarget.focus();
      event.currentTarget.select();
    },
    className:
      "w-full min-w-0 self-stretch bg-transparent text-center text-base font-bold leading-[1.5] tabular-nums-idr outline-none placeholder:font-normal placeholder:text-[var(--text-placeholder)]",
  } as const;

  const footerButton =
    "tap-target inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border text-sm font-bold leading-[1.5] transition-colors";

  return (
    <>
      <div className="mb-2.5 flex gap-2">
        <div className="flex w-[108px] shrink-0 items-center justify-between">
          {([-1, 1] as const).map((delta) => (
            <button
              key={delta}
              type="button"
              onClick={() => setMonth(stepPeriod(month, delta * 12))}
              aria-label={`${delta < 0 ? "Previous" : "Next"} year`}
              className={`tap-target inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-[var(--bg-subtle-hover)] ${
                delta > 0 ? "order-last" : ""
              }`}
              style={{ color: "var(--text-secondary)" }}
            >
              {delta < 0 ? <ChevronLeftIcon size={16} /> : <ChevronRightIcon size={16} />}
            </button>
          ))}
          <span aria-live="polite" className="text-base font-bold leading-[1.5] tabular-nums-idr">
            {month.slice(0, 4)}
          </span>
        </div>

        <div
          role="group"
          aria-label={ranged ? "First and last day" : "Day"}
          data-tone={error ? "expense" : undefined}
          className="control-shell relative min-w-0 flex-1 gap-1 px-2"
        >
          <input
            {...dayInput}
            ref={firstRef}
            aria-label={ranged ? "First day" : "Day of the month"}
            placeholder={ranged ? "From" : "Date"}
            value={firstText}
            onChange={(e) => typeFirst(e.target.value)}
          />
          {ranged && (
            <>
              <span aria-hidden="true" style={{ color: "var(--text-secondary)" }}>
                –
              </span>
              <input
                {...dayInput}
                ref={lastRef}
                aria-label="Last day"
                placeholder="To"
                value={lastText}
                onChange={(e) => typeLast(e.target.value)}
              />
            </>
          )}
          {!ranged && firstText && (
            <button
              type="button"
              onClick={clearDays}
              aria-label="Clear the date"
              className="absolute right-0 inline-flex h-full w-10 items-center justify-center"
              style={{ color: "var(--text-secondary)" }}
            >
              <CloseIcon size={14} />
            </button>
          )}
        </div>
      </div>

      {error && (
        <p
          id="period-error"
          role="alert"
          className="-mt-1 mb-2 text-right text-sm leading-[1.5]"
          style={{ color: "var(--status-danger)" }}
        >
          {error}
        </p>
      )}

      <MonthGrid year={Number(month.slice(0, 4))} selected={month} onPick={setMonth} compact />

      {/* Custom range keeps its width, so it stays put when Today comes in beside it. */}
      <div
        className={`mt-3 grid gap-2 ${
          picksDays ? "grid-cols-[132px_62px_minmax(0,1fr)]" : "grid-cols-[132px_minmax(0,1fr)]"
        }`}
      >
        <button
          type="button"
          aria-pressed={ranged}
          onClick={toggleRange}
          className={footerButton}
          style={{
            borderColor: ranged ? "var(--brand-focus)" : "var(--border-input)",
            backgroundColor: ranged ? "var(--brand-tint)" : "transparent",
            color: ranged ? "var(--brand-text-on-tint)" : "var(--text-primary)",
          }}
        >
          Custom range
          {ranged && <CloseIcon size={12} />}
        </button>
        {picksDays && (
          <button
            type="button"
            onClick={() => onDone(getTodayISO())}
            className={footerButton}
            style={{ borderColor: "var(--border-input)", color: "var(--text-primary)" }}
          >
            Today
          </button>
        )}
        <button
          type="button"
          onClick={finish}
          className={footerButton}
          style={{
            borderColor: "transparent",
            backgroundColor: "var(--brand-primary)",
            color: "var(--brand-btn-text)",
          }}
        >
          Done
        </button>
      </div>
    </>
  );
}

/**
 * Picks what a page covers, a month, a day or a range of days, and steps through them.
 * Below `lg` it is one framed control with an arrow at each end, above it a heading.
 */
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
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const wholeMonth = isMonth(value);
  const title = periodTitle(value);
  const unit = wholeMonth ? "month" : isDay(value) ? "day" : "range";
  const range = isRange(value);
  // A range or a day with its year leaves no room for both the arrows and the × on a phone.
  const long = range || (isDay(value) && title === periodShortTitle(value));

  const coords = useAnchoredPopover(open, setOpen, triggerRef, popoverRef, {
    minWidth: 300,
    matchTriggerWidth: false,
  });

  function apply(next: Period) {
    onChange(next);
    setOpen(false);
    buttonRef.current?.focus();
  }

  return (
    <div
      ref={triggerRef}
      data-open={open ? "true" : "false"}
      className="flex min-w-0 items-center lg:shrink-0 max-lg:@container/period max-lg:max-w-[270px] max-lg:flex-1 max-lg:rounded-xl max-lg:border max-lg:border-[var(--border-input)] max-lg:bg-[var(--bg-input)] max-lg:shadow-[var(--shadow-input)] max-lg:data-[open=true]:border-[var(--brand-focus)] max-lg:data-[open=true]:shadow-[var(--ring-focus)] lg:gap-1"
    >
      <button
        ref={buttonRef}
        id={id}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`${ariaLabel}: ${title}`}
        onClick={() => setOpen(!open)}
        className="flex min-h-[42px] min-w-0 items-center justify-center gap-2 rounded-lg text-sm font-bold leading-[1.5] max-lg:flex-1 max-lg:-outline-offset-2 lg:min-h-[44px] lg:gap-1 lg:text-base"
        style={{ color: "var(--text-primary)" }}
      >
        {wholeMonth && (
          <CalendarIcon
            size={16}
            className="shrink-0 @max-[150px]/period:hidden lg:hidden"
            style={{ color: "var(--brand-primary)" }}
          />
        )}
        <span
          className={`whitespace-nowrap ${
            range ? "max-xl:hidden" : "max-lg:truncate @max-[215px]/period:hidden"
          }`}
        >
          {title}
        </span>
        <span
          className={`truncate ${range ? "xl:hidden" : "hidden @max-[215px]/period:inline"}`}
        >
          {periodShortTitle(value)}
        </span>
        <ChevronDownIcon
          size={16}
          className={`shrink-0 transition-transform duration-150 max-lg:hidden ${
            open ? "rotate-180" : ""
          }`}
          style={{ color: "var(--text-secondary)" }}
        />
      </button>

      {!wholeMonth && (
        <button
          type="button"
          onClick={() => onChange(periodMonth(value))}
          aria-label={`Show all of ${formatMonthLabelID(periodMonth(value))}`}
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg max-lg:h-[42px] max-lg:w-8 ${
            long ? "@min-[165px]/period:@max-[215px]/period:hidden" : ""
          }`}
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
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-[var(--bg-subtle-hover)] max-lg:h-[42px] max-lg:w-10 @max-[215px]/period:w-8 ${
            long ? "@max-[165px]/period:hidden" : "@max-[130px]/period:hidden"
          } ${delta < 0 ? "max-lg:order-first" : ""}`}
          style={{ color: "var(--text-secondary)" }}
        >
          {delta < 0 ? <ChevronLeftIcon size={16} /> : <ChevronRightIcon size={16} />}
        </button>
      ))}

      <PickerPopover open={open} coords={keepOnScreen(coords)} popoverRef={popoverRef}>
        <PeriodPanel value={value} onDone={apply} />
      </PickerPopover>
    </div>
  );
}
