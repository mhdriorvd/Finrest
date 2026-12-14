"use client";

import type { AccountRole } from "@/src/modules/accounts/repository";

export type BankBrandId =
  | "bca"
  | "mandiri"
  | "bri"
  | "bni"
  | "bsi"
  | "cimb"
  | "permata"
  | "danamon"
  | "btn"
  | "jago"
  | "seabank"
  | "blu"
  | "jenius"
  | "allo"
  | "superbank"
  | "gopay"
  | "ovo"
  | "dana"
  | "shopeepay"
  | "linkaja"
  | "qris"
  | "tunai";

export interface BankCatalogEntry {
  id: BankBrandId;
  name: string;
  shortLabel: string;
  group: "bank" | "digital" | "ewallet";
  defaultRole: AccountRole;
  brandColor: string;
  matchers: readonly string[];
}

export const BANK_CATALOG: readonly BankCatalogEntry[] = [
  // Bank Konvensional & Syariah (9)
  {
    id: "bca",
    name: "BCA",
    shortLabel: "BCA",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#0066AE",
    matchers: ["bca", "bank central asia"],
  },
  {
    id: "mandiri",
    name: "Mandiri",
    shortLabel: "Mandiri",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#003D79",
    matchers: ["mandiri", "livin"],
  },
  {
    id: "bri",
    name: "BRI",
    shortLabel: "BRI",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#00529C",
    matchers: ["bri", "brimo", "bank rakyat"],
  },
  {
    id: "bni",
    name: "BNI",
    shortLabel: "BNI",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#006677",
    matchers: ["bni", "wondr", "bank negara"],
  },
  {
    id: "bsi",
    name: "BSI",
    shortLabel: "BSI",
    group: "bank",
    defaultRole: "savings",
    brandColor: "#00A39D",
    matchers: ["bsi", "syariah indonesia", "byond"],
  },
  {
    id: "cimb",
    name: "CIMB Niaga",
    shortLabel: "CIMB",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#790008",
    matchers: ["cimb", "niaga", "octo"],
  },
  {
    id: "permata",
    name: "Permata",
    shortLabel: "Permata",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#006B54",
    matchers: ["permata"],
  },
  {
    id: "danamon",
    name: "Danamon",
    shortLabel: "Danamon",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#D96B08",
    matchers: ["danamon"],
  },
  {
    id: "btn",
    name: "BTN",
    shortLabel: "BTN",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#005596",
    matchers: ["btn", "tabungan negara"],
  },

  // Bank Digital (6)
  {
    id: "jago",
    name: "Bank Jago",
    shortLabel: "Jago",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#5B2C82",
    matchers: ["jago"],
  },
  {
    id: "seabank",
    name: "SeaBank",
    shortLabel: "SeaBank",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#EA580C",
    matchers: ["seabank", "sea bank"],
  },
  {
    id: "blu",
    name: "Blu by BCA Digital",
    shortLabel: "blu",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#0099A8",
    matchers: ["blu", "bca digital"],
  },
  {
    id: "jenius",
    name: "Jenius",
    shortLabel: "Jenius",
    group: "digital",
    defaultRole: "operational",
    brandColor: "#0082C8",
    matchers: ["jenius", "btpn", "smbc"],
  },
  {
    id: "allo",
    name: "Allo Bank",
    shortLabel: "Allo",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#4B1D7F",
    matchers: ["allo"],
  },
  {
    id: "superbank",
    name: "Superbank",
    shortLabel: "Superbank",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#111827",
    matchers: ["superbank", "super bank"],
  },

  // E-Wallet & Pembayaran (7)
  {
    id: "gopay",
    name: "GoPay",
    shortLabel: "GoPay",
    group: "ewallet",
    defaultRole: "ewallet",
    brandColor: "#008BB0",
    matchers: ["gopay", "go-pay", "gojek"],
  },
  {
    id: "ovo",
    name: "OVO",
    shortLabel: "OVO",
    group: "ewallet",
    defaultRole: "ewallet",
    brandColor: "#4C3494",
    matchers: ["ovo"],
  },
  {
    id: "dana",
    name: "DANA",
    shortLabel: "DANA",
    group: "ewallet",
    defaultRole: "ewallet",
    brandColor: "#0E77CC",
    matchers: ["dana"],
  },
  {
    id: "shopeepay",
    name: "ShopeePay",
    shortLabel: "ShopeePay",
    group: "ewallet",
    defaultRole: "ewallet",
    brandColor: "#DC3B1E",
    matchers: ["shopeepay", "shopee pay", "spay"],
  },
  {
    id: "linkaja",
    name: "LinkAja",
    shortLabel: "LinkAja",
    group: "ewallet",
    defaultRole: "ewallet",
    brandColor: "#D91C22",
    matchers: ["linkaja", "link aja"],
  },
  {
    id: "qris",
    name: "QRIS",
    shortLabel: "QRIS",
    group: "ewallet",
    defaultRole: "ewallet",
    brandColor: "#C81E1E",
    matchers: ["qris", "qr"],
  },
  {
    id: "tunai",
    name: "Cash",
    shortLabel: "Cash",
    group: "ewallet",
    defaultRole: "cash",
    brandColor: "#023E8A",
    matchers: ["tunai", "cash", "dompet"],
  },
];

