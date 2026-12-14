"use client";

import type { SVGProps } from "react";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { BankLogoMark } from "./BankLogos";

interface CategoryVisual {
  bgLight: string;
  fgLight: string;
  bgDark: string;
  fgDark: string;
  label: string;
  kind: "income" | "food" | "home" | "transport" | "bill" | "health" | "debt" | "shopping" | "transfer" | "saving" | "general";
}

function resolveCategoryVisual(name: string, type?: string): CategoryVisual {
  const lower = name.toLowerCase();
  if (type === "transfer") {
    return {
      bgLight: "#E8F4FA",
      fgLight: "#006BA6",
      bgDark: "rgba(0, 150, 199, 0.16)",
      fgDark: "#90E0EF",
      label: "Transfer",
      kind: "transfer",
    };
  }
  if (type === "saving_contribution" || lower.includes("darurat") || lower.includes("tabung") || lower.includes("saving") || lower.includes("emergency") || lower.includes("dp ")) {
    return {
      bgLight: "#E5F3FB",
      fgLight: "#023E8A",
      bgDark: "rgba(0, 119, 182, 0.2)",
      fgDark: "#90E0EF",
      label: "Savings",
      kind: "saving",
    };
  }
  if (type === "income" || lower.includes("gaji") || lower.includes("salary") || lower.includes("bonus") || lower.includes("freelance") || lower.includes("bisnis") || lower.includes("income")) {
    return {
      bgLight: "#E4F5FB",
      fgLight: "#006BA6",
      bgDark: "rgba(0, 150, 199, 0.18)",
      fgDark: "#90E0EF",
      label: "Income",
      kind: "income",
    };
  }
  if (type === "debt_payment" || lower.includes("hutang") || lower.includes("cicilan") || lower.includes("kredit") || lower.includes("debt") || lower.includes("loan") || lower.includes("credit") || lower.includes("paylater")) {
    return {
      bgLight: "#FCEEEE",
      fgLight: "#B91C1C",
      bgDark: "rgba(248, 113, 113, 0.14)",
      fgDark: "#FCA5A5",
      label: "Debt",
      kind: "debt",
    };
  }
  if (lower.includes("makan") || lower.includes("jajan") || lower.includes("kafe") || lower.includes("dapur") || lower.includes("food") || lower.includes("grocer") || lower.includes("dining") || lower.includes("coffee")) {
    return {
      bgLight: "#FDF2EA",
      fgLight: "#B45309",
      bgDark: "rgba(251, 191, 36, 0.13)",
      fgDark: "#FCD34D",
      label: "Food",
      kind: "food",
    };
  }
  if (lower.includes("transport") || lower.includes("bensin") || lower.includes("ojol") || lower.includes("kendaraan") || lower.includes("fuel") || lower.includes("commute")) {
    return {
      bgLight: "#EAF3FA",
      fgLight: "#0369A1",
      bgDark: "rgba(56, 189, 248, 0.14)",
      fgDark: "#7DD3FC",
      label: "Transport",
      kind: "transport",
    };
  }
  if (lower.includes("listrik") || lower.includes("internet") || lower.includes("air") || lower.includes("tagihan") || lower.includes("langganan") || lower.includes("bill") || lower.includes("utility") || lower.includes("subscription")) {
    return {
      bgLight: "#EEF2F9",
      fgLight: "#334E7B",
      bgDark: "rgba(148, 163, 184, 0.15)",
      fgDark: "#CBD5E1",
      label: "Bills",
      kind: "bill",
    };
  }
  if (lower.includes("tinggal") || lower.includes("kos") || lower.includes("kpr") || lower.includes("rumah") || lower.includes("rent") || lower.includes("home") || lower.includes("mortgage")) {
    return {
      bgLight: "#EEF2F9",
      fgLight: "#1E3A6D",
      bgDark: "rgba(148, 163, 184, 0.15)",
      fgDark: "#CBD5E1",
      label: "Housing",
      kind: "home",
    };
  }
  if (lower.includes("kesehatan") || lower.includes("obat") || lower.includes("dokter") || lower.includes("health") || lower.includes("medical")) {
    return {
      bgLight: "#FBEFF2",
      fgLight: "#BE123C",
      bgDark: "rgba(251, 113, 133, 0.14)",
      fgDark: "#FDA4AF",
      label: "Health",
      kind: "health",
    };
  }
  if (lower.includes("belanja") || lower.includes("hiburan") || lower.includes("pribadi") || lower.includes("shop") || lower.includes("entertainment")) {
    return {
      bgLight: "#EEF1FA",
      fgLight: "#47558C",
      bgDark: "rgba(129, 140, 248, 0.15)",
      fgDark: "#C7D2FE",
      label: "Shopping",
      kind: "shopping",
    };
  }
  return {
    bgLight: "#EDF3F8",
    fgLight: "#2C4C70",
    bgDark: "rgba(144, 224, 239, 0.12)",
    fgDark: "#90B4CE",
    label: "Cash",
    kind: "general",
  };
}

function Glyph({ kind, ...props }: { kind: CategoryVisual["kind"] } & SVGProps<SVGSVGElement>) {
  switch (kind) {
    case "income":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M12 19V5" />
          <path d="M6.5 10.5L12 5l5.5 5.5" />
        </svg>
      );
    case "food":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M6 3v7a3 3 0 003 3v8" />
          <path d="M9 3v6" />
          <path d="M16 3v18" />
          <path d="M16 3c2 1 3 3.5 3 6.5S18 14 16 14" />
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
    case "home":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M3.5 10.5L12 3.5l8.5 7" />
          <path d="M6 9.5V20h12V9.5" />
        </svg>
      );
    case "bill":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M13 3L5.5 13.5H12L11 21l7.5-10.5H12L13 3z" />
        </svg>
      );
    case "health":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M12 20s-7-4.5-7-9.8A4.2 4.2 0 0112 7a4.2 4.2 0 017 3.2c0 5.3-7 9.8-7 9.8z" />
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
    case "shopping":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" {...props}>
          <path d="M6 8h12l-1 12H7L6 8z" />
          <path d="M9 8V6.5a3 3 0 016 0V8" />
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
          <circle cx="12" cy="12" r="7.5" />
          <path d="M12 8.5v7" />
          <path d="M8.5 12h7" />
        </svg>
      );
  }
}

export function CategoryAvatar({
  name,
  type,
  size = "md",
}: {
  name: string;
  type?: string;
  size?: "xs" | "sm" | "md";
}) {
  const { theme } = useAppPreferences();
  const vis = resolveCategoryVisual(name, type);
  const isDark = theme === "dark";
  const boxClass =
    size === "xs"
      ? "h-6 w-6 rounded-[7px]"
      : size === "sm"
        ? "h-10 w-10 rounded-full"
        : "h-11 w-11 rounded-full";
  const iconSize = size === "xs" ? 13 : size === "sm" ? 17 : 19;

  return (
    <span
      className={`${boxClass} shrink-0 inline-flex items-center justify-center`}
      style={{
        backgroundColor: isDark ? vis.bgDark : vis.bgLight,
        color: isDark ? vis.fgDark : vis.fgLight,
      }}
      aria-hidden="true"
    >
      <Glyph kind={vis.kind} width={iconSize} height={iconSize} />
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
