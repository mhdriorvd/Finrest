const SHORT_CATEGORY_LABELS: Record<string, string> = {
  gaji: "Salary",
  "bisnis / freelance": "Freelance",
  "bonus & thr": "Bonus",
  "hasil investasi": "Investments",
  "sewa & properti": "Rental",
  "refund & cashback": "Refunds",
  "komisi & afiliasi": "Commission",
  "uang saku": "Allowance",
  "hadiah & pemberian": "Gifts",
  trading: "Trading",
  "pemasukan lainnya": "Trading",
  "tempat tinggal / kos / kpr": "Housing",
  "makanan pokok & belanja dapur": "Groceries",
  transportasi: "Transport",
  "listrik, air & internet": "Utilities",
  kesehatan: "Health",
  "pendidikan & keluarga": "Education",
  "cicilan hutang": "Debt",
  "jajan & kafe": "Dining & Café",
  hiburan: "Entertainment",
  "belanja pribadi": "Shopping",
  "langganan digital": "Subscriptions",
  "biaya admin bank": "Bank Fees",
  "donasi & sosial": "Charity",
  "pengeluaran lainnya": "Other",
};

const INCOME_CATEGORY_ORDER: readonly string[] = [
  "gaji",
  "bisnis / freelance",
  "bonus & thr",
  "hasil investasi",
  "trading",
  "refund & cashback",
  "sewa & properti",
  "komisi & afiliasi",
  "uang saku",
  "hadiah & pemberian",
  "pemasukan lainnya",
];

export function formatShortCategory(name: string): string {
  const key = name.trim().toLowerCase();
  return SHORT_CATEGORY_LABELS[key] ?? name.trim();
}

export function getIncomeCategoryRank(name: string): number {
  const key = name.trim().toLowerCase();
  const idx = INCOME_CATEGORY_ORDER.indexOf(key);
  if (idx !== -1) return idx;
  if (key.includes("lainnya") || key.includes("other")) return 99;
  return 50;
}
