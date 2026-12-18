export type SupportedCurrency = "IDR" | "USD" | "SGD" | "MYR" | "EUR";
export type SupportedLanguage = "en" | "id";

export interface CurrencyMeta {
  code: SupportedCurrency;
  name: string;
  symbol: string;
  locale: string;
}

export const SUPPORTED_CURRENCIES: readonly CurrencyMeta[] = [
  { code: "IDR", name: "Indonesian Rupiah", symbol: "Rp", locale: "id-ID" },
  { code: "USD", name: "US Dollar", symbol: "$", locale: "en-US" },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$", locale: "en-SG" },
  { code: "MYR", name: "Malaysian Ringgit", symbol: "RM", locale: "ms-MY" },
  { code: "EUR", name: "Euro", symbol: "€", locale: "de-DE" },
] as const;

export const SUPPORTED_LANGUAGES: readonly {
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
}[] = [
  { code: "en", label: "English", nativeLabel: "English (US)" },
  { code: "id", label: "Indonesian", nativeLabel: "Bahasa Indonesia" },
] as const;

/**
 * What users can choose today. Another currency only changed the symbol, without converting
 * any amount, and Indonesian is translated in Settings alone. Add a code here once it is
 * finished: Settings shows each choice again as soon as there is more than one.
 */
export const AVAILABLE_CURRENCIES: readonly SupportedCurrency[] = ["IDR"];
export const AVAILABLE_LANGUAGES: readonly SupportedLanguage[] = ["en"];

const CURRENCY_MAP: Record<SupportedCurrency, CurrencyMeta> = {
  IDR: SUPPORTED_CURRENCIES[0],
  USD: SUPPORTED_CURRENCIES[1],
  SGD: SUPPORTED_CURRENCIES[2],
  MYR: SUPPORTED_CURRENCIES[3],
  EUR: SUPPORTED_CURRENCIES[4],
};

let activeCurrency: SupportedCurrency = "IDR";
let activeLanguage: SupportedLanguage = "en";

/** How amounts read on this device, from Settings › Display. */
export interface AmountDisplay {
  /** "Rp 1.500.000" or "1.500.000". Lists already go without it. */
  showRp: boolean;
  /** "1.500 K" for 1.500.000, exactly: 64.500 is "64,5 K", never rounded. */
  thousandsK: boolean;
}

export const DEFAULT_AMOUNT_DISPLAY: AmountDisplay = { showRp: true, thousandsK: false };

let amountDisplay: AmountDisplay = DEFAULT_AMOUNT_DISPLAY;

const formatterCache = new Map<SupportedCurrency, Intl.NumberFormat>();

function getCurrencyFormatter(code: SupportedCurrency): Intl.NumberFormat {
  let fmt = formatterCache.get(code);
  if (!fmt) {
    const meta = CURRENCY_MAP[code];
    fmt = new Intl.NumberFormat(meta.locale, {
      style: "currency",
      currency: meta.code,
      maximumFractionDigits: 0,
      minimumFractionDigits: 0,
    });
    formatterCache.set(code, fmt);
  }
  return fmt;
}

const numberFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
});

export function setActiveCurrency(code: SupportedCurrency): void {
  if (code in CURRENCY_MAP) {
    activeCurrency = code;
  }
}

export function getActiveCurrency(): SupportedCurrency {
  return activeCurrency;
}

export function getActiveCurrencyMeta(): CurrencyMeta {
  return CURRENCY_MAP[activeCurrency];
}

export function setAmountDisplay(next: AmountDisplay): void {
  amountDisplay = { showRp: next.showRp, thousandsK: next.thousandsK };
}

export function getAmountDisplay(): AmountDisplay {
  return amountDisplay;
}

function whole(amount: number): number {
  return Number.isFinite(amount) ? Math.round(amount) : 0;
}

const digitFormatters = new Map<string, Intl.NumberFormat>();

function digitFormatter(fractionDigits: number): Intl.NumberFormat {
  const locale = CURRENCY_MAP[activeCurrency].locale;
  const key = `${locale}:${fractionDigits}`;
  let fmt = digitFormatters.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, { maximumFractionDigits: fractionDigits });
    digitFormatters.set(key, fmt);
  }
  return fmt;
}

