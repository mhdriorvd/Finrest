"use client";

import type { AccountRole } from "@/src/modules/accounts/repository";

export type BankBrandId =
  | "bca"
  | "mandiri"
  | "bri"
  | "bni"
  | "btn"
  | "bsi"
  | "cimb"
  | "danamon"
  | "permata"
  | "ocbc"
  | "maybank"
  | "mega"
  | "panin"
  | "btpn"
  | "smbc"
  | "muamalat"
  | "kb"
  | "sinarmas"
  | "uob"
  | "hsbc"
  | "sc"
  | "mayapada"
  | "mnc"
  | "arthagraha"
  | "nobu"
  | "anz"
  | "bnpparibas"
  | "bankina"
  | "ganesha"
  | "bumiarta"
  | "bankcapital"
  | "mestika"
  | "victoria"
  | "bws"
  | "bankmas"
  | "bsn"
  | "bcasyariah"
  | "btpnsyariah"
  | "bjbsyariah"
  | "kbsyariah"
  | "bankaceh"
  | "brksyariah"
  | "jenius"
  | "jago"
  | "seabank"
  | "blu"
  | "allo"
  | "superbank"
  | "bnc"
  | "bankraya"
  | "aladin"
  | "krom"
  | "hibank"
  | "banksaqu"
  | "bjb"
  | "dki"
  | "jatim"
  | "jateng"
  | "sumut"
  | "nagari"
  | "bpdbali"
  | "bpddiy"
  | "bankbanten"
  | "bankjambi"
  | "bankbengkulu"
  | "kaltimtara"
  | "bankkalbar"
  | "bankkalsel"
  | "gopay"
  | "ovo"
  | "dana"
  | "shopeepay"
  | "linkaja"
  | "tunai";

export type BankGroupKey = "bank" | "digital" | "syariah" | "bpd" | "ewallet";

export const BANK_GROUP_LABELS: Record<BankGroupKey, string> = {
  bank: "National Bank",
  digital: "Digital Bank",
  syariah: "Syariah Bank",
  bpd: "Regional Bank (BPD)",
  ewallet: "E-Wallet & Cash",
};

export interface BankCatalogEntry {
  id: BankBrandId;
  name: string;
  shortLabel: string;
  group: BankGroupKey;
  defaultRole: AccountRole;
  brandColor: string;
  logoSrc?: string;
  matchers: readonly string[];
}