export function matchBankBrand(bankName: string): BankCatalogEntry | null {
  const lower = bankName.trim().toLowerCase();
  if (!lower) return null;
  // Prioritize specific Blu / BCA Digital before generic BCA match.
  if (lower.includes("blu") || lower.includes("bca digital")) {
    return BANK_CATALOG.find((b) => b.id === "blu") ?? null;
  }
  for (const entry of BANK_CATALOG) {
    if (entry.matchers.some((m) => lower === m || lower.includes(m))) {
      return entry;
    }
  }
  return null;
}

function BrandArtwork({ id }: { id: BankBrandId }) {
  switch (id) {
    case "bca":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#0066AE" />
          <path d="M29 7.5C32.2 10.2 33.4 14.5 31.8 18.2C28.8 14.4 27.6 10.6 29 7.5Z" fill="#60A5FA" fillOpacity="0.45" />
          <path d="M33.8 11.2C35.2 14.6 34.4 18.4 31.8 20.5C31.2 16.8 31.8 13.6 33.8 11.2Z" fill="#FFFFFF" fillOpacity="0.32" />
          <text
            x="20"
            y="24.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="12.5"
            fontWeight="800"
            fontStyle="italic"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            letterSpacing="-0.4"
          >
            BCA
          </text>
        </>
      );
    case "mandiri":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#003D79" />
          <path d="M5 13.5C13 9 22.5 16.5 35 10.5V15.5C22.5 21 13 13.5 5 18V13.5Z" fill="#FFB700" />
          <text
            x="20"
            y="29.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9.2"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            letterSpacing="-0.2"
          >
            mandiri
          </text>
        </>
      );
    case "bri":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#00529C" />
          <rect x="6" y="7" width="28" height="26" rx="7" fill="none" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1.5" />
          <text
            x="20"
            y="24.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="12.5"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            letterSpacing="0.4"
          >
            BRI
          </text>
        </>
      );
    case "bni":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#006677" />
          <path d="M25 0H40V15L25 0Z" fill="#F15A23" />
          <rect x="6" y="29" width="28" height="3.2" rx="1.6" fill="#F15A23" />
          <text
            x="20"
            y="24"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="12.5"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            letterSpacing="0.3"
          >
            BNI
          </text>
        </>
      );
    case "bsi":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#00A39D" />
          <path d="M30.5 7L31.7 10.3L35 11.5L31.7 12.7L30.5 16L29.3 12.7L26 11.5L29.3 10.3L30.5 7Z" fill="#F7941D" />
          <text
            x="19"
            y="26.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="12.5"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            letterSpacing="0.4"
          >
            BSI
          </text>
        </>
      );
    case "cimb":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#790008" />
          <path d="M12 10H23.5L28 15.5L23.5 21H12L16.5 15.5L12 10Z" fill="#EC1D25" />
          <text
            x="20"
            y="32.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9.2"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            letterSpacing="0.4"
          >
            CIMB
          </text>
        </>
      );
    case "permata":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#006B54" />
          <polygon points="20,7 28.5,14.5 20,23 11.5,14.5" fill="#8CC63F" />
          <polygon points="20,7 28.5,14.5 20,14.5" fill="#FFFFFF" fillOpacity="0.45" />
          <text
            x="20"
            y="33.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="7.6"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
          >
            Permata
          </text>
        </>
      );
    case "danamon":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#F58220" />
          <path d="M0 28C10 24 24 31 40 25V40H0V28Z" fill="#003B71" />
          <text
            x="20"
            y="21"
            textAnchor="middle"
            fill="#1C1003"
            fontSize="11"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
          >
            BDM
          </text>
        </>
      );
    case "btn":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#005596" />
          <path d="M12 14.5L20 8.5L28 14.5" stroke="#FFCB05" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16 14.5L20 11.5L24 14.5" stroke="#ED1C24" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <text
            x="20"
            y="29.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="11.5"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            letterSpacing="0.4"
          >
            BTN
          </text>
        </>
      );
    case "jago":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#FFBE00" />
          <path d="M13 28.5C16.2 31.8 23.8 31.8 27 28.5" stroke="#5B2C82" strokeWidth="2.8" strokeLinecap="round" />
          <text
            x="20"
            y="23"
            textAnchor="middle"
            fill="#2E1047"
            fontSize="11.5"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            letterSpacing="-0.3"
          >
            Jago
          </text>
        </>
      );
    case "seabank":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#FF6600" />
          <path d="M8 29C12.5 26 16.5 31.5 21 28.5C25.5 25.5 28.5 30.5 32.5 28" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
          <text
            x="20"
            y="21.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="11.5"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
          >
            Sea
          </text>
        </>
      );
    case "blu":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#00B9C6" />
          <circle cx="30.5" cy="11" r="3" fill="#FFFFFF" fillOpacity="0.45" />
          <text
            x="19.5"
            y="25.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="14"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            letterSpacing="-0.5"
          >
            blu
          </text>
        </>
      );
    case "jenius":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#009FE3" />
          <circle cx="28" cy="11.5" r="3.2" fill="#A3E635" />
          <path d="M22.5 13V24.5C22.5 28 20 30 16.5 30C14.3 30 12.6 29 11.8 27.4" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
        </>
      );
    case "allo":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#4B1D7F" />
          <circle cx="30" cy="11" r="4.5" fill="none" stroke="#EC4899" strokeWidth="2.5" />
          <text
            x="19.5"
            y="26.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="12"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
          >
            allo
          </text>
        </>
      );
    case "superbank":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#B6F500" />
          <path d="M25 11H16.5C13.8 11 12 12.6 12 14.8C12 17 13.8 18.4 16.8 19.2L23 20.8C26 21.6 28 23 28 25.4C28 27.9 25.8 29.5 22.8 29.5H14" stroke="#111827" strokeWidth="3.5" strokeLinecap="round" />
        </>
      );
    case "gopay":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#00AED6" />
          <rect x="9.5" y="12.5" width="21" height="15" rx="4.5" fill="#FFFFFF" />
          <circle cx="24" cy="20" r="2.6" fill="#00AED6" />
          <rect x="13" y="17.5" width="6.5" height="5" rx="1.5" fill="#00AED6" fillOpacity="0.28" />
        </>
      );
    case "ovo":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#4C3494" />
          <text
            x="20"
            y="24.8"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="13.2"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            letterSpacing="0.5"
          >
            OVO
          </text>
        </>
      );
    case "dana":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#118EEA" />
          <path d="M10.5 16.5C15 13 25 20 29.5 16.5V23.5C25 27 15 20 10.5 23.5V16.5Z" fill="#FFFFFF" />
        </>
      );
    case "shopeepay":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#EE4D2D" />
          <path d="M15.5 14V12.5C15.5 10 17.5 8.5 20 8.5C22.5 8.5 24.5 10 24.5 12.5V14" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="11" y="14" width="18" height="17" rx="4" fill="#FFFFFF" />
          <text
            x="20"
            y="26.5"
            textAnchor="middle"
            fill="#EE4D2D"
            fontSize="12"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
          >
            S
          </text>
        </>
      );
    case "linkaja":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#E82529" />
          <text
            x="20"
            y="19"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10.2"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
          >
            Link
          </text>
          <text
            x="20"
            y="29.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10.2"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
          >
            Aja!
          </text>
        </>
      );
    case "qris":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#FFFFFF" />
          <rect x="0.8" y="0.8" width="38.4" height="38.4" rx="11.2" fill="none" stroke="#E2E8F0" strokeWidth="1.6" />
          {/* Geometric QRIS finder squares */}
          <rect x="7" y="6.5" width="9" height="9" rx="1.8" fill="none" stroke="#111827" strokeWidth="2.2" />
          <rect x="10.2" y="9.7" width="2.6" height="2.6" fill="#DC2626" />
          <rect x="24" y="6.5" width="9" height="9" rx="1.8" fill="none" stroke="#111827" strokeWidth="2.2" />
          <rect x="27.2" y="9.7" width="2.6" height="2.6" fill="#111827" />
          <rect x="7" y="18.5" width="4.5" height="4.5" rx="1" fill="#DC2626" />
          <rect x="14.5" y="18.5" width="5" height="4.5" rx="1" fill="#111827" />
          <rect x="22.5" y="18.5" width="10.5" height="4.5" rx="1" fill="#DC2626" />
          <rect x="6" y="25.5" width="28" height="9.2" rx="3" fill="#111827" />
          <text
            x="20"
            y="32.4"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="7.6"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            letterSpacing="0.7"
          >
            QRIS
          </text>
        </>
      );
    case "tunai":
      return (
        <>
          <rect width="40" height="40" rx="12" fill="#023E8A" />
          <rect x="8.5" y="12.5" width="23" height="15" rx="3.2" fill="none" stroke="#FFFFFF" strokeWidth="2.2" />
          <circle cx="20" cy="20" r="3.4" fill="#FFFFFF" />
          <circle cx="12.5" cy="20" r="1.1" fill="#90E0EF" />
          <circle cx="27.5" cy="20" r="1.1" fill="#90E0EF" />
        </>
      );
  }
}