/** A whole amount of 0 or more, without the sign: "1.500.000", or "1.500 K". */
function digitsOf(value: number): string {
  // An amount is whole rupiah, so three decimals of a thousand are always exact.
  return amountDisplay.thousandsK && value >= 1000
    ? `${digitFormatter(3).format(value / 1000)}\u00a0K`
    : digitFormatter(0).format(value);
}

function hidden(): string {
  return amountDisplay.showRp ? `${CURRENCY_MAP[activeCurrency].symbol} ••••••` : "••••••";
}

export function setActiveLanguage(lang: SupportedLanguage): void {
  if (lang === "en" || lang === "id") {
    activeLanguage = lang;
  }
}

export function getActiveLanguage(): SupportedLanguage {
  return activeLanguage;
}

/** A total or a balance: "Rp 1.500.000", as Settings › Display has it on this device. */
export function formatIDR(amount: number, privacyMode = false): string {
  if (privacyMode) return hidden();
  const safe = whole(amount);
  if (amountDisplay.showRp && !amountDisplay.thousandsK) {
    return getCurrencyFormatter(activeCurrency).format(safe);
  }
  const rp = amountDisplay.showRp ? `${CURRENCY_MAP[activeCurrency].symbol}\u00a0` : "";
  return `${safe < 0 ? "-" : ""}${rp}${digitsOf(Math.abs(safe))}`;
}

/** The amount alone, for lists whose summary already shows the currency. */
export function formatAmount(amount: number, privacyMode = false): string {
  if (privacyMode) return "••••••";
  const safe = whole(amount);
  return `${safe < 0 ? "-" : ""}${digitsOf(Math.abs(safe))}`;
}

export function formatSignedIDR(amount: number, privacyMode = false): string {
  if (privacyMode) return hidden();
  const safe = whole(amount);
  const unsigned = formatIDR(Math.abs(safe));
  return safe > 0 ? `+${unsigned}` : safe < 0 ? `-${unsigned}` : unsigned;
}

export function formatNumberID(value: number): string {
  return numberFormatter.format(Math.round(value));
}

export function maskAccountNumber(accountNumber: string, privacyMode = false): string {
  const cleaned = accountNumber.trim();
  if (!cleaned) {
    return "No account number";
  }
  if (!privacyMode) {
    return cleaned;
  }
  const digits = cleaned.replace(/\s+/g, "");
  if (digits.length <= 4) {
    return "••••";
  }
  return `•••• ${digits.slice(-4)}`;
}

export function formatDateID(isoDate: string): string {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d));
  const locale = activeLanguage === "id" ? "id-ID" : "en-US";
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** "Dec 14", with the year only when it is not the current one. */
export function formatShortDate(
  isoDate: string,
  { weekday = false, now = new Date() }: { weekday?: boolean; now?: Date } = {}
): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  return new Intl.DateTimeFormat(activeLanguage === "id" ? "id-ID" : "en-US", {
    weekday: weekday ? "short" : undefined,
    month: "short",
    day: "numeric",
    year: y === now.getFullYear() ? undefined : "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** "Aug 14 – 20" or "Dec 25, 2025 – Jan 24, 2026". The year shows only when asked for. */
export function formatDateRange(fromIso: string, toIso: string, { year = false } = {}): string {
  const from = new Date(`${fromIso}T00:00:00Z`);
  const to = new Date(`${toIso}T00:00:00Z`);
  const format = new Intl.DateTimeFormat(activeLanguage === "id" ? "id-ID" : "en-US", {
    month: "short",
    day: "numeric",
    year: year ? "numeric" : undefined,
    timeZone: "UTC",
  });
  // Across two years `formatRange` adds the years on its own.
  return year || from.getUTCFullYear() === to.getUTCFullYear()
    ? format.formatRange(from, to)
    : `${format.format(from)} – ${format.format(to)}`;
}

export function formatMonthLabelID(monthStr: string): string {
  const [y, m] = monthStr.split("-").map(Number);
  if (!y || !m) return monthStr;
  const date = new Date(Date.UTC(y, m - 1, 1));
  const locale = activeLanguage === "id" ? "id-ID" : "en-US";
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function getCurrentMonthISO(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getTodayISO(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
