"use client";

import type { SVGProps } from "react";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { getCategoryIcon } from "@/src/lib/format/category";
import { BankLogoMark } from "./BankLogos";

export type CategoryToneFamily = "ocean" | "indigo" | "amber" | "rose" | "slate";

type CategoryIconKind =
  | "salary"
  | "freelance"
  | "bonus"
  | "investment"
  | "trading"
  | "rental"
  | "cashback"
  | "commission"
  | "allowance"
  | "gift"
  | "other_income"
  | "income"
  | "groceries"
  | "cafe"
  | "housing"
  | "transport"
  | "utilities"
  | "subscription"
  | "health"
  | "education"
  | "debt"
  | "entertainment"
  | "shopping"
  | "bank_fee"
  | "charity"
  | "transfer"
  | "saving"
  | "other";

interface TonePalette {
  bgLight: string;
  fgLight: string;
  bgDark: string;
  fgDark: string;
  chartLight: readonly string[];
  chartDark: readonly string[];
}

const TONE_PALETTES: Record<CategoryToneFamily, TonePalette> = {
  ocean: {
    bgLight: "#E5F4FC",
    fgLight: "#006BA6",
    bgDark: "rgba(56, 189, 248, 0.16)",
    fgDark: "#7DD3FC",
    chartLight: ["#0077B6", "#023E8A", "#0096C7"],
    chartDark: ["#38BDF8", "#0EA5E9", "#90E0EF"],
  },
  indigo: {
    bgLight: "#ECEFFE",
    fgLight: "#4338CA",
    bgDark: "rgba(129, 140, 248, 0.17)",
    fgDark: "#A5B4FC",
    chartLight: ["#4338CA", "#6366F1", "#312E81"],
    chartDark: ["#818CF8", "#A5B4FC", "#6366F1"],
  },
  amber: {
    bgLight: "#FEF3E2",
    fgLight: "#B45309",
    bgDark: "rgba(251, 191, 36, 0.16)",
    fgDark: "#FCD34D",
    chartLight: ["#D97706", "#B45309", "#F59E0B"],
    chartDark: ["#FBBF24", "#FCD34D", "#F59E0B"],
  },
  rose: {
    bgLight: "#FFF1F2",
    fgLight: "#BE123C",
    bgDark: "rgba(251, 113, 133, 0.16)",
    fgDark: "#FDA4AF",
    chartLight: ["#E11D48", "#BE123C", "#F43F5E"],
    chartDark: ["#FB7185", "#FDA4AF", "#F43F5E"],
  },
  slate: {
    bgLight: "#EDF2F7",
    fgLight: "#475569",
    bgDark: "rgba(148, 163, 184, 0.16)",
    fgDark: "#CBD5E1",
    chartLight: ["#475569", "#64748B", "#334155"],
    chartDark: ["#94A3B8", "#CBD5E1", "#64748B"],
  },
};

interface CategoryVisual {
  tone: CategoryToneFamily;
  kind: CategoryIconKind;
}

