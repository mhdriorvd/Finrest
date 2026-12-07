export interface DefaultCategorySeed {
  name: string;
  type: "income" | "expense";
  isEssential: 0 | 1;
  color: string;
}

export const DEFAULT_USER_CATEGORIES: readonly DefaultCategorySeed[] = [
  { name: "Gaji", type: "income", isEssential: 0, color: "#065F46" },
  { name: "Bisnis / Freelance", type: "income", isEssential: 0, color: "#047857" },
  { name: "Bonus & THR", type: "income", isEssential: 0, color: "#0F766E" },
  { name: "Hasil Investasi", type: "income", isEssential: 0, color: "#15803D" },
  { name: "Pemasukan Lainnya", type: "income", isEssential: 0, color: "#4B5563" },

  { name: "Tempat Tinggal / Kos / KPR", type: "expense", isEssential: 1, color: "#1E40AF" },
  { name: "Makanan Pokok & Belanja Dapur", type: "expense", isEssential: 1, color: "#B45309" },
  { name: "Transportasi", type: "expense", isEssential: 1, color: "#0369A1" },
  { name: "Listrik, Air & Internet", type: "expense", isEssential: 1, color: "#4338CA" },
  { name: "Kesehatan", type: "expense", isEssential: 1, color: "#BE123C" },
  { name: "Pendidikan & Keluarga", type: "expense", isEssential: 1, color: "#6D28D9" },
  { name: "Cicilan Hutang", type: "expense", isEssential: 1, color: "#B91C1C" },

  { name: "Jajan & Kafe", type: "expense", isEssential: 0, color: "#C2410C" },
  { name: "Hiburan", type: "expense", isEssential: 0, color: "#7E22CE" },
  { name: "Belanja Pribadi", type: "expense", isEssential: 0, color: "#BE185D" },
  { name: "Langganan Digital", type: "expense", isEssential: 0, color: "#0E7490" },
  { name: "Biaya Admin Bank", type: "expense", isEssential: 0, color: "#4B5563" },
  { name: "Donasi & Sosial", type: "expense", isEssential: 0, color: "#047857" },
  { name: "Pengeluaran Lainnya", type: "expense", isEssential: 0, color: "#64748B" },
];
