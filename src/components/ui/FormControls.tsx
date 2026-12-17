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
import { BANK_CATALOG, BANK_GROUP_LABELS, BankLogoMark } from "./BankLogos";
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

export interface PopoverCoords {
  top: number;
  left: number;
  width: number;
  placement: "bottom" | "top";
  /** The room on that side of the trigger. A taller panel scrolls. */
  maxHeight: number;
}

/**
 * How a floating panel appears and where it stays. One that opens upward hangs from its
 * lower edge; motion writes `transform` itself, so that shift has to go through its template.
 */
function popoverMotion({ placement, top, left, width, maxHeight }: PopoverCoords) {
  const away = placement === "bottom" ? -1 : 1;
  return {
    initial: { opacity: 0, y: 6 * away, scale: 0.985 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: 4 * away, scale: 0.985 },
    transition: { duration: 0.14, ease: [0.22, 1, 0.36, 1] as const },
    transformTemplate: (_: unknown, generated: string) =>
      placement === "top" ? `translateY(-100%) ${generated}` : generated,
    style: { top, left, width, maxHeight },
  };
}

export function useAnchoredPopover(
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
    // Without the scrollbar, which would cover the edge of a panel on the right.
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const placement: "bottom" | "top" =
      spaceBelow < preferredHeight && spaceAbove > spaceBelow ? "top" : "bottom";
    const desiredWidth = matchTriggerWidth ? Math.max(rect.width, minWidth) : minWidth;
    const width = Math.min(desiredWidth, vw - margin * 2);
    const left = Math.min(Math.max(margin, rect.left), vw - width - margin);
    const top = placement === "bottom" ? rect.bottom + gap : rect.top - gap;
    const maxHeight = (placement === "bottom" ? spaceBelow : spaceAbove) - gap;
    setCoords({ top, left, width, placement, maxHeight });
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
        const trigger = triggerRef.current;
        (trigger?.querySelector<HTMLElement>("[aria-expanded]") ?? trigger)?.focus();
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
  labelFrom = "lg",
  clearable = false,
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
  /** For a page header: below `labelFrom` the trigger is only this icon. */
  toolbarIcon?: ReactNode;
  labelFrom?: "lg" | "xl";
  /** Picking the chosen option again empties the value. */
  clearable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();

  const showSearch = searchable ?? options.length >= 6;
  const rowHeight = options.some((opt) => opt.description) ? 60 : 39;
  const listHeight = Math.min(options.length * rowHeight + 12, 288) + (showSearch ? 53 : 0) + 6;
  const iconOnly =
    labelFrom === "xl"
      ? { trigger: "max-xl:justify-center max-xl:px-0", label: "max-xl:hidden", icon: "xl:hidden" }
      : { trigger: "max-lg:justify-center max-lg:px-0", label: "max-lg:hidden", icon: "lg:hidden" };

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
    preferredHeight: listHeight,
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
    onChange(clearable && opt.value === value ? "" : opt.value);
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
                {...popoverMotion(coords)}
                className="fintech-popover fixed z-[80] flex flex-col overflow-hidden"
                onKeyDown={handleKeyNavigation}
              >
                {showSearch && (
                  <div
                    className="shrink-0 p-2"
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
                  className="max-h-72 min-h-0 overflow-y-auto thin-scroll p-1.5 space-y-0.5"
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
                              {isSelected && !clearable && (
                                <CheckIcon
                                  size={15}
                                  style={{ color: "var(--brand-primary)" }}
                                  className="shrink-0"
                                />
                              )}
                              {isSelected && clearable && (
                                <>
                                  <span className="sr-only">Turn off</span>
                                  <CloseIcon
                                    size={14}
                                    style={{ color: "var(--brand-text-on-tint)" }}
                                    className="shrink-0"
                                  />
                                </>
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
        } ${toolbarIcon ? `icon-control ${iconOnly.trigger}` : ""}`}
      >
        {toolbarIcon && (
          <span className={selected?.leading ? iconOnly.icon : ""}>{toolbarIcon}</span>
        )}
        <span
          className={`flex items-center gap-2.5 min-w-0 flex-1 ${toolbarIcon ? iconOnly.label : ""}`}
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
            toolbarIcon ? iconOnly.label : ""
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
          className={`w-full self-stretch bg-transparent outline-none tabular-nums-idr placeholder:font-normal placeholder:text-[var(--text-placeholder)] ${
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
  children,
}: {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  /** Shown before the text, such as a chosen filter. */
  children?: ReactNode;
}) {
  return (
    <div className={`control-shell gap-2 px-3 ${className}`}>
      <SearchIcon size={16} style={{ color: "var(--text-secondary)" }} className="shrink-0" />
      {children}
      <input
        id={id}
        type="text"
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full min-w-0 self-stretch text-ellipsis bg-transparent text-base font-normal leading-[1.5] outline-none placeholder:text-[var(--text-placeholder)]"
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

/** The floating panel of the date, month and period pickers. */
export function PickerPopover({
  open,
  coords,
  popoverRef,
  children,
}: {
  open: boolean;
  coords: PopoverCoords | null;
  popoverRef: React.RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && coords && (
        <motion.div
          ref={popoverRef}
          data-lenis-prevent
          {...popoverMotion(coords)}
          className="fintech-popover fixed z-[80] overflow-y-auto thin-scroll p-3.5"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export function PickerHeader({
  title,
  unit,
  onStep,
}: {
  title: string;
  unit: "month" | "year";
  onStep: (delta: number) => void;
}) {
  const stepClass =
    "tap-target inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors";
  const stepStyle = { backgroundColor: "var(--bg-subtle)", color: "var(--text-primary)" };
  return (
    <div className="flex items-center justify-between gap-2 mb-3">
      <button
        type="button"
        onClick={() => onStep(-1)}
        aria-label={`Previous ${unit}`}
        className={stepClass}
        style={stepStyle}
      >
        <ChevronLeftIcon size={15} />
      </button>
      <span className="text-base font-bold leading-[1.2] tabular-nums-idr">{title}</span>
      <button
        type="button"
        onClick={() => onStep(1)}
        aria-label={`Next ${unit}`}
        className={stepClass}
        style={stepStyle}
      >
        <ChevronRightIcon size={15} />
      </button>
    </div>
  );
}

/** One month of days, Monday first. `selected` is an ISO date. */
export function CalendarDays({
  year,
  month,
  selected,
  onPick,
}: {
  year: number;
  month: number;
  selected: string;
  onPick: (iso: string) => void;
}) {
  const todayIso = getTodayISO();
  const firstWeekday = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  return (
    <>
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
        {Array.from({ length: daysInMonth }, (_, i) => {
          const iso = toIsoDate(year, month, i + 1);
          const isSelected = iso === selected;
          const isToday = iso === todayIso;
          return (
            <button
              key={iso}
              type="button"
              aria-label={formatReadableDateID(iso)}
              aria-pressed={isSelected}
              onClick={() => onPick(iso)}
              className="h-8 rounded-lg text-sm font-bold leading-[1.2] tabular-nums-idr transition-colors"
              style={{
                gridColumnStart: i === 0 ? firstWeekday + 1 : undefined,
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
              {i + 1}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** The twelve months of a year. `selected` and the picked value look like "2026-12". */
export function MonthGrid({
  year,
  selected,
  onPick,
  compact = false,
}: {
  year: number;
  selected: string;
  onPick: (ym: string) => void;
  /** Two rows of six. */
  compact?: boolean;
}) {
  return (
    <div className={compact ? "grid grid-cols-6 gap-1" : "grid grid-cols-3 gap-1.5"}>
      {MONTHS_SHORT_ID.map((name, idx) => {
        const ym = `${year}-${String(idx + 1).padStart(2, "0")}`;
        const isSelected = ym === selected;
        return (
          <button
            key={name}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onPick(ym)}
            className={`text-sm font-bold leading-[1.5] transition-colors ${
              compact ? "h-9 rounded-lg" : "rounded-xl py-2"
            }`}
            style={{
              backgroundColor: isSelected ? "var(--brand-primary)" : "var(--bg-subtle)",
              color: isSelected ? "var(--brand-btn-text)" : "var(--text-primary)",
            }}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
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

  const panel = (
    <PickerPopover open={open} coords={coords} popoverRef={popoverRef}>
      <PickerHeader
        title={`${MONTHS_FULL_ID[viewMonth - 1]} ${viewYear}`}
        unit="month"
        onStep={stepMonth}
      />

      <CalendarDays year={viewYear} month={viewMonth} selected={value} onPick={pick} />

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
    </PickerPopover>
  );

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
  hideIcon = false,
  className = "",
}: {
  id?: string;
  value: string;
  onChange: (nextYm: string) => void;
  ariaLabel?: string;
  /** Where the picker shares its row with a title. */
  hideIcon?: boolean;
  className?: string;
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

  function pickMonth(nextYm: string) {
    onChange(nextYm);
    setOpen(false);
  }

  const label = `${MONTHS_FULL_ID[parsed.month - 1]} ${parsed.year}`;

  const panel = (
    <PickerPopover open={open} coords={coords} popoverRef={popoverRef}>
      <PickerHeader
        title={String(pickerYear)}
        unit="year"
        onStep={(delta) => setPickerYear((y) => y + delta)}
      />

      <MonthGrid year={pickerYear} selected={value} onPick={pickMonth} />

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
    </PickerPopover>
  );

  return (
    <div
      ref={triggerRef}
      data-open={open ? "true" : "false"}
      className={`control-shell justify-between gap-1 px-1.5 py-[3px] ${className}`}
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
        {!hideIcon && (
          <CalendarIcon size={15} style={{ color: "var(--brand-primary)" }} className="shrink-0" />
        )}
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

/** A line under a field: what it does, or in red what is still missing. */
export function FieldHint({ children, danger = false }: { children: ReactNode; danger?: boolean }) {
  return (
    <p
      role={danger ? "alert" : undefined}
      className="mt-1.5 text-sm font-normal leading-[1.5] tabular-nums-idr"
      style={{ color: danger ? "var(--status-danger)" : "var(--text-secondary)" }}
    >
      {children}
    </p>
  );
}

/** The fields that most people leave alone. They stay in the form while it is closed. */
export function MoreOptions({ id, children }: { id: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={id}
        className="flex min-h-[44px] w-full items-center justify-between gap-3 text-sm font-bold leading-[1.5]"
        style={{ color: "var(--brand-accent)" }}
      >
        More options
        <ChevronDownIcon
          size={16}
          className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div id={id} hidden={!open}>
        {children}
      </div>
    </div>
  );
}

/** A switch with what it does beside it. */
export function SwitchRow({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: ReactNode;
  hint: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <span className="block text-base font-bold leading-[1.5]">{label}</span>
        <span
          className="block text-sm font-normal leading-[1.5]"
          style={{ color: "var(--text-secondary)" }}
        >
          {hint}
        </span>
      </label>
      <FintechSwitch id={id} checked={checked} onChange={onChange} />
    </div>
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
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  layoutId: string;
  className?: string;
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
            className="relative z-10 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[11px] px-3 py-2.5 text-sm font-bold leading-[1.5] transition-colors lg:min-h-0"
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

export const CUSTOM_BANK_VALUE = "__custom__";

/** Every bank and e-wallet with its logo, then one option for a name of your own. */
export function buildBankOptions(): FintechSelectOption[] {
  return [
    ...BANK_CATALOG.map((entry) => ({
      value: entry.id,
      label: entry.name,
      description: BANK_GROUP_LABELS[entry.group],
      leading: <BankLogoMark bankName={entry.name} size="xs" />,
      searchText: `${entry.shortLabel} ${entry.matchers.join(" ")} ${BANK_GROUP_LABELS[entry.group]}`,
    })),
    {
      value: CUSTOM_BANK_VALUE,
      label: "Other bank / institution...",
      description: "Type a custom bank name",
      leading: <BankLogoMark bankName="OTH" fallbackColor="#475569" size="xs" />,
      searchText: "other custom lainnya manual",
    },
  ];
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