const SIZE_MAP = {
  xxs: 18,
  xs: 24,
  sm: 34,
  md: 40,
  lg: 44,
} as const;

export function BankLogoMark({
  bankName,
  fallbackColor = "#023E8A",
  size = "md",
}: {
  bankName: string;
  fallbackColor?: string;
  size?: keyof typeof SIZE_MAP;
}) {
  const px = SIZE_MAP[size];
  const matched = matchBankBrand(bankName);

  if (matched) {
    return (
      <svg
        width={px}
        height={px}
        viewBox="0 0 40 40"
        fill="none"
        className="shrink-0 select-none"
        aria-hidden="true"
      >
        <BrandArtwork id={matched.id} />
      </svg>
    );
  }

  const code = bankName
    .replace(/bank\s+/i, "")
    .trim()
    .slice(0, 3)
    .toUpperCase();

  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-[5px] font-extrabold tracking-tight text-white select-none"
      style={{
        width: px,
        height: px,
        backgroundColor: fallbackColor,
        fontSize: px <= 20 ? "8px" : "11px",
      }}
      aria-hidden="true"
    >
      {code || "BK"}
    </span>
  );
}

export function AccountInlineBadge({
  bankName,
  label,
}: {
  bankName: string;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 min-w-0">
      <BankLogoMark bankName={bankName} size="xxs" />
      <span className="truncate">{label}</span>
    </span>
  );
}

export function QrisChipBadge() {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-[6px] px-1.5 py-[1px] text-[10px] font-bold tracking-[0.04em] leading-snug"
      style={{
        backgroundColor: "var(--bg-subtle)",
        color: "var(--text-secondary)",
        border: "1px solid var(--border-subtle)",
      }}
    >
      <svg width="10" height="10" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <rect x="1.5" y="1.5" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.6" />
        <rect x="9.5" y="1.5" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.6" />
        <rect x="1.5" y="9.5" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.6" />
        <rect x="9.5" y="9.5" width="2.2" height="2.2" fill="currentColor" />
        <rect x="12.5" y="12.5" width="2.2" height="2.2" fill="currentColor" />
      </svg>
      <span>QRIS</span>
    </span>
  );
}