export function resolveCategoryMeta(name: string, type?: string): CategoryVisual {
  const lower = name.trim().toLowerCase();

  if (type === "transfer") {
    return { tone: "ocean", kind: "transfer" };
  }

  if (
    type === "saving_contribution" ||
    lower.includes("darurat") ||
    lower.includes("tabung") ||
    lower.includes("saving") ||
    lower.includes("emergency") ||
    lower.includes("dp ")
  ) {
    return { tone: "ocean", kind: "saving" };
  }

  // Income-specific categories
  if (
    lower.includes("gaji") ||
    lower.includes("salary") ||
    lower.includes("payroll") ||
    lower.includes("upah") ||
    lower.includes("wage")
  ) {
    return { tone: "ocean", kind: "salary" };
  }

  if (
    lower.includes("bisnis") ||
    lower.includes("freelance") ||
    lower.includes("client") ||
    lower.includes("proyek") ||
    lower.includes("project") ||
    lower.includes("usaha") ||
    lower.includes("business") ||
    lower.includes("side")
  ) {
    return { tone: "ocean", kind: "freelance" };
  }

  if (
    lower.includes("sewa & properti") ||
    lower.includes("rental") ||
    lower.includes("properti") ||
    lower.includes("property")
  ) {
    return { tone: "indigo", kind: "rental" };
  }

  if (
    lower.includes("refund") ||
    lower.includes("cashback") ||
    lower.includes("reimburse")
  ) {
    return { tone: "slate", kind: "cashback" };
  }

  if (
    lower.includes("komisi") ||
    lower.includes("afiliasi") ||
    lower.includes("commission") ||
    lower.includes("affiliate") ||
    lower.includes("referral")
  ) {
    return { tone: "indigo", kind: "commission" };
  }

  if (
    lower.includes("uang saku") ||
    lower.includes("allowance") ||
    lower.includes("stipend") ||
    lower.includes("pocket")
  ) {
    return { tone: "ocean", kind: "allowance" };
  }

  if (
    lower.includes("hadiah") ||
    lower.includes("pemberian") ||
    lower.includes("gift") ||
    lower.includes("angpao")
  ) {
    return { tone: "rose", kind: "gift" };
  }

  if (
    lower.includes("bonus") ||
    lower.includes("thr") ||
    lower.includes("reward")
  ) {
    return { tone: "amber", kind: "bonus" };
  }

  if (
    lower.includes("investasi") ||
    lower.includes("investment") ||
    lower.includes("dividen") ||
    lower.includes("dividend") ||
    lower.includes("saham") ||
    lower.includes("stock") ||
    lower.includes("crypto") ||
    lower.includes("reksadana") ||
    lower.includes("profit") ||
    lower.includes("yield")
  ) {
    return { tone: "ocean", kind: "investment" };
  }

  if (
    lower.includes("trading") ||
    lower.includes("forex") ||
    lower.includes("futures") ||
    lower.includes("scalping") ||
    lower.includes("pemasukan lainnya")
  ) {
    return { tone: "ocean", kind: "trading" };
  }

  if (lower.includes("other income")) {
    return { tone: "slate", kind: "other_income" };
  }

  // Expense-specific categories
  if (
    type === "debt_payment" ||
    lower.includes("hutang") ||
    lower.includes("cicilan") ||
    lower.includes("kredit") ||
    lower.includes("debt") ||
    lower.includes("loan") ||
    lower.includes("credit") ||
    lower.includes("paylater")
  ) {
    return { tone: "rose", kind: "debt" };
  }

  if (
    lower.includes("jajan") ||
    lower.includes("kafe") ||
    lower.includes("cafe") ||
    lower.includes("coffee") ||
    lower.includes("kopi") ||
    lower.includes("dining") ||
    lower.includes("resto") ||
    lower.includes("restaurant") ||
    lower.includes("snack")
  ) {
    return { tone: "amber", kind: "cafe" };
  }

  if (
    lower.includes("makan") ||
    lower.includes("dapur") ||
    lower.includes("food") ||
    lower.includes("grocer") ||
    lower.includes("market")
  ) {
    return { tone: "amber", kind: "groceries" };
  }

  if (
    lower.includes("transport") ||
    lower.includes("bensin") ||
    lower.includes("ojol") ||
    lower.includes("kendaraan") ||
    lower.includes("fuel") ||
    lower.includes("commute") ||
    lower.includes("parkir") ||
    lower.includes("parking") ||
    lower.includes("travel")
  ) {
    return { tone: "ocean", kind: "transport" };
  }

  if (
    lower.includes("langganan") ||
    lower.includes("subscription") ||
    lower.includes("digital") ||
    lower.includes("netflix") ||
    lower.includes("spotify") ||
    lower.includes("youtube") ||
    lower.includes("saas")
  ) {
    return { tone: "indigo", kind: "subscription" };
  }

  if (
    lower.includes("listrik") ||
    lower.includes("internet") ||
    lower.includes("air") ||
    lower.includes("tagihan") ||
    lower.includes("bill") ||
    lower.includes("utility") ||
    lower.includes("utilities") ||
    lower.includes("wifi") ||
    lower.includes("pulsa")
  ) {
    return { tone: "indigo", kind: "utilities" };
  }

  if (
    lower.includes("tinggal") ||
    lower.includes("kos") ||
    lower.includes("kpr") ||
    lower.includes("rumah") ||
    lower.includes("rent") ||
    lower.includes("home") ||
    lower.includes("housing") ||
    lower.includes("mortgage") ||
    lower.includes("sewa")
  ) {
    return { tone: "indigo", kind: "housing" };
  }

  if (
    lower.includes("kesehatan") ||
    lower.includes("obat") ||
    lower.includes("dokter") ||
    lower.includes("health") ||
    lower.includes("medical") ||
    lower.includes("gym") ||
    lower.includes("sport") ||
    lower.includes("skincare")
  ) {
    return { tone: "rose", kind: "health" };
  }

  if (
    lower.includes("pendidikan") ||
    lower.includes("keluarga") ||
    lower.includes("education") ||
    lower.includes("course") ||
    lower.includes("kursus") ||
    lower.includes("school") ||
    lower.includes("kuliah") ||
    lower.includes("book") ||
    lower.includes("buku")
  ) {
    return { tone: "indigo", kind: "education" };
  }

  if (
    lower.includes("hiburan") ||
    lower.includes("entertainment") ||
    lower.includes("movie") ||
    lower.includes("bioskop") ||
    lower.includes("game") ||
    lower.includes("concert") ||
    lower.includes("konser") ||
    lower.includes("hobby") ||
    lower.includes("hobi")
  ) {
    return { tone: "rose", kind: "entertainment" };
  }

  if (
    lower.includes("belanja") ||
    lower.includes("pribadi") ||
    lower.includes("shop") ||
    lower.includes("fashion") ||
    lower.includes("gadget")
  ) {
    return { tone: "slate", kind: "shopping" };
  }

  if (
    lower.includes("biaya admin") ||
    lower.includes("admin bank") ||
    lower.includes("fee") ||
    lower.includes("tax") ||
    lower.includes("pajak")
  ) {
    return { tone: "slate", kind: "bank_fee" };
  }

  if (
    lower.includes("donasi") ||
    lower.includes("sosial") ||
    lower.includes("zakat") ||
    lower.includes("sedekah") ||
    lower.includes("charity") ||
    lower.includes("infaq")
  ) {
    return { tone: "slate", kind: "charity" };
  }

  if (type === "income" || lower.includes("income") || lower.includes("pemasukan")) {
    return { tone: "ocean", kind: "income" };
  }

  return { tone: "slate", kind: "other" };
}

