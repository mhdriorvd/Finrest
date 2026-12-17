"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { formatIDR, getCurrentMonthISO, getTodayISO } from "@/src/lib/format/currency";
import { formatShortCategory } from "@/src/lib/format/category";
import { SquishSwitch } from "@/src/components/reactbits";
import { BankLogoMark } from "./BankLogos";
import { CategoryAvatar } from "./CategoryAvatar";
import {
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  EyeIcon,
  EyeOffIcon,
  SearchIcon,
} from "./Icons";

const MONTHS_FULL_ID = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const MONTHS_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const WEEKDAYS_ID = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

interface PopoverCoords {
  top: number;
  left: number;
  width: number;
  placement: "bottom" | "top";
}

function useAnchoredPopover(
  open: boolean,
  setOpen: (v: boolean) => void,
  triggerRef: React.RefObject<HTMLElement | null>,
  popoverRef: React.RefObject<HTMLElement | null>,
  options: { minWidth?: number; preferredHeight?: number; matchTriggerWidth?: boolean }
) {
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const minWidth = options.minWidth ?? 240;
  const preferredHeight = options.preferredHeight ?? 280;
  const matchTriggerWidth = options.matchTriggerWidth ?? true;

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const margin = 12;
    const gap = 6;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const placement: "bottom" | "top" =
      spaceBelow < Math.min(preferredHeight, 230) && spaceAbove > spaceBelow ? "top" : "bottom";
    const desiredWidth = matchTriggerWidth ? Math.max(rect.width, minWidth) : minWidth;
    const width = Math.min(desiredWidth, vw - margin * 2);
    const left = Math.min(Math.max(margin, rect.left), vw - width - margin);
    const top = placement === "bottom" ? rect.bottom + gap : rect.top - gap;
    setCoords({ top, left, width, placement });
  }, [triggerRef, minWidth, preferredHeight, matchTriggerWidth]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    function handleScroll(e: Event) {
      const target = e.target as Node | null;
      if (target && popoverRef.current?.contains(target)) return;
      updatePosition();
    }

    function handleResize() {
      updatePosition();
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleResize);
    };
  }, [open, setOpen, triggerRef, popoverRef, updatePosition]);

  return coords;
}

export interface FintechSelectOption {
  value: string;
  label: string;
  description?: string;
  trailing?: string;
  badge?: string;
  leading?: ReactNode;
  searchText?: string;
  disabled?: boolean;
}

