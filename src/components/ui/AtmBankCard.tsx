"use client";

import { useState, type ReactNode } from "react";
import { maskAccountNumber } from "@/src/lib/format/currency";
import { AnimatedIDR } from "@/src/components/motion/GsapPrimitives";
import { GlareHover } from "@/src/components/reactbits";
import { BankLogoMark, matchBankBrand } from "@/src/components/ui/BankLogos";
import { CheckIcon, CopyIcon, EyeIcon, EyeOffIcon } from "@/src/components/ui/Icons";

export interface AtmCardTheme {
  gradient: string;
  glareColor: string;
  accentDot: string;
}

const BANK_CARD_THEMES: Array<{ match: RegExp; theme: AtmCardTheme }> = [
  {
    match: /\bbca\b|mybca/i,
    theme: {
      gradient: "linear-gradient(135deg, #071A42 0%, #0D3580 54%, #1A56C4 100%)",
      glareColor: "#93C5FD",
      accentDot: "#60A5FA",
    },
  },
  {
    match: /mandiri|livin/i,
    theme: {
      gradient: "linear-gradient(135deg, #091B3A 0%, #0F2E60 56%, #1D4A8A 100%)",
      glareColor: "#FDE68A",
      accentDot: "#FBBF24",
    },
  },
  {
    match: /\bbni\b|wondr/i,
    theme: {
      gradient: "linear-gradient(135deg, #0A2E36 0%, #0F4C5C 55%, #1E6D7C 100%)",
      glareColor: "#FDBA74",
      accentDot: "#FB923C",
    },
  },
  {
    match: /\bbri\b|brimo/i,
    theme: {
      gradient: "linear-gradient(135deg, #072047 0%, #0D3B82 55%, #1D5BBF 100%)",
      glareColor: "#93C5FD",
      accentDot: "#38BDF8",
    },
  },
  {
    match: /jago/i,
    theme: {
      gradient: "linear-gradient(135deg, #1E1610 0%, #522910 52%, #B45309 100%)",
      glareColor: "#FDE68A",
      accentDot: "#FBBF24",
    },
  },
  {
    match: /seabank|shopee/i,
    theme: {
      gradient: "linear-gradient(135deg, #431407 0%, #9A3412 54%, #EA580C 100%)",
      glareColor: "#FED7AA",
      accentDot: "#FDBA74",
    },
  },
  {
    match: /\bblu\b|bca digital/i,
    theme: {
      gradient: "linear-gradient(135deg, #082F49 0%, #0369A1 56%, #0EA5E9 100%)",
      glareColor: "#BAE6FD",
      accentDot: "#38BDF8",
    },
  },
  {
    match: /jenius|btpn|smbc/i,
    theme: {
      gradient: "linear-gradient(135deg, #003F66 0%, #0077A8 54%, #00A8E8 100%)",
      glareColor: "#90E0EF",
      accentDot: "#48CAE4",
    },
  },
  {
    match: /\bbsi\b|syariah/i,
    theme: {
      gradient: "linear-gradient(135deg, #063732 0%, #0B5E54 55%, #0F8A7B 100%)",
      glareColor: "#99F6E4",
      accentDot: "#2DD4BF",
    },
  },
  {
    match: /gopay|gojek/i,
    theme: {
      gradient: "linear-gradient(135deg, #082C4A 0%, #026AA7 55%, #00A8E8 100%)",
      glareColor: "#BAE6FD",
      accentDot: "#38BDF8",
    },
  },
  {
    match: /\bovo\b/i,
    theme: {
      gradient: "linear-gradient(135deg, #1E1142 0%, #3B1D80 56%, #5B2FC4 100%)",
      glareColor: "#DDD6FE",
      accentDot: "#A78BFA",
    },
  },
  {
    match: /\bdana\b/i,
    theme: {
      gradient: "linear-gradient(135deg, #062852 0%, #0B5BBF 56%, #118EEA 100%)",
      glareColor: "#BAE6FD",
      accentDot: "#38BDF8",
    },
  },
  {
    match: /cimb|octo|ocbc|hsbc|nobu|linkaja|sinarmas|bank dki|bank jakarta|jatim|banten|jambi|artha graha|victoria|brk/i,
    theme: {
      gradient: "linear-gradient(135deg, #3B0912 0%, #7F1D1D 56%, #B91C1C 100%)",
      glareColor: "#FECACA",
      accentDot: "#F87171",
    },
  },
  {
    match: /maybank|mega|allo|bnc|neo commerce|danamon|kb bank|bukopin|kb syariah/i,
    theme: {
      gradient: "linear-gradient(135deg, #1F1708 0%, #5C3A08 54%, #B45309 100%)",
      glareColor: "#FDE68A",
      accentDot: "#FBBF24",
    },
  },
  {
    match: /permata|smbc|superbank|hibank|bnp paribas|bank aceh|kalbar|bpd bali|bsn|bumi arta/i,
    theme: {
      gradient: "linear-gradient(135deg, #052E24 0%, #0B5C47 55%, #0F8A68 100%)",
      glareColor: "#A7F3D0",
      accentDot: "#34D399",
    },
  },
  {
    match: /aladin|saqu|muamalat|btpn syariah/i,
    theme: {
      gradient: "linear-gradient(135deg, #1D1042 0%, #3F1D85 55%, #6335C7 100%)",
      glareColor: "#DDD6FE",
      accentDot: "#A78BFA",
    },
  },
  {
    match: /btn|uob|panin|anz|standard chartered|krom|bank raya|bjb|jateng|sumut|bpd diy|bws|bank mas|bank ina|mestika|capital|mayapada|mnc|kaltimtara|kalsel|bengkulu/i,
    theme: {
      gradient: "linear-gradient(135deg, #062147 0%, #0D3E82 55%, #165DB8 100%)",
      glareColor: "#BAE6FD",
      accentDot: "#38BDF8",
    },
  },
];