export function resolveCategoryChartColor(
  name: string,
  theme: "light" | "dark",
  shadeIndex = 0,
  type?: string
): string {
  const { tone } = resolveCategoryMeta(name, type);
  const ramp = theme === "dark" ? TONE_PALETTES[tone].chartDark : TONE_PALETTES[tone].chartLight;
  return ramp[shadeIndex % ramp.length];
}

function Glyph({ kind, ...props }: { kind: CategoryIconKind } & SVGProps<SVGSVGElement>) {
  switch (kind) {
    case "salary":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
          <circle cx="12" cy="12" r="2.75" />
          <path d="M6 12h.01M18 12h.01" strokeWidth={2.4} />
        </svg>
      );
    case "freelance":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <rect x="3" y="7.5" width="18" height="12.5" rx="2.5" />
          <path d="M8.5 7.5V5.8A1.8 1.8 0 0110.3 4h3.4a1.8 1.8 0 011.8 1.8v1.7" />
          <path d="M3 12.5h18" />
        </svg>
      );
    case "bonus":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M8 4h8v5a4 4 0 01-8 0V4z" />
          <path d="M8 6H5.5A1.5 1.5 0 004 7.5v.5a3 3 0 003 3h1" />
          <path d="M16 6h2.5A1.5 1.5 0 0120 7.5v.5a3 3 0 01-3 3h-1" />
          <path d="M12 13v4M8.5 20h7M10 17h4" />
        </svg>
      );
    case "gift":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <rect x="3.5" y="8.5" width="17" height="4" rx="1.2" />
          <path d="M5.5 12.5V19a1.5 1.5 0 001.5 1.5h10a1.5 1.5 0 001.5-1.5v-6.5" />
          <path d="M12 8.5v12" />
          <path d="M12 8.5H9a2 2 0 110-4c2 0 3 4 3 4zM12 8.5h3a2 2 0 100-4c-2 0-3 4-3 4z" />
        </svg>
      );
    case "rental":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <circle cx="8.5" cy="14.5" r="4" />
          <path d="M11.5 11.5L19.5 3.5" />
          <path d="M16.5 6.5l2.5 2.5" />
          <path d="M14 9l2 2" />
        </svg>
      );
    case "commission":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M9 15l6-6" />
          <circle cx="9.2" cy="9.2" r="0.9" fill="currentColor" />
          <circle cx="14.8" cy="14.8" r="0.9" fill="currentColor" />
        </svg>
      );
    case "allowance":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M4 7.5A2.5 2.5 0 016.5 5h11A2.5 2.5 0 0120 7.5v9a2.5 2.5 0 01-2.5 2.5h-11A2.5 2.5 0 014 16.5v-9z" />
          <path d="M15 12h5" />
          <circle cx="15.5" cy="12" r="1" fill="currentColor" />
        </svg>
      );
    case "investment":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.95} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M3.5 17.5l5.5-5.5 4 3.5 7.5-8" />
          <path d="M15.5 7.5h5v5" />
        </svg>
      );
    case "trading":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M7.5 4.5v3M7.5 15.5v4" />
          <rect x="5" y="7.5" width="5" height="8" rx="1.2" />
          <path d="M16.5 4v2.5M16.5 13.5v6" />
          <rect x="14" y="6.5" width="5" height="7" rx="1.2" />
        </svg>
      );
    case "cashback":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M4.5 11.5a7.5 7.5 0 0112.9-5.2L19.5 8.5" />
          <path d="M19.5 4.5v4h-4" />
          <path d="M19.5 12.5a7.5 7.5 0 01-12.9 5.2L4.5 15.5" />
          <path d="M4.5 19.5v-4h4" />
        </svg>
      );
    case "other_income":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <ellipse cx="12" cy="7" rx="7" ry="3" />
          <path d="M5 7v5c0 1.66 3.13 3 7 3s7-1.34 7-3V7" />
          <path d="M5 12v5c0 1.66 3.13 3 7 3s7-1.34 7-3v-5" />
        </svg>
      );
    case "income":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M12 19V5" />
          <path d="M6.5 10.5L12 5l5.5 5.5" />
        </svg>
      );
    case "groceries":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M6 3v7a3 3 0 003 3v8" />
          <path d="M9 3v6" />
          <path d="M16 3v18" />
          <path d="M16 3c2 1 3 3.5 3 6.5S18 14 16 14" />
        </svg>
      );
    case "cafe":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M4.5 9.5h11v6a4.5 4.5 0 01-4.5 4.5H9a4.5 4.5 0 01-4.5-4.5v-6z" />
          <path d="M15.5 10.5h2a2.5 2.5 0 010 5h-2" />
          <path d="M8 5.5c0-1 .8-1.5.8-2.5M12 5.5c0-1 .8-1.5.8-2.5" />
        </svg>
      );
    case "transport":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M5 14l1.5-5A2 2 0 018.4 7.5h7.2a2 2 0 011.9 1.5L19 14" />
          <rect x="3.5" y="14" width="17" height="4.5" rx="1.5" />
          <circle cx="7.5" cy="18.5" r="1.3" />
          <circle cx="16.5" cy="18.5" r="1.3" />
        </svg>
      );
    case "housing":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M3.5 10.5L12 3.5l8.5 7" />
          <path d="M6 9.5V20h12V9.5" />
        </svg>
      );
    case "utilities":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M13 3L5.5 13.5H12L11 21l7.5-10.5H12L13 3z" />
        </svg>
      );
    case "subscription":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="M10 9.5l5 2.5-5 2.5v-5z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "health":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M12 20s-7-4.5-7-9.8A4.2 4.2 0 0112 7a4.2 4.2 0 017 3.2c0 5.3-7 9.8-7 9.8z" />
        </svg>
      );
    case "education":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M2.5 9.5L12 5l9.5 4.5L12 14 2.5 9.5z" />
          <path d="M6.5 11.5V16c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8v-4.5" />
          <path d="M20.5 10.5v5" />
        </svg>
      );
    case "debt":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <rect x="3" y="6" width="18" height="12" rx="2.5" />
          <path d="M3 10.5h18" />
          <path d="M7.5 14.5h3.5" />
        </svg>
      );
    case "entertainment":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M4 7.5A1.5 1.5 0 015.5 6h13A1.5 1.5 0 0120 7.5V10a2 2 0 000 4v2.5a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 16.5V14a2 2 0 000-4V7.5z" />
          <path d="M10 6v12" strokeDasharray="2 2.5" />
        </svg>
      );
    case "shopping":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M6 8h12l-1 12H7L6 8z" />
          <path d="M9 8V6.5a3 3 0 016 0V8" />
        </svg>
      );
    case "bank_fee":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M6 3.5h12v17l-2.5-1.7-2.5 1.7-2.5-1.7-2.5 1.7-2-1.7v-15.3z" />
          <path d="M9.5 14.5l5-5" />
          <circle cx="9.8" cy="9.8" r="0.8" fill="currentColor" />
          <circle cx="14.2" cy="14.2" r="0.8" fill="currentColor" />
        </svg>
      );
    case "charity":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M12 12.5s-4-2.5-4-5.2a2.4 2.4 0 014-1.8 2.4 2.4 0 014 1.8c0 2.7-4 5.2-4 5.2z" />
          <path d="M4.5 15.5l3.5-1.5 4 1.5 5.5-2a1.5 1.5 0 011.6 2.4L14 19.2a3.5 3.5 0 01-2.6.5l-6.9-1.4" />
        </svg>
      );
    case "transfer":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M4.5 8.5h14.5" />
          <path d="M15 5l4 3.5-4 3.5" />
          <path d="M19.5 15.5H5" />
          <path d="M9 12l-4 3.5 4 3.5" />
        </svg>
      );
    case "saving":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M12 3.5l7 3.2V12c0 4.2-2.8 7.4-7 8.5-4.2-1.1-7-4.3-7-8.5V6.7l7-3.2z" />
          <path d="M9.2 12.2l2 2 3.8-4" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M12.2 4H6.5A2.5 2.5 0 004 6.5v5.7a2.5 2.5 0 00.73 1.77l6.5 6.5a2.5 2.5 0 003.54 0l4.7-4.7a2.5 2.5 0 000-3.54l-6.5-6.5A2.5 2.5 0 0012.2 4z" />
          <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      );
  }
}