export function FintechSelect({
  id,
  value,
  onChange,
  options,
  placeholder = "Select an option...",
  disabled = false,
  searchable,
  searchPlaceholder = "Search...",
  emptyLabel = "No matching options",
  className = "",
  ariaLabel,
  size = "md",
  minPanelWidth = 248,
  toolbarIcon,
}: {
  id?: string;
  value: string;
  onChange: (nextValue: string) => void;
  options: readonly FintechSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyLabel?: string;
  className?: string;
  ariaLabel?: string;
  size?: "md" | "sm";
  minPanelWidth?: number;
  /** For a page header: below `lg` the trigger is only this icon. */
  toolbarIcon?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();

  const showSearch = searchable ?? options.length >= 6;

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const hay = `${opt.label} ${opt.description ?? ""} ${opt.badge ?? ""} ${opt.searchText ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [options, query]);

  const coords = useAnchoredPopover(open, setOpen, triggerRef, popoverRef, {
    minWidth: minPanelWidth,
    preferredHeight: showSearch ? 310 : 250,
    matchTriggerWidth: true,
  });

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const idx = filtered.findIndex((o) => o.value === value);
    setActiveIndex(idx >= 0 ? idx : 0);
    if (showSearch) {
      const timer = window.setTimeout(() => searchInputRef.current?.focus(), 20);
      return () => window.clearTimeout(timer);
    }
  }, [open, showSearch, value, filtered.length]);

  function selectOption(opt: FintechSelectOption) {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleKeyNavigation(e: React.KeyboardEvent) {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filtered[activeIndex];
      if (target) selectOption(target);
    }
  }

  const panel =
    typeof document !== "undefined"
      ? createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.div
                ref={popoverRef}
                data-lenis-prevent
                initial={{
                  opacity: 0,
                  y: coords.placement === "bottom" ? -6 : 6,
                  scale: 0.985,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: coords.placement === "bottom" ? -4 : 4,
                  scale: 0.985,
                }}
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="fintech-popover fixed z-[80] overflow-hidden"
                style={{
                  top: coords.top,
                  left: coords.left,
                  width: coords.width,
                  transform: coords.placement === "top" ? "translateY(-100%)" : undefined,
                }}
                onKeyDown={handleKeyNavigation}
              >
                {showSearch && (
                  <div
                    className="p-2"
                    style={{ borderBottom: "1px solid var(--border-subtle)" }}
                  >
                    <div
                      className="flex items-center gap-2 rounded-xl px-2.5 h-9 transition-shadow focus-within:ring-2 focus-within:ring-[var(--brand-focus)]"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                      }}
                    >
                      <SearchIcon size={15} style={{ color: "var(--text-secondary)" }} className="shrink-0" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={query}
                        aria-label={searchPlaceholder}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setActiveIndex(0);
                        }}
                        placeholder={searchPlaceholder}
                        className="w-full bg-transparent text-sm font-normal leading-[1.5] outline-none placeholder:text-[var(--text-placeholder)]"
                        style={{ color: "var(--text-primary)" }}
                      />
                      {query && (
                        <button
                          type="button"
                          onClick={() => setQuery("")}
                          aria-label="Clear search"
                          className="inline-flex h-5 w-5 items-center justify-center rounded-full"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          <CloseIcon size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <ul
                  id={listboxId}
                  role="listbox"
                  aria-label={ariaLabel}
                  className="max-h-72 overflow-y-auto thin-scroll p-1.5 space-y-0.5"
                >
                  {filtered.length === 0 ? (
                    <li
                      className="px-3 py-5 text-center text-sm font-normal leading-[1.5]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {emptyLabel}
                    </li>
                  ) : (
                    filtered.map((opt, idx) => {
                      const isSelected = opt.value === value;
                      const isHighlighted = idx === activeIndex;
                      return (
                        <li key={opt.value} role="option" aria-selected={isSelected}>
                          <button
                            type="button"
                            disabled={opt.disabled}
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() => selectOption(opt)}
                            className="w-full flex items-center justify-between gap-2.5 rounded-[11px] px-2.5 py-2 text-left transition-colors"
                            style={{
                              backgroundColor: isSelected
                                ? "var(--brand-tint)"
                                : isHighlighted
                                  ? "var(--bg-subtle)"
                                  : "transparent",
                            }}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              {opt.leading && <span className="shrink-0">{opt.leading}</span>}
                              <span className="min-w-0">
                                <span
                                  className="block text-sm font-bold truncate leading-[1.5]"
                                  style={{
                                    color: isSelected
                                      ? "var(--brand-text-on-tint)"
                                      : "var(--text-primary)",
                                  }}
                                >
                                  {opt.label}
                                </span>
                                {opt.description && (
                                  <span
                                    className="block text-sm font-normal truncate leading-[1.5]"
                                    style={{ color: "var(--text-secondary)" }}
                                  >
                                    {opt.description}
                                  </span>
                                )}
                              </span>
                            </span>

                            <span className="flex items-center gap-2 shrink-0">
                              {opt.trailing && (
                                <span
                                  className="text-sm font-bold leading-[1.5] tabular-nums-idr"
                                  style={{
                                    color: isSelected
                                      ? "var(--brand-text-on-tint)"
                                      : "var(--text-secondary)",
                                  }}
                                >
                                  {opt.trailing}
                                </span>
                              )}
                              {opt.badge && (
                                <span
                                  className="rounded-full px-2 py-0.5 text-sm font-normal leading-[1.5]"
                                  style={{
                                    backgroundColor: isSelected
                                      ? "var(--bg-surface)"
                                      : "var(--bg-subtle)",
                                    color: "var(--text-secondary)",
                                  }}
                                >
                                  {opt.badge}
                                </span>
                              )}
                              {isSelected && (
                                <CheckIcon
                                  size={15}
                                  style={{ color: "var(--brand-primary)" }}
                                  className="shrink-0"
                                />
                              )}
                            </span>
                          </button>
                        </li>
                      );
                    })
                  )}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        data-open={open ? "true" : "false"}
        data-active={toolbarIcon && value ? "true" : undefined}
        data-disabled={disabled ? "true" : "false"}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyNavigation}
        className={`control-shell justify-between gap-2 text-left leading-[1.5] ${
          size === "sm"
            ? "min-h-[40px] px-3 py-1.5 text-sm"
            : `px-3.5 py-2 ${toolbarIcon ? "text-sm" : "text-base"}`
        } ${toolbarIcon ? "icon-control max-lg:justify-center max-lg:px-0" : ""}`}
      >
        {toolbarIcon && (
          <span className={selected?.leading ? "lg:hidden" : ""}>{toolbarIcon}</span>
        )}
        <span
          className={`flex items-center gap-2.5 min-w-0 flex-1 ${toolbarIcon ? "max-lg:hidden" : ""}`}
        >
          {selected?.leading && <span className="shrink-0">{selected.leading}</span>}
          <span
            className={`truncate ${toolbarIcon ? "font-bold" : "font-normal"}`}
            style={{
              color: toolbarIcon
                ? undefined
                : selected
                  ? "var(--text-primary)"
                  : "var(--text-placeholder)",
            }}
          >
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <ChevronDownIcon
          size={16}
          className={`shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""} ${
            toolbarIcon ? "max-lg:hidden" : ""
          }`}
          style={{ color: "var(--text-secondary)" }}
        />
      </button>
      {panel}
    </div>
  );
}

function formatGroupedDigits(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (!digits) return "";
  const normalized = digits.replace(/^0+(?=\d)/, "");
  return normalized.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function IDRInput({
  id,
  value,
  onChange,
  placeholder = "0",
  required = false,
  disabled = false,
  variant = "default",
  tone = "neutral",
  ariaLabel,
  className = "",
}: {
  id?: string;
  value: string;
  onChange: (rawDigits: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  variant?: "default" | "hero";
  tone?: "neutral" | "expense" | "income";
  ariaLabel?: string;
  className?: string;
}) {
  const displayValue = useMemo(() => formatGroupedDigits(value), [value]);

  const textColor =
    tone === "expense"
      ? "var(--money-expense)"
      : tone === "income"
        ? "var(--money-income)"
        : "var(--text-primary)";

  const prefixColor =
    tone === "expense"
      ? "var(--money-expense)"
      : tone === "income"
        ? "var(--money-income)"
        : "var(--text-secondary)";

  function handleChange(nextText: string) {
    const digits = nextText
      .replace(/[^0-9]/g, "")
      .replace(/^0+(?=\d)/, "")
      .slice(0, 12);
    onChange(digits);
  }

  return (
    <div className={className}>
      <div
        className={`control-shell ${
          variant === "hero"
            ? "min-h-[60px] gap-2 px-4 py-3 rounded-[16px]"
            : "gap-2 px-3.5 py-2"
        }`}
        data-tone={tone}
        data-disabled={disabled ? "true" : "false"}
      >
        <span
          className={`shrink-0 select-none font-bold tracking-tight leading-[1.2] ${
            variant === "hero" ? "text-xl" : "text-sm"
          }`}
          style={{
            color: prefixColor,
            opacity: displayValue ? 0.9 : 0.65,
          }}
        >
          Rp
        </span>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          required={required}
          disabled={disabled}
          aria-label={ariaLabel}
          value={displayValue}
          onChange={(e) => handleChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full self-stretch bg-transparent outline-none tabular-nums-idr placeholder:text-[var(--text-placeholder)] ${
            variant === "hero"
              ? "text-[length:var(--type-title)] font-bold tracking-[-0.03em] leading-[1.2]"
              : "min-h-[40px] text-base font-bold leading-[1.5]"
          }`}
          style={{ color: displayValue ? textColor : "var(--text-primary)" }}
        />
        {displayValue && !disabled && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Clear amount"
            className="tap-target inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-opacity hover:opacity-80"
            style={{
              backgroundColor: "var(--bg-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <CloseIcon size={12} />
          </button>
        )}
      </div>
    </div>
  );
}