const MASTER_NAVY_THEME: AtmCardTheme = {
  gradient: "linear-gradient(135deg, #023E8A 0%, #015A9B 54%, #0077B6 100%)",
  glareColor: "#90E0EF",
  accentDot: "#90E0EF",
};

export function resolveAtmCardTheme(bankName?: string, isMaster = false): AtmCardTheme {
  if (isMaster || !bankName) return MASTER_NAVY_THEME;
  for (const entry of BANK_CARD_THEMES) {
    if (entry.match.test(bankName)) return entry.theme;
  }
  const matched = matchBankBrand(bankName);
  if (matched?.brandColor) {
    return {
      gradient: `linear-gradient(135deg, #0B192C 0%, #162B47 48%, ${matched.brandColor} 100%)`,
      glareColor: "#E2E8F0",
      accentDot: matched.brandColor,
    };
  }
  return MASTER_NAVY_THEME;
}

function formatGroupedAccountNumber(raw: string, privacyMode: boolean): string {
  const cleaned = raw.trim();
  if (!cleaned) return "•••• •••• ••••";
  if (privacyMode) {
    return maskAccountNumber(cleaned, true);
  }
  const digitsOnly = cleaned.replace(/\s+/g, "");
  if (/^\d{8,}$/.test(digitsOnly)) {
    return digitsOnly.replace(/(.{4})(?=.)/g, "$1 ");
  }
  return cleaned;
}

function EmvChipSvg({ compact = false }: { compact?: boolean }) {
  return (
    <svg
      width={compact ? 34 : 42}
      height={compact ? 25 : 31}
      viewBox="0 0 42 31"
      fill="none"
      aria-hidden="true"
      className="shrink-0 drop-shadow-sm"
    >
      <defs>
        <linearGradient id="finrestChipMetal" x1="0" y1="0" x2="42" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5E1A4" />
          <stop offset="48%" stopColor="#D7B263" />
          <stop offset="100%" stopColor="#F0D78C" />
        </linearGradient>
      </defs>
      <rect x="0.75" y="0.75" width="40.5" height="29.5" rx="6" fill="url(#finrestChipMetal)" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
      <path d="M14 1v29M28 1v29M1 11h13M28 11h13M1 20h13M28 20h13M14 15.5h14" stroke="rgba(90,62,14,0.48)" strokeWidth="1.1" />
      <rect x="16" y="10.5" width="10" height="10" rx="2.5" fill="none" stroke="rgba(90,62,14,0.42)" strokeWidth="1" />
    </svg>
  );
}

