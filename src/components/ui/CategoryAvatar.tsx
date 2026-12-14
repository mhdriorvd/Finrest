"use client";

import type { SVGProps } from "react";
import { BankLogoMark } from "./BankLogos";

interface CategoryVisual {
  bgLight: string;
  fgLight: string;
  label: string;
  kind: "income" | "food" | "home" | "transport" | "bill" | "health" | "debt" | "shopping" | "transfer" | "saving" | "general";
}

function resolveCategoryVisual(name: string, type?: string): CategoryVisual {
  const lower = name.toLowerCase();
  if (type === "transfer") {
    return { bgLight: "#EBF6FF", fgLight: "#0369A1", label: "Transfer", kind: "transfer" };
  }
  if (type === "saving_contribution" || lower.includes("darurat") || lower.includes("tabung") || lower.includes("saving") || lower.includes("emergency") || lower.includes("dp ")) {
    return { bgLight: "#E3F6FC", fgLight: "#023E8A", label: "Savings", kind: "saving" };
  }
  if (type === "income" || lower.includes("gaji") || lower.includes("salary") || lower.includes("bonus") || lower.includes("freelance") || lower.includes("bisnis") || lower.includes("income")) {
    return { bgLight: "#E3F6FC", fgLight: "#006BA6", label: "Income", kind: "income" };
  }
  if (type === "debt_payment" || lower.includes("hutang") || lower.includes("cicilan") || lower.includes("kredit") || lower.includes("debt") || lower.includes("loan") || lower.includes("credit") || lower.includes("paylater")) {
    return { bgLight: "#FEF2F2", fgLight: "#B91C1C", label: "Debt", kind: "debt" };
  }
  if (lower.includes("makan") || lower.includes("jajan") || lower.includes("kafe") || lower.includes("dapur") || lower.includes("food") || lower.includes("grocer") || lower.includes("dining") || lower.includes("coffee")) {
    return { bgLight: "#FFF1EB", fgLight: "#C2410C", label: "Food", kind: "food" };
  }
  if (lower.includes("transport") || lower.includes("bensin") || lower.includes("ojol") || lower.includes("kendaraan") || lower.includes("fuel") || lower.includes("commute")) {
    return { bgLight: "#EBF6FF", fgLight: "#0369A1", label: "Transport", kind: "transport" };
  }
  if (lower.includes("listrik") || lower.includes("internet") || lower.includes("air") || lower.includes("tagihan") || lower.includes("langganan") || lower.includes("bill") || lower.includes("utility") || lower.includes("subscription")) {
    return { bgLight: "#EEF2FF", fgLight: "#4338CA", label: "Bills", kind: "bill" };
  }
  if (lower.includes("tinggal") || lower.includes("kos") || lower.includes("kpr") || lower.includes("rumah") || lower.includes("rent") || lower.includes("home") || lower.includes("mortgage")) {
    return { bgLight: "#EEF2FF", fgLight: "#4338CA", label: "Housing", kind: "home" };
  }
  if (lower.includes("kesehatan") || lower.includes("obat") || lower.includes("dokter") || lower.includes("health") || lower.includes("medical")) {
    return { bgLight: "#FFF0F3", fgLight: "#BE123C", label: "Health", kind: "health" };
  }
  if (lower.includes("belanja") || lower.includes("hiburan") || lower.includes("pribadi") || lower.includes("shop") || lower.includes("entertainment")) {
    return { bgLight: "#F5EEFF", fgLight: "#7E22CE", label: "Shopping", kind: "shopping" };
  }
  return { bgLight: "#EBF4FA", fgLight: "#023E8A", label: "Cash", kind: "general" };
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
  const vis = resolveCategoryVisual(name, type);
  const boxClass =
    size === "xs"
      ? "h-6 w-6 rounded-[7px]"
      : size === "sm"
        ? "h-10 w-10 rounded-[14px]"
        : "h-11 w-11 rounded-[15px]";
  const iconSize = size === "xs" ? 13 : size === "sm" ? 18 : 20;

  return (
    <span
      className={`${boxClass} shrink-0 inline-flex items-center justify-center`}
      style={{ backgroundColor: vis.bgLight, color: vis.fgLight }}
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