export function SearchInput({
  id,
  value,
  onChange,
  placeholder = "Search...",
  ariaLabel,
  className = "",
}: {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={`control-shell gap-2 px-3 ${className}`}>
      <SearchIcon size={16} style={{ color: "var(--text-secondary)" }} className="shrink-0" />
      <input
        id={id}
        type="text"
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full self-stretch bg-transparent text-base font-normal leading-[1.5] outline-none placeholder:text-[var(--text-placeholder)]"
        style={{ color: "var(--text-primary)" }}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="tap-target inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
          style={{
            backgroundColor: "var(--bg-subtle)",
            color: "var(--text-secondary)",
          }}
        >
          <CloseIcon size={12} />
        </button>
      )}
    </div>
  );
}

export function PasswordInput({
  id,
  value,
  onChange,
  placeholder = "Enter password",
  required = false,
  minLength,
  autoComplete,
  className = "",
}: {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
  className?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className={`control-shell gap-2 px-3.5 ${className}`}>
      <input
        id={id}
        type={visible ? "text" : "password"}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full self-stretch bg-transparent text-base font-normal leading-[1.5] outline-none placeholder:text-[var(--text-placeholder)]"
        style={{ color: "var(--text-primary)" }}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="tap-target inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-[var(--bg-subtle)]"
        style={{ color: "var(--text-secondary)" }}
      >
        {visible ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
      </button>
    </div>
  );
}

function parseIsoDate(iso: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatReadableDateID(iso: string): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return "";
  return `${MONTHS_SHORT_ID[parsed.month - 1]} ${parsed.day}, ${parsed.year}`;
}

function getYesterdayISO(): string {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  return toIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const parsed = parseIsoDate(iso) ?? parseIsoDate(getTodayISO())!;
  const dt = new Date(parsed.year, parsed.month - 1, parsed.day);
  dt.setDate(dt.getDate() + deltaDays);
  return toIsoDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

export function FintechDatePicker({
  id,
  value,
  onChange,
  placeholder = "Select date",
  disabled = false,
  clearable = false,
  ariaLabel,
  className = "",
  variant = "default",
}: {
  id?: string;
  value: string;
  onChange: (nextIso: string) => void;
  placeholder?: string;
  disabled?: boolean;
  clearable?: boolean;
  ariaLabel?: string;
  className?: string;
  variant?: "default" | "stepper";
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const todayIso = getTodayISO();
  const initialParsed = parseIsoDate(value) ?? parseIsoDate(todayIso)!;
  const [viewYear, setViewYear] = useState(initialParsed.year);
  const [viewMonth, setViewMonth] = useState(initialParsed.month);

  useEffect(() => {
    if (!open) return;
    const p = parseIsoDate(value) ?? parseIsoDate(getTodayISO())!;
    setViewYear(p.year);
    setViewMonth(p.month);
  }, [open, value]);

  const coords = useAnchoredPopover(open, setOpen, triggerRef, popoverRef, {
    minWidth: 286,
    preferredHeight: 332,
    matchTriggerWidth: false,
  });

  const calendarCells = useMemo(() => {
    const firstWeekday = (new Date(viewYear, viewMonth - 1, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const cells: Array<{ iso: string; day: number } | null> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: toIsoDate(viewYear, viewMonth, d), day: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  function stepMonth(delta: number) {
    let nextMonth = viewMonth + delta;
    let nextYear = viewYear;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    setViewYear(nextYear);
    setViewMonth(nextMonth);
  }

  function pick(iso: string) {
    onChange(iso);
    setOpen(false);
    triggerRef.current?.focus();
  }

  const displayLabel = formatReadableDateID(value);
  const yesterdayIso = getYesterdayISO();
  const stepperLabel =
    value === todayIso
      ? `Today · ${displayLabel.replace(/,\s*\d{4}$/, "")}`
      : value === yesterdayIso
        ? `Yesterday · ${displayLabel.replace(/,\s*\d{4}$/, "")}`
        : displayLabel || placeholder;

  const panel =
    typeof document !== "undefined"
      ? createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.div
                ref={popoverRef}
                data-lenis-prevent
                initial={{
                  opacity: 0,
                  y: coords.placement === "bottom" ? -6 : 6,
                  scale: 0.985,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: coords.placement === "bottom" ? -4 : 4,
                  scale: 0.985,
                }}
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="fintech-popover fixed z-[80] p-3.5"
                style={{
                  top: coords.top,
                  left: coords.left,
                  width: coords.width,
                  transform: coords.placement === "top" ? "translateY(-100%)" : undefined,
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => stepMonth(-1)}
                    aria-label="Previous month"
                    className="tap-target inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <ChevronLeftIcon size={15} />
                  </button>
                  <span className="text-base font-bold leading-[1.2]">
                    {MONTHS_FULL_ID[viewMonth - 1]} {viewYear}
                  </span>
                  <button
                    type="button"
                    onClick={() => stepMonth(1)}
                    aria-label="Next month"
                    className="tap-target inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <ChevronRightIcon size={15} />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
                  {WEEKDAYS_ID.map((w) => (
                    <span
                      key={w}
                      className="text-sm font-normal leading-[1.5] py-0.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {w}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {calendarCells.map((cell, idx) => {
                    if (!cell) {
                      return <span key={`empty-${idx}`} className="h-8" />;
                    }
                    const isSelected = cell.iso === value;
                    const isToday = cell.iso === todayIso;
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() => pick(cell.iso)}
                        className="h-8 rounded-lg text-sm font-bold leading-[1.2] tabular-nums-idr transition-colors"
                        style={{
                          backgroundColor: isSelected
                            ? "var(--brand-primary)"
                            : isToday
                              ? "var(--brand-tint)"
                              : "transparent",
                          color: isSelected
                            ? "var(--brand-btn-text)"
                            : isToday
                              ? "var(--brand-text-on-tint)"
                              : "var(--text-primary)",
                        }}
                      >
                        {cell.day}
                      </button>
                    );
                  })}
                </div>

                <div
                  className="mt-3 pt-2.5 flex items-center justify-between gap-2"
                  style={{ borderTop: "1px solid var(--border-subtle)" }}
                >
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => pick(getTodayISO())}
                      className="rounded-lg px-2.5 py-1 text-sm font-bold leading-[1.5]"
                      style={{
                        backgroundColor: "var(--brand-tint)",
                        color: "var(--brand-text-on-tint)",
                      }}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => pick(getYesterdayISO())}
                      className="rounded-lg px-2.5 py-1 text-sm font-bold leading-[1.5]"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      Yesterday
                    </button>
                  </div>
                  {clearable && value && (
                    <button
                      type="button"
                      onClick={() => pick("")}
                      className="text-sm font-bold leading-[1.5]"
                      style={{ color: "var(--status-danger)" }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  if (variant === "stepper") {
    return (
      <div
        className={`flex w-full items-center justify-between gap-2 rounded-[14px] px-1.5 py-1 ${className}`}
        style={{
          backgroundColor: "var(--bg-subtle)",
        }}
      >
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(shiftIsoDate(value, -1))}
          aria-label="Previous day"
          className="tap-target inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-[var(--bg-surface)] disabled:opacity-40"
          style={{ color: "var(--text-secondary)" }}
        >
          <ChevronLeftIcon size={17} />
        </button>

        <button
          ref={triggerRef}
          id={id}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={ariaLabel ?? "Select transaction date"}
          onClick={() => setOpen((prev) => !prev)}
          className="flex flex-1 min-w-0 items-center justify-center gap-2 rounded-[10px] px-3 py-1.5 text-sm font-bold leading-[1.5] transition-colors hover:bg-[var(--bg-surface)]"
          style={{ color: "var(--text-primary)" }}
        >
          <CalendarIcon
            size={15}
            style={{ color: "var(--brand-accent)" }}
            className="shrink-0"
          />
          <span className="truncate tabular-nums-idr">{stepperLabel}</span>
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(shiftIsoDate(value, 1))}
          aria-label="Next day"
          className="tap-target inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-[var(--bg-surface)] disabled:opacity-40"
          style={{ color: "var(--text-secondary)" }}
        >
          <ChevronRightIcon size={17} />
        </button>
        {panel}
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={ariaLabel}
        data-open={open ? "true" : "false"}
        data-disabled={disabled ? "true" : "false"}
        onClick={() => setOpen((prev) => !prev)}
        className="control-shell justify-between gap-2 px-3.5 py-2 text-left text-base leading-[1.5]"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <CalendarIcon
            size={16}
            style={{ color: displayLabel ? "var(--brand-primary)" : "var(--text-secondary)" }}
            className="shrink-0"
          />
          <span
            className="truncate font-normal tabular-nums-idr"
            style={{
              color: displayLabel ? "var(--text-primary)" : "var(--text-placeholder)",
            }}
          >
            {displayLabel || placeholder}
          </span>
        </span>
        {clearable && value && !disabled ? (
          <span
            role="button"
            tabIndex={-1}
            aria-label="Kosongkan tanggal"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            className="inline-flex h-5 w-5 items-center justify-center rounded-full"
            style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-secondary)" }}
          >
            <CloseIcon size={11} />
          </span>
        ) : (
          <ChevronDownIcon
            size={15}
            className={`shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
            style={{ color: "var(--text-secondary)" }}
          />
        )}
      </button>
      {panel}
    </div>
  );
}

function parseYM(ym: string): { year: number; month: number } {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (m) return { year: Number(m[1]), month: Number(m[2]) };
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

export function FintechMonthPicker({
  id,
  value,
  onChange,
  ariaLabel = "Select month",
  className = "",
  plain = false,
}: {
  id?: string;
  value: string;
  onChange: (nextYm: string) => void;
  ariaLabel?: string;
  className?: string;
  /** The month as a heading instead of a field. The step arrows need a wide screen. */
  plain?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const parsed = parseYM(value);
  const [pickerYear, setPickerYear] = useState(parsed.year);

  useEffect(() => {
    if (open) setPickerYear(parsed.year);
  }, [open, parsed.year]);

  const coords = useAnchoredPopover(open, setOpen, triggerRef, popoverRef, {
    minWidth: 268,
    preferredHeight: 245,
    matchTriggerWidth: false,
  });

  function stepMonth(delta: number) {
    let m = parsed.month + delta;
    let y = parsed.year;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    onChange(`${y}-${String(m).padStart(2, "0")}`);
  }

  function pickMonth(monthIndex1Based: number) {
    onChange(`${pickerYear}-${String(monthIndex1Based).padStart(2, "0")}`);
    setOpen(false);
  }

  const label = `${MONTHS_FULL_ID[parsed.month - 1]} ${parsed.year}`;

  const panel =
    typeof document !== "undefined"
      ? createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.div
                ref={popoverRef}
                data-lenis-prevent
                initial={{
                  opacity: 0,
                  y: coords.placement === "bottom" ? -6 : 6,
                  scale: 0.985,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: coords.placement === "bottom" ? -4 : 4,
                  scale: 0.985,
                }}
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="fintech-popover fixed z-[80] p-3.5"
                style={{
                  top: coords.top,
                  left: coords.left,
                  width: coords.width,
                  transform: coords.placement === "top" ? "translateY(-100%)" : undefined,
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => setPickerYear((y) => y - 1)}
                    aria-label="Previous year"
                    className="tap-target inline-flex h-9 w-9 items-center justify-center rounded-lg"
                    style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-primary)" }}
                  >
                    <ChevronLeftIcon size={15} />
                  </button>
                  <span className="text-base font-bold leading-[1.2] tabular-nums-idr">{pickerYear}</span>
                  <button
                    type="button"
                    onClick={() => setPickerYear((y) => y + 1)}
                    aria-label="Next year"
                    className="tap-target inline-flex h-9 w-9 items-center justify-center rounded-lg"
                    style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-primary)" }}
                  >
                    <ChevronRightIcon size={15} />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {MONTHS_SHORT_ID.map((mName, idx) => {
                    const mNum = idx + 1;
                    const isSelected = pickerYear === parsed.year && mNum === parsed.month;
                    return (
                      <button
                        key={mName}
                        type="button"
                        onClick={() => pickMonth(mNum)}
                        className="rounded-xl py-2 text-sm font-bold leading-[1.5] transition-colors"
                        style={{
                          backgroundColor: isSelected ? "var(--brand-primary)" : "var(--bg-subtle)",
                          color: isSelected ? "var(--brand-btn-text)" : "var(--text-primary)",
                        }}
                      >
                        {mName}
                      </button>
                    );
                  })}
                </div>

                <div
                  className="mt-3 pt-2.5 flex justify-end"
                  style={{ borderTop: "1px solid var(--border-subtle)" }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onChange(getCurrentMonthISO());
                      setOpen(false);
                    }}
                    className="rounded-lg px-2.5 py-1 text-sm font-bold leading-[1.5]"
                    style={{
                      backgroundColor: "var(--brand-tint)",
                      color: "var(--brand-text-on-tint)",
                    }}
                  >
                    This month
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  if (plain) {
    return (
      <div ref={triggerRef} className={`inline-flex items-center gap-1 ${className}`}>
        <button
          id={id}
          type="button"
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={`${ariaLabel}: ${label}`}
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-lg text-base font-bold leading-[1.5]"
          style={{ color: "var(--text-primary)" }}
        >
          {label}
          <ChevronDownIcon
            size={16}
            className={`shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
            style={{ color: "var(--text-secondary)" }}
          />
        </button>
        {([-1, 1] as const).map((delta) => (
          <button
            key={delta}
            type="button"
            onClick={() => stepMonth(delta)}
            aria-label={delta < 0 ? "Previous month" : "Next month"}
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-[var(--bg-subtle-hover)] lg:inline-flex"
            style={{ color: "var(--text-secondary)" }}
          >
            {delta < 0 ? <ChevronLeftIcon size={16} /> : <ChevronRightIcon size={16} />}
          </button>
        ))}
        {panel}
      </div>
    );
  }

  return (
    <div
      ref={triggerRef}
      data-open={open ? "true" : "false"}
      className={`control-shell justify-between gap-1 px-1.5 py-1 ${className}`}
    >
      <button
        type="button"
        onClick={() => stepMonth(-1)}
        aria-label="Previous month"
        className="tap-target inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-[var(--bg-subtle)]"
        style={{ color: "var(--text-secondary)" }}
      >
        <ChevronLeftIcon size={15} />
      </button>

      <button
        id={id}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className="@container tap-target flex min-h-[36px] flex-1 items-center justify-center gap-2 min-w-0 rounded-lg transition-colors hover:bg-[var(--bg-subtle)]"
      >
        <CalendarIcon size={15} style={{ color: "var(--brand-primary)" }} className="shrink-0" />
        <span className="whitespace-nowrap text-sm font-bold leading-[1.5] tabular-nums-idr">
          {/* A narrow picker shows the short month instead of a cut-off one. */}
          <span className="hidden @min-[154px]:inline">{label}</span>
          <span className="@min-[154px]:hidden">
            {MONTHS_SHORT_ID[parsed.month - 1]} {parsed.year}
          </span>
        </span>
      </button>

      <button
        type="button"
        onClick={() => stepMonth(1)}
        aria-label="Next month"
        className="tap-target inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-[var(--bg-subtle)]"
        style={{ color: "var(--text-secondary)" }}
      >
        <ChevronRightIcon size={15} />
      </button>
      {panel}
    </div>
  );
}

export function FintechSwitch({
  id,
  checked,
  onChange,
  disabled = false,
  ariaLabel,
  size = "md",
}: {
  id?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
  size?: "md" | "sm";
}) {
  return (
    <SquishSwitch
      id={id}
      checked={checked}
      onChange={onChange}
      disabled={disabled}
      ariaLabel={ariaLabel}
      width={size === "sm" ? 38 : 46}
      height={size === "sm" ? 22 : 26}
      radius={999}
      trackColor="var(--border-input)"
      trackOnColor="var(--brand-primary)"
      thumbColor="#ffffff"
      thumbOnColor="var(--brand-btn-text)"
      speed={62}
      stretch={34}
    />
  );
}

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  icon?: ReactNode;
  tone?: "brand" | "expense" | "income" | "surface";
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  className = "",
  size = "md",
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  layoutId: string;
  className?: string;
  size?: "md" | "sm";
}) {
  return (
    <div
      role="tablist"
      className={`grid rounded-[14px] p-1 ${className}`}
      style={{
        gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
        backgroundColor: "var(--bg-subtle)",
        border: "1px solid var(--border-subtle)",
      }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        const tone = opt.tone ?? "brand";
        const activeBg =
          tone === "expense"
            ? "var(--expense-solid)"
            : tone === "income"
              ? "var(--income-solid)"
              : tone === "surface"
                ? "var(--bg-surface)"
                : "var(--brand-primary)";
        const activeFg =
          tone === "expense" || tone === "income"
            ? "#ffffff"
            : tone === "surface"
              ? "var(--text-primary)"
              : "var(--brand-btn-text)";

        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-[11px] text-sm font-bold leading-[1.5] transition-colors ${
              size === "sm" ? "py-1.5 px-2.5" : "py-2.5 px-3"
            }`}
            style={{
              color: active ? activeFg : "var(--text-secondary)",
            }}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: "spring", stiffness: 480, damping: 36 }}
                className="absolute inset-0 -z-10 rounded-[11px]"
                style={{
                  backgroundColor: activeBg,
                  boxShadow:
                    tone === "surface"
                      ? "0 1px 3px rgba(15, 23, 42, 0.08)"
                      : "0 4px 12px -4px rgba(15, 23, 42, 0.25)",
                }}
              />
            )}
            {opt.icon && <span className="shrink-0">{opt.icon}</span>}
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function buildAccountOptions(
  accounts: readonly {
    id: string;
    name: string;
    bankName: string;
    currentBalance: number;
  }[],
  opts?: {
    privacyMode?: boolean;
    includeAllLabel?: string;
    excludeId?: string;
    showBalance?: boolean;
  }
): FintechSelectOption[] {
  const result: FintechSelectOption[] = [];
  if (opts?.includeAllLabel) {
    result.push({
      value: "",
      label: opts.includeAllLabel,
      description: "Show transactions across all accounts",
    });
  }
  for (const acc of accounts) {
    if (opts?.excludeId && acc.id === opts.excludeId) continue;
    result.push({
      value: acc.id,
      label: acc.name,
      description: acc.bankName,
      trailing:
        opts?.showBalance === false
          ? undefined
          : formatIDR(acc.currentBalance, Boolean(opts?.privacyMode)),
      leading: <BankLogoMark bankName={acc.bankName} size="xs" />,
      searchText: `${acc.name} ${acc.bankName}`,
    });
  }
  return result;
}

export function buildCategoryOptions(
  categories: readonly {
    id: string;
    name: string;
    type: "income" | "expense";
    isEssential?: boolean;
    parentId?: string | null;
    groupName?: string;
    icon?: string;
  }[],
  opts?: {
    includeAllLabel?: string;
    includeEmptyLabel?: string;
  }
): FintechSelectOption[] {
  const result: FintechSelectOption[] = [];
  if (opts?.includeAllLabel) {
    result.push({ value: "", label: opts.includeAllLabel });
  } else if (opts?.includeEmptyLabel) {
    result.push({ value: "", label: opts.includeEmptyLabel });
  }

  const byId = new Map(categories.map((c) => [c.id, c]));
  const parents = categories.filter((c) => !c.parentId || !byId.has(c.parentId));
  const childrenMap = new Map<string, typeof categories[number][]>();
  for (const cat of categories) {
    if (cat.parentId && byId.has(cat.parentId)) {
      const list = childrenMap.get(cat.parentId) ?? [];
      list.push(cat);
      childrenMap.set(cat.parentId, list);
    }
  }

  for (const parent of parents) {
    const shortName = formatShortCategory(parent.name);
    const badge = parent.type === "income" ? "Income" : parent.isEssential ? "Essential" : "Daily";
    result.push({
      value: parent.id,
      label: shortName,
      description: parent.groupName ? parent.groupName : undefined,
      badge,
      leading: <CategoryAvatar name={parent.name} type={parent.type} icon={parent.icon} size="xs" />,
      searchText: `${shortName} ${parent.name} ${parent.groupName ?? ""} ${badge}`,
    });
    const children = childrenMap.get(parent.id) ?? [];
    for (const child of children) {
      const childShort = formatShortCategory(child.name);
      result.push({
        value: child.id,
        label: childShort,
        description: shortName,
        leading: <CategoryAvatar name={child.name} type={child.type} icon={child.icon} size="xs" />,
        searchText: `${childShort} ${child.name} ${shortName} ${parent.groupName ?? ""}`,
      });
    }
  }
  return result;
}