export function CategoryAvatar({
  name,
  type,
  icon,
  size = "md",
  neutral = false,
}: {
  name: string;
  type?: string;
  icon?: string | null;
  size?: "xs" | "sm" | "md";
  /** One quiet circle colour, for long lists where a colour per category is noise. */
  neutral?: boolean;
}) {
  const { theme } = useAppPreferences();
  const { tone, kind } = resolveCategoryMeta(name, type);
  const palette = TONE_PALETTES[tone];
  const isDark = theme === "dark";
  const boxClass =
    size === "xs"
      ? "h-7 w-7 rounded-[8px]"
      : size === "sm"
        ? "h-10 w-10 rounded-full"
        : "h-11 w-11 rounded-full";
  const iconSize = size === "xs" ? 14 : size === "sm" ? 17 : 19;
  const isSystemFlow = type === "transfer" || type === "saving_contribution";
  const emoji = isSystemFlow ? "" : getCategoryIcon(name, icon, type);
  const emojiTextClass =
    size === "xs"
      ? "text-base leading-[1.2]"
      : size === "sm"
        ? "text-xl leading-[1.2]"
        : "text-xl leading-[1.2]";

  return (
    <span
      className={`${boxClass} shrink-0 inline-flex items-center justify-center`}
      style={
        neutral
          ? { backgroundColor: "var(--bg-subtle)", color: "var(--text-secondary)" }
          : {
              backgroundColor: isDark ? palette.bgDark : palette.bgLight,
              color: isDark ? palette.fgDark : palette.fgLight,
            }
      }
      aria-hidden="true"
    >
      {emoji ? (
        <span className={`select-none ${emojiTextClass}`} role="img" aria-hidden="true">
          {emoji}
        </span>
      ) : (
        <Glyph kind={kind} width={iconSize} height={iconSize} />
      )}
    </span>
  );
}

export function CategoryEmojiIcon({
  name,
  type,
  icon,
  size = "md",
}: {
  name: string;
  type?: string;
  icon?: string | null;
  size?: "sm" | "md";
}) {
  const emoji = getCategoryIcon(name, icon, type);
  return (
    <span
      className={`shrink-0 inline-flex items-center justify-center select-none ${
        size === "sm" ? "h-6 w-6 text-base leading-[1.2]" : "h-7 w-7 text-xl leading-[1.2]"
      }`}
      aria-hidden="true"
    >
      {emoji}
    </span>
  );
}

export function BankMonogramBadge({
  bankName,
  color = "#023E8A",
  size = "md",
}: {
  bankName: string;
  color?: string;
  size?: "xs" | "sm" | "md" | "lg";
}) {
  return <BankLogoMark bankName={bankName} fallbackColor={color} size={size} />;
}
