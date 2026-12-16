import type { ScanCategory } from "./types";

/** Keyword, then the category names to try in order. The first one the user still has wins. */
const RULES: ReadonlyArray<readonly [RegExp, readonly string[]]> = [
  [/\b(gaji|salary|payroll)\b/i, ["Salary"]],
  [/\b(bonus|thr)\b/i, ["Bonus"]],
  [/\b(bunga|interest)\b/i, ["Investment"]],
  [/\b(pertamina|spbu|shell|pertamax|pertalite|solar|bbm|bensin)\b/i, ["Fuel", "Transportation"]],
  [/\b(parkir|parking)\b/i, ["Parking Fee", "Transportation"]],
  [/\b(tol|toll|e-?toll|jasa\s*marga)\b/i, ["Toll Fee", "Transportation"]],
  [/\b(grab\s*food|go\s*food|shopee\s*food)\b/i, ["Food delivery", "Food & Beverage"]],
  [/\b(grab\w*|gojek|go-?ride|go-?car|maxim|indrive)\b/i, ["Online Ride", "Transportation"]],
  [/\b(tix|cgv|xxi|cinema\w*|bioskop)\b/i, ["Movie Tickets", "Entertainment"]],
  [/\b(apotek|apotik|pharmacy|kimia\s*farma|k-?24|century)\b/i, ["Pharmacy", "Health & Sports"]],
  [/\b(netflix|spotify|disney|vidio|youtube)\b/i, ["Subscription (Netflix, Disney, Vidio)", "Entertainment"]],
  [/\b(biaya\s*adm\w*|admin\s*fee|biaya\s*admin)\b/i, ["Admin Fees", "Other Financial Expenses"]],
  [/\b(tarik\s*tunai|tarikan\s*atm|cash\s*withdrawal)\b/i, ["Cash Withdrawal", "Other Financial Expenses"]],
  [/\b(kereta|kai|krl|mrt|lrt|damri|transjakarta)\b/i, ["Public Transportation", "Transportation"]],
  [/\b(kopi|coffee|starbucks|cafe|kafe|janji\s*jiwa|kenangan|tomoro|fore)\b/i, ["Coffee Shop", "Food & Beverage"]],
  [/\b(bread\s*talk|bakery|roti|cake|donat|donut|j\.?co)\b/i, ["Bakery & Cake Shop", "Food & Beverage"]],
  [/\b(kfc|mcd\w*|burger|pizza|hokben|richeese)\b/i, ["Fast Food", "Food & Beverage"]],
  [/\b(resto\w*|rumah\s*makan|rm|warung|bakso|mie|ayam|nasi|sate|padang|makan\w*|dine\s*in)\b/i, ["Restaurant", "Food & Beverage"]],
  [/\b(indomaret|alfamart|alfamidi|superindo|hypermart|transmart|lotte|lawson|family\s*mart|sembako|supermarket|minimarket)\b/i, ["Monthly Groceries", "Household Needs"]],
  [/\b(pln|listrik|token\s*pln|electricity)\b/i, ["Electricity", "Bills & Utilities"]],
  [/\b(pdam|air\s*minum)\b/i, ["Water", "Bills & Utilities"]],
  [/\b(pulsa|telkomsel|indosat|xl|axis|tri|smartfren|indihome|paket\s*data|internet|wifi|biznet)\b/i, ["Phone, Mobile & Internet", "Bills & Utilities"]],
  [/\b(kos|kost|sewa|kontrakan|kpr)\b/i, ["Rent", "Bills & Utilities"]],
];

export function guessCategoryId(
  text: string,
  type: "income" | "expense",
  categories: ScanCategory[]
): string | null {
  for (const [pattern, names] of RULES) {
    if (!pattern.test(text)) continue;
    for (const name of names) {
      const match = categories.find(
        (c) => c.type === type && c.name.toLowerCase() === name.toLowerCase()
      );
      if (match) return match.id;
    }
  }
  return null;
}
