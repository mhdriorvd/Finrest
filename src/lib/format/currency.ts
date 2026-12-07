const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
});

export function formatIDR(amount: number, privacyMode = false): string {
  if (privacyMode) {
    return "Rp ••••••";
  }
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return idrFormatter.format(safe);
}

export function formatSignedIDR(amount: number, privacyMode = false): string {
  if (privacyMode) {
    return "Rp ••••••";
  }
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  if (safe > 0) {
    return `+${idrFormatter.format(safe)}`;
  }
  if (safe < 0) {
    return `-${idrFormatter.format(Math.abs(safe))}`;
  }
  return idrFormatter.format(0);
}

export function formatNumberID(value: number): string {
  return numberFormatter.format(Math.round(value));
}

export function maskAccountNumber(accountNumber: string, privacyMode = false): string {
  const cleaned = accountNumber.trim();
  if (!cleaned) {
    return "Tanpa nomor rekening";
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
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatMonthLabelID(monthStr: string): string {
  const [y, m] = monthStr.split("-").map(Number);
  if (!y || !m) return monthStr;
  const date = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat("id-ID", {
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
  if (parts.length === 0) return "FN";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
