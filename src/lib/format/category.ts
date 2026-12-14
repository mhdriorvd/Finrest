const SHORT_CATEGORY_LABELS: Record<string, string> = {
  gaji: "Salary",
  "bisnis / freelance": "Freelance",
  "bonus & thr": "Bonus",
  "hasil investasi": "Investments",
  "pemasukan lainnya": "Other Income",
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

export function formatShortCategory(name: string): string {
  const key = name.trim().toLowerCase();
  return SHORT_CATEGORY_LABELS[key] ?? name.trim();
}