export const BANK_CATALOG: readonly BankCatalogEntry[] = [
  // Major National & Private Banks
  {
    id: "bca",
    name: "BCA",
    shortLabel: "BCA",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#0066AE",
    logoSrc: "/images/banks/bca.png",
    matchers: ["bca", "bank central asia", "mybca"],
  },
  {
    id: "mandiri",
    name: "Bank Mandiri",
    shortLabel: "Mandiri",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#003D79",
    logoSrc: "/images/banks/mandiri.png",
    matchers: ["bank mandiri", "mandiri", "livin"],
  },
  {
    id: "bri",
    name: "BRI",
    shortLabel: "BRI",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#00529C",
    logoSrc: "/images/banks/bri.png",
    matchers: ["bri", "brimo", "bank rakyat indonesia", "bank rakyat"],
  },
  {
    id: "bni",
    name: "BNI",
    shortLabel: "BNI",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#006677",
    logoSrc: "/images/banks/bni.png",
    matchers: ["bni", "wondr", "bank negara indonesia", "bank negara"],
  },
  {
    id: "btn",
    name: "BTN",
    shortLabel: "BTN",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#005596",
    logoSrc: "/images/banks/btn.png",
    matchers: ["btn", "bank tabungan negara", "tabungan negara"],
  },
  {
    id: "cimb",
    name: "CIMB Niaga",
    shortLabel: "CIMB",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#790008",
    logoSrc: "/images/banks/cimb.png",
    matchers: ["cimb niaga", "cimb", "niaga", "octo"],
  },
  {
    id: "danamon",
    name: "Bank Danamon",
    shortLabel: "Danamon",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#D96B08",
    logoSrc: "/images/banks/danamon.png",
    matchers: ["bank danamon", "danamon"],
  },
  {
    id: "permata",
    name: "PermataBank",
    shortLabel: "Permata",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#006B54",
    logoSrc: "/images/banks/permata.png",
    matchers: ["permatabank", "bank permata", "permata"],
  },
  {
    id: "ocbc",
    name: "OCBC Indonesia",
    shortLabel: "OCBC",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#C8102E",
    logoSrc: "/images/banks/ocbc.png",
    matchers: ["ocbc indonesia", "ocbc nisp", "ocbc", "nisp"],
  },
  {
    id: "maybank",
    name: "Maybank Indonesia",
    shortLabel: "Maybank",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#CA8A04",
    logoSrc: "/images/banks/maybank.png",
    matchers: ["maybank indonesia", "maybank"],
  },
  {
    id: "mega",
    name: "Bank Mega",
    shortLabel: "Bank Mega",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#D97706",
    logoSrc: "/images/banks/mega.png",
    matchers: ["bank mega", "mega"],
  },
  {
    id: "panin",
    name: "Panin Bank",
    shortLabel: "Panin",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#006BB6",
    logoSrc: "/images/banks/panin.png",
    matchers: ["panin bank", "paninbank", "panin"],
  },
  {
    id: "btpn",
    name: "Bank BTPN",
    shortLabel: "BTPN",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#005E7C",
    logoSrc: "/images/banks/btpn.png",
    matchers: ["bank btpn", "btpn"],
  },
  {
    id: "smbc",
    name: "SMBC Indonesia",
    shortLabel: "SMBC",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#004B2D",
    logoSrc: "/images/banks/smbc.png",
    matchers: ["smbc indonesia", "smbc"],
  },
  {
    id: "kb",
    name: "KB Bank (Bukopin)",
    shortLabel: "KB Bank",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#D49B00",
    logoSrc: "/images/banks/kb.png",
    matchers: ["kb bank", "kb bukopin", "bukopin"],
  },
  {
    id: "sinarmas",
    name: "Bank Sinarmas",
    shortLabel: "Sinarmas",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#C81E1E",
    logoSrc: "/images/banks/sinarmas.png",
    matchers: ["bank sinarmas", "sinarmas"],
  },
  {
    id: "uob",
    name: "UOB Indonesia",
    shortLabel: "UOB",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#0B3A75",
    logoSrc: "/images/banks/uob.png",
    matchers: ["uob indonesia", "uob", "tmrw"],
  },
  {
    id: "hsbc",
    name: "HSBC Indonesia",
    shortLabel: "HSBC",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#DB0011",
    logoSrc: "/images/banks/hsbc.png",
    matchers: ["hsbc indonesia", "hsbc"],
  },
  {
    id: "sc",
    name: "Standard Chartered",
    shortLabel: "StanChart",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#0072AA",
    logoSrc: "/images/banks/sc.png",
    matchers: ["standard chartered", "stanchart"],
  },
  {
    id: "mayapada",
    name: "Bank Mayapada",
    shortLabel: "Mayapada",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#1D3557",
    logoSrc: "/images/banks/mayapada.png",
    matchers: ["bank mayapada", "mayapada"],
  },
  {
    id: "mnc",
    name: "MNC Bank",
    shortLabel: "MNC Bank",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#124E96",
    logoSrc: "/images/banks/mnc.png",
    matchers: ["mnc bank", "mnc"],
  },
  {
    id: "arthagraha",
    name: "Bank Artha Graha",
    shortLabel: "Artha Graha",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#991B1B",
    logoSrc: "/images/banks/arthagraha.png",
    matchers: ["bank artha graha", "artha graha"],
  },
  {
    id: "nobu",
    name: "Nobu Bank",
    shortLabel: "Nobu",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#B91C1C",
    logoSrc: "/images/banks/nobu.png",
    matchers: ["nobu bank", "nobu"],
  },
  {
    id: "anz",
    name: "Bank ANZ Indonesia",
    shortLabel: "ANZ",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#007DBA",
    logoSrc: "/images/banks/anz.png",
    matchers: ["bank anz indonesia", "bank anz", "anz"],
  },
  {
    id: "bnpparibas",
    name: "Bank BNP Paribas",
    shortLabel: "BNP Paribas",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#007A4D",
    logoSrc: "/images/banks/bnpparibas.png",
    matchers: ["bank bnp paribas", "bnp paribas"],
  },
  {
    id: "bankina",
    name: "Bank INA Perdana",
    shortLabel: "Bank INA",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#1E3A8A",
    logoSrc: "/images/banks/bankina.png",
    matchers: ["bank ina perdana", "bank ina"],
  },
  {
    id: "ganesha",
    name: "Bank Ganesha",
    shortLabel: "Ganesha",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#92400E",
    logoSrc: "/images/banks/ganesha.png",
    matchers: ["bank ganesha", "ganesha"],
  },
  {
    id: "bumiarta",
    name: "Bank Bumi Arta",
    shortLabel: "Bumi Arta",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#14532D",
    logoSrc: "/images/banks/bumiarta.png",
    matchers: ["bank bumi arta", "bumi arta"],
  },
  {
    id: "bankcapital",
    name: "Bank Capital",
    shortLabel: "Bank Capital",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#1E3A5F",
    logoSrc: "/images/banks/bankcapital.png",
    matchers: ["bank capital indonesia", "bank capital"],
  },
  {
    id: "mestika",
    name: "Bank Mestika Dharma",
    shortLabel: "Mestika",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#1E3A8A",
    logoSrc: "/images/banks/mestika.png",
    matchers: ["bank mestika dharma", "bank mestika", "mestika"],
  },
  {
    id: "victoria",
    name: "Bank Victoria",
    shortLabel: "Victoria",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#991B1B",
    logoSrc: "/images/banks/victoria.png",
    matchers: ["bank victoria international", "bank victoria", "victoria"],
  },
  {
    id: "bws",
    name: "Bank Woori Saudara (BWS)",
    shortLabel: "BWS",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#0067AC",
    logoSrc: "/images/banks/bws.png",
    matchers: ["bank woori saudara", "woori saudara", "bws"],
  },
  {
    id: "bankmas",
    name: "Bank MAS",
    shortLabel: "Bank MAS",
    group: "bank",
    defaultRole: "operational",
    brandColor: "#0055A5",
    logoSrc: "/images/banks/bankmas.png",
    matchers: ["bank multiarta sentosa", "bank mas"],
  },

  // Digital Banks (12)
  {
    id: "jenius",
    name: "Jenius",
    shortLabel: "Jenius",
    group: "digital",
    defaultRole: "operational",
    brandColor: "#0082C8",
    logoSrc: "/images/banks/jenius.png",
    matchers: ["jenius"],
  },
  {
    id: "jago",
    name: "Bank Jago",
    shortLabel: "Jago",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#B45309",
    logoSrc: "/images/banks/jago.png",
    matchers: ["bank jago", "jago"],
  },
  {
    id: "seabank",
    name: "SeaBank",
    shortLabel: "SeaBank",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#EA580C",
    logoSrc: "/images/banks/seabank.png",
    matchers: ["seabank indonesia", "seabank", "sea bank"],
  },
  {
    id: "blu",
    name: "Blu by BCA Digital",
    shortLabel: "blu",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#0099A8",
    logoSrc: "/images/banks/blu.png",
    matchers: ["blu by bca digital", "bca digital", "blu"],
  },
  {
    id: "allo",
    name: "Allo Bank",
    shortLabel: "Allo Bank",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#D97706",
    logoSrc: "/images/banks/allo.png",
    matchers: ["allo bank", "allobank", "allo"],
  },
  {
    id: "superbank",
    name: "Superbank",
    shortLabel: "Superbank",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#0F766E",
    logoSrc: "/images/banks/superbank.png",
    matchers: ["superbank", "super bank"],
  },
  {
    id: "bnc",
    name: "Bank Neo Commerce (BNC)",
    shortLabel: "BNC",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#CA8A04",
    logoSrc: "/images/banks/bnc.png",
    matchers: ["bank neo commerce", "neo commerce", "neobank", "bnc"],
  },
  {
    id: "bankraya",
    name: "Bank Raya",
    shortLabel: "Bank Raya",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#005EB8",
    logoSrc: "/images/banks/bankraya.png",
    matchers: ["bank raya", "bankraya"],
  },
  {
    id: "aladin",
    name: "Bank Aladin Syariah",
    shortLabel: "Aladin",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#4F46E5",
    logoSrc: "/images/banks/aladin.png",
    matchers: ["bank aladin syariah", "bank aladin", "aladin"],
  },
  {
    id: "krom",
    name: "Krom Bank",
    shortLabel: "Krom Bank",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#0284C7",
    logoSrc: "/images/banks/krom.png",
    matchers: ["krom bank indonesia", "krom bank", "krom"],
  },
  {
    id: "hibank",
    name: "hibank",
    shortLabel: "hibank",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#0F766E",
    logoSrc: "/images/banks/hibank.png",
    matchers: ["hibank by bni", "hibank"],
  },
  {
    id: "banksaqu",
    name: "Bank Saqu",
    shortLabel: "Bank Saqu",
    group: "digital",
    defaultRole: "savings",
    brandColor: "#4F46E5",
    logoSrc: "/images/banks/banksaqu.png",
    matchers: ["bank saqu", "saqu"],
  },

  // Syariah Banks (8)
  {
    id: "bsi",
    name: "BSI",
    shortLabel: "BSI",
    group: "syariah",
    defaultRole: "savings",
    brandColor: "#00A39D",
    logoSrc: "/images/banks/bsi.png",
    matchers: ["bank syariah indonesia", "bsi", "byond"],
  },
  {
    id: "muamalat",
    name: "Bank Muamalat",
    shortLabel: "Muamalat",
    group: "syariah",
    defaultRole: "savings",
    brandColor: "#5B2C6F",
    logoSrc: "/images/banks/muamalat.png",
    matchers: ["bank muamalat indonesia", "bank muamalat", "muamalat"],
  },
  {
    id: "bcasyariah",
    name: "BCA Syariah",
    shortLabel: "BCA Syariah",
    group: "syariah",
    defaultRole: "savings",
    brandColor: "#0066AE",
    logoSrc: "/images/banks/bcasyariah.png",
    matchers: ["bca syariah"],
  },
  {
    id: "btpnsyariah",
    name: "BTPN Syariah",
    shortLabel: "BTPN Syariah",
    group: "syariah",
    defaultRole: "savings",
    brandColor: "#6B21A8",
    logoSrc: "/images/banks/btpnsyariah.png",
    matchers: ["bank btpn syariah", "btpn syariah"],
  },
  {
    id: "bsn",
    name: "Bank Syariah Nasional (BSN)",
    shortLabel: "BSN",
    group: "syariah",
    defaultRole: "savings",
    brandColor: "#047857",
    logoSrc: "/images/banks/bsn.png",
    matchers: ["bank syariah nasional", "bsn"],
  },
  {
    id: "bjbsyariah",
    name: "Bank BJB Syariah",
    shortLabel: "BJB Syariah",
    group: "syariah",
    defaultRole: "savings",
    brandColor: "#991B1B",
    logoSrc: "/images/banks/bjbsyariah.png",
    matchers: ["bank bjb syariah", "bjb syariah"],
  },
  {
    id: "kbsyariah",
    name: "Bank KB Syariah",
    shortLabel: "KB Syariah",
    group: "syariah",
    defaultRole: "savings",
    brandColor: "#B45309",
    logoSrc: "/images/banks/kbsyariah.png",
    matchers: ["bank kb syariah", "kb syariah", "kb bukopin syariah"],
  },
  {
    id: "bankaceh",
    name: "Bank Aceh Syariah",
    shortLabel: "Bank Aceh",
    group: "syariah",
    defaultRole: "operational",
    brandColor: "#15803D",
    logoSrc: "/images/banks/bankaceh.png",
    matchers: ["bank aceh syariah", "bank aceh"],
  },
  {
    id: "brksyariah",
    name: "Bank BRK Syariah",
    shortLabel: "BRK Syariah",
    group: "syariah",
    defaultRole: "operational",
    brandColor: "#B91C1C",
    logoSrc: "/images/banks/brksyariah.png",
    matchers: ["bank brk syariah", "brk syariah", "bank riau kepri"],
  },

  // Regional Banks / BPD (14)
  {
    id: "bjb",
    name: "Bank BJB",
    shortLabel: "Bank BJB",
    group: "bpd",
    defaultRole: "operational",
    brandColor: "#005596",
    logoSrc: "/images/banks/bjb.png",
    matchers: ["bank bjb", "bjb"],
  },
  {
    id: "dki",
    name: "Bank DKI",
    shortLabel: "Bank DKI",
    group: "bpd",
    defaultRole: "operational",
    brandColor: "#B91C1C",
    logoSrc: "/images/banks/dki.png",
    matchers: ["bank dki", "bank jakarta", "jakone"],
  },
  {
    id: "jatim",
    name: "Bank Jatim",
    shortLabel: "Bank Jatim",
    group: "bpd",
    defaultRole: "operational",
    brandColor: "#B91C1C",
    logoSrc: "/images/banks/jatim.png",
    matchers: ["bank jatim", "bankjatim"],
  },
  {
    id: "jateng",
    name: "Bank Jateng",
    shortLabel: "Bank Jateng",
    group: "bpd",
    defaultRole: "operational",
    brandColor: "#1D4ED8",
    logoSrc: "/images/banks/jateng.png",
    matchers: ["bank jateng", "bankjateng"],
  },
  {
    id: "sumut",
    name: "Bank Sumut",
    shortLabel: "Bank Sumut",
    group: "bpd",
    defaultRole: "operational",
    brandColor: "#1E40AF",
    logoSrc: "/images/banks/sumut.png",
    matchers: ["bank sumut", "banksumut"],
  },
  {
    id: "nagari",
    name: "Bank Nagari",
    shortLabel: "Bank Nagari",
    group: "bpd",
    defaultRole: "operational",
    brandColor: "#9A3412",
    logoSrc: "/images/banks/nagari.png",
    matchers: ["bank nagari", "nagari"],
  },
  {
    id: "bpdbali",
    name: "Bank BPD Bali",
    shortLabel: "BPD Bali",
    group: "bpd",
    defaultRole: "operational",
    brandColor: "#047857",
    logoSrc: "/images/banks/bpdbali.png",
    matchers: ["bank bpd bali", "bpd bali"],
  },
  {
    id: "bpddiy",
    name: "Bank BPD DIY",
    shortLabel: "BPD DIY",
    group: "bpd",
    defaultRole: "operational",
    brandColor: "#1D4ED8",
    logoSrc: "/images/banks/bpddiy.png",
    matchers: ["bank bpd diy", "bpd diy"],
  },
  {
    id: "bankbanten",
    name: "Bank Banten",
    shortLabel: "Bank Banten",
    group: "bpd",
    defaultRole: "operational",
    brandColor: "#B91C1C",
    logoSrc: "/images/banks/bankbanten.png",
    matchers: ["bank banten"],
  },
  {
    id: "bankjambi",
    name: "Bank Jambi",
    shortLabel: "Bank Jambi",
    group: "bpd",
    defaultRole: "operational",
    brandColor: "#B91C1C",
    logoSrc: "/images/banks/bankjambi.png",
    matchers: ["bank jambi"],
  },
  {
    id: "bankbengkulu",
    name: "Bank Bengkulu",
    shortLabel: "Bank Bengkulu",
    group: "bpd",
    defaultRole: "operational",
    brandColor: "#0369A1",
    logoSrc: "/images/banks/bankbengkulu.png",
    matchers: ["bank bengkulu"],
  },
  {
    id: "kaltimtara",
    name: "Bank Kaltimtara",
    shortLabel: "Kaltimtara",
    group: "bpd",
    defaultRole: "operational",
    brandColor: "#0284C7",
    logoSrc: "/images/banks/kaltimtara.png",
    matchers: ["bank kaltimtara", "kaltimtara"],
  },
  {
    id: "bankkalbar",
    name: "Bank Kalbar",
    shortLabel: "Bank Kalbar",
    group: "bpd",
    defaultRole: "operational",
    brandColor: "#047857",
    logoSrc: "/images/banks/bankkalbar.png",
    matchers: ["bank kalbar", "kalbar"],
  },
  {
    id: "bankkalsel",
    name: "Bank Kalsel",
    shortLabel: "Bank Kalsel",
    group: "bpd",
    defaultRole: "operational",
    brandColor: "#0284C7",
    logoSrc: "/images/banks/bankkalsel.png",
    matchers: ["bank kalsel", "kalsel"],
  },

  // E-Wallets & Cash (6)
  {
    id: "gopay",
    name: "GoPay",
    shortLabel: "GoPay",
    group: "ewallet",
    defaultRole: "ewallet",
    brandColor: "#008BB0",
    logoSrc: "/images/banks/gopay.png",
    matchers: ["gopay", "go-pay", "gojek"],
  },
  {
    id: "ovo",
    name: "OVO",
    shortLabel: "OVO",
    group: "ewallet",
    defaultRole: "ewallet",
    brandColor: "#4C3494",
    logoSrc: "/images/banks/ovo.png",
    matchers: ["ovo"],
  },
  {
    id: "dana",
    name: "DANA",
    shortLabel: "DANA",
    group: "ewallet",
    defaultRole: "ewallet",
    brandColor: "#0E77CC",
    logoSrc: "/images/banks/dana.png",
    matchers: ["dana"],
  },
  {
    id: "shopeepay",
    name: "ShopeePay",
    shortLabel: "ShopeePay",
    group: "ewallet",
    defaultRole: "ewallet",
    brandColor: "#DC3B1E",
    logoSrc: "/images/banks/shopeepay.png",
    matchers: ["shopeepay", "shopee pay", "spay"],
  },
  {
    id: "linkaja",
    name: "LinkAja",
    shortLabel: "LinkAja",
    group: "ewallet",
    defaultRole: "ewallet",
    brandColor: "#D91C22",
    logoSrc: "/images/banks/linkaja.png",
    matchers: ["linkaja", "link aja"],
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

interface CompiledMatcher {
  entry: BankCatalogEntry;
  term: string;
  regex: RegExp | null;
}

const COMPILED_MATCHERS: readonly CompiledMatcher[] = (() => {
  const list: CompiledMatcher[] = [];
  for (const entry of BANK_CATALOG) {
    const terms = new Set<string>([entry.name.toLowerCase(), ...entry.matchers]);
    for (const term of terms) {
      const clean = term.trim().toLowerCase();
      if (!clean) continue;
      const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex =
        clean.length <= 4 ? new RegExp(`(?:^|[^a-z0-9])${escaped}(?:[^a-z0-9]|$)`, "i") : null;
      list.push({ entry, term: clean, regex });
    }
  }
  // Longer, more specific brand names (e.g. "bca syariah", "btpn syariah", "bank raya") match first
  list.sort((a, b) => b.term.length - a.term.length);
  return list;
})();

export function matchBankBrand(bankName: string): BankCatalogEntry | null {
  const lower = bankName.trim().toLowerCase();
  if (!lower) return null;

  for (const item of COMPILED_MATCHERS) {
    if (lower === item.term) return item.entry;
  }
  for (const item of COMPILED_MATCHERS) {
    if (item.regex ? item.regex.test(lower) : lower.includes(item.term)) {
      return item.entry;
    }
  }
  return null;
}

const LOGO_DIMS = {
  xxs: { w: 26, h: 18, pad: 2, radius: 5 },
  xs: { w: 36, h: 24, pad: 3, radius: 7 },
  sm: { w: 48, h: 32, pad: 4, radius: 9 },
  md: { w: 56, h: 38, pad: 5, radius: 10 },
  lg: { w: 64, h: 44, pad: 5, radius: 12 },
} as const;

export function BankLogoMark({
  bankName,
  fallbackColor = "#023E8A",
  size = "md",
}: {
  bankName: string;
  fallbackColor?: string;
  size?: keyof typeof LOGO_DIMS;
}) {
  const dims = LOGO_DIMS[size];
  const matched = matchBankBrand(bankName);

  if (matched?.logoSrc) {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center bg-white select-none overflow-hidden"
        style={{
          width: dims.w,
          height: dims.h,
          padding: dims.pad,
          borderRadius: dims.radius,
          border: "1px solid rgba(15, 23, 42, 0.08)",
        }}
        aria-hidden="true"
      >
        <img
          src={matched.logoSrc}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  if (matched?.id === "tunai") {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center select-none overflow-hidden"
        style={{
          width: dims.w,
          height: dims.h,
          borderRadius: dims.radius,
          backgroundColor: "#023E8A",
        }}
        aria-hidden="true"
      >
        <svg
          width={Math.round(dims.h * 0.72)}
          height={Math.round(dims.h * 0.72)}
          viewBox="0 0 24 24"
          fill="none"
        >
          <rect
            x="2.5"
            y="6"
            width="19"
            height="12"
            rx="2.6"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <circle cx="12" cy="12" r="2.6" fill="#FFFFFF" />
          <circle cx="6.2" cy="12" r="1" fill="#90E0EF" />
          <circle cx="17.8" cy="12" r="1" fill="#90E0EF" />
        </svg>
      </span>
    );
  }

  const code = bankName
    .replace(/bank\s+/i, "")
    .trim()
    .slice(0, 3)
    .toUpperCase();

  return (
    <span
      className="inline-flex shrink-0 items-center justify-center font-bold tracking-tight text-white select-none"
      style={{
        width: dims.w,
        height: dims.h,
        borderRadius: dims.radius,
        backgroundColor: fallbackColor,
        fontSize: dims.h <= 20 ? "10px" : "12px",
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