function ContactlessSvg() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="text-white/65 shrink-0">
      <path d="M8.5 8.5a5 5 0 0 1 0 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M15.5 3.5a12 12 0 0 1 0 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export interface AtmBankCardProps {
  title: string;
  subtitle?: string;
  bankName?: string;
  accountNumber?: string;
  holderName?: string;
  balance: number;
  balanceLabel?: string;
  badge?: string;
  secondaryPill?: string;
  isMaster?: boolean;
  isArchived?: boolean;
  privacyMode?: boolean;
  onTogglePrivacy?: () => void;
  variant?: "hero" | "compact";
  footerExtra?: ReactNode;
  topRightExtra?: ReactNode;
  className?: string;
}

export function AtmBankCard({
  title,
  subtitle,
  bankName,
  accountNumber = "",
  holderName,
  balance,
  balanceLabel = "Balance",
  badge,
  secondaryPill,
  isMaster = false,
  isArchived = false,
  privacyMode = false,
  onTogglePrivacy,
  variant = "compact",
  footerExtra,
  topRightExtra,
  className = "",
}: AtmBankCardProps) {
  const [copied, setCopied] = useState(false);
  const cardTheme = resolveAtmCardTheme(bankName, isMaster);
  const isHero = variant === "hero";
  // A balance in the billions needs the room the chip drawing takes on a phone.
  const isLongBalance = Math.abs(balance) >= 1_000_000_000;

  async function handleCopy() {
    if (!accountNumber.trim()) return;
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  const sizeClasses = isMaster
    ? "min-h-[268px] sm:min-h-[284px] p-5 sm:p-7"
    : isHero
      ? "h-[216px] sm:h-[224px] p-5 sm:p-6"
      : "h-[216px] sm:h-[224px] p-5";

  return (
    <GlareHover
      className={`w-full rounded-[24px] text-white border border-white/12 ${sizeClasses} ${className}`}
      glareColor={cardTheme.glareColor}
      glareOpacity={0.2}
      variant="sheen"
      mode="hover"
      transitionDuration={750}
      style={{
        background: cardTheme.gradient,
        boxShadow: isHero
          ? "0 22px 44px -18px rgba(7, 19, 38, 0.55)"
          : "0 14px 30px -16px rgba(7, 19, 38, 0.42)",
        opacity: isArchived ? 0.68 : 1,
      }}
    >
      {/* Subtle geometric ATM background arcs */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 240"
        fill="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16]"
        preserveAspectRatio="xMaxYMin slice"
      >
        <circle cx="355" cy="40" r="135" stroke="white" strokeWidth="1" />
        <circle cx="355" cy="40" r="95" stroke="white" strokeWidth="1" />
        <circle cx="60" cy="230" r="110" fill={cardTheme.accentDot} fillOpacity="0.28" />
      </svg>

      <div className={`relative z-10 flex h-full flex-col justify-between ${isMaster ? "gap-5" : "gap-3"}`}>
        {/* Card Header: Bank Brand + Chip + Contactless / Controls */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {isMaster ? (
              <span
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 font-bold text-base leading-[1.2] tracking-tight"
                aria-hidden="true"
              >
                F
              </span>
            ) : bankName ? (
              <div className="shrink-0 drop-shadow-sm">
                <BankLogoMark bankName={bankName} size="sm" />
              </div>
            ) : null}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-base font-bold leading-[1.2] truncate text-white">
                  {title}
                </p>
                {badge && isHero && (
                  <span className="shrink-0 rounded-full bg-white/14 border border-white/16 px-2.5 py-0.5 text-xs font-bold leading-[1.2] text-white/95 max-[359px]:hidden">
                    {badge}
                  </span>
                )}
              </div>
              {subtitle && (
                <p className="text-xs font-normal leading-[1.5] text-white/80 truncate mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {secondaryPill && (
              <span className="hidden sm:inline-flex rounded-full bg-white/12 border border-white/16 px-2.5 py-1 text-xs font-bold leading-[1.2] text-white/90">
                {secondaryPill}
              </span>
            )}
            {onTogglePrivacy && (
              <button
                type="button"
                onClick={onTogglePrivacy}
                aria-label={privacyMode ? "Show balance" : "Hide balance"}
                className="hero-glass-btn tap-target inline-flex h-9 w-9 items-center justify-center rounded-full"
              >
                {privacyMode ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
              </button>
            )}
            {topRightExtra}
            {!onTogglePrivacy && !topRightExtra && <ContactlessSvg />}
          </div>
        </div>

        {/* Middle: EMV Chip + Main Balance */}
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.08em] font-normal leading-[1.5] text-white/75">
              {balanceLabel}
            </p>
            <div
              className={`mt-1 whitespace-nowrap font-bold tabular-nums-idr tracking-tight leading-[1.2] text-white ${
                isHero
                  ? isLongBalance
                    ? "text-[1.375rem] sm:text-[length:var(--type-title)]"
                    : "text-[length:var(--type-title)]"
                  : "text-xl"
              }`}
            >
              <AnimatedIDR value={balance} privacyMode={privacyMode} />
            </div>
          </div>
          <div
            className={`shrink-0 flex-col items-end gap-1.5 ${
              isLongBalance ? "hidden sm:flex" : "hidden min-[360px]:flex"
            }`}
          >
            {/* The badge sits here, so the account name keeps the full row. */}
            {badge && !isHero && (
              <span className="whitespace-nowrap rounded-full bg-white/14 border border-white/16 px-2.5 py-0.5 text-xs font-bold leading-[1.2] text-white/95">
                {badge}
              </span>
            )}
            <span className="flex items-center gap-2">
              <EmvChipSvg compact={!isHero} />
              {isHero && <ContactlessSvg />}
            </span>
          </div>
        </div>

        {/* Bottom: Card/Account Number + Copy + Holder/Network */}
        <div className="pt-3 border-t border-white/12 flex flex-nowrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono-account text-xs font-normal leading-[1.5] tracking-[0.08em] text-white/90 truncate">
              {accountNumber
                ? formatGroupedAccountNumber(accountNumber, privacyMode)
                : isMaster
                  ? "FINREST · ALL ACCOUNTS"
                  : "CASH WALLET"}
            </span>
            {accountNumber.trim() && (
              <button
                type="button"
                onClick={handleCopy}
                aria-label={`Copy account number for ${title}`}
                className="tap-target shrink-0 inline-flex items-center gap-1 rounded-full bg-white/14 hover:bg-white/24 border border-white/16 px-2.5 py-1 text-xs font-bold leading-[1.2] text-white transition-colors"
              >
                {copied ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {holderName && (
              <span className="hidden sm:inline-block text-xs font-normal leading-[1.5] uppercase tracking-wider text-white/80 truncate max-w-[96px]">
                {holderName}
              </span>
            )}
            {/* Dual overlapping fintech emblem */}
            <span className="inline-flex items-center" aria-hidden="true">
              <span className="h-5 w-5 rounded-full bg-white/30" />
              <span className="-ml-2 h-5 w-5 rounded-full border border-white/40" style={{ backgroundColor: cardTheme.accentDot, opacity: 0.78 }} />
            </span>
          </div>
        </div>

        {footerExtra && (
          <div className="pt-1 border-t border-white/10">{footerExtra}</div>
        )}
      </div>
    </GlareHover>
  );
}
