import { DEFAULT_USER_CATEGORIES } from "@/src/modules/auth/defaults";

/**
 * Every main category has a colour of its own, the same in a chart as behind its icon and the
 * same in every month. The values are `--cat-*` in globals.css, far enough apart to be told from
 * each other, and near the colour of the icon where that was possible.
 */
const COLOR_KEYS: Record<string, string> = {
  "Food & Beverage": "food",
  Transportation: "transport",
  "Household Needs": "household",
  "Bills & Utilities": "bills",
  Pets: "pets",
  Family: "family",
  Shopping: "shopping",
  "Health & Sports": "health",
  "Donations & Gifts": "gifts",
  Gift: "gifts",
  Travel: "travel",
  Entertainment: "entertainment",
  Education: "education",
  Loans: "loans",
  Investment: "investment",
  Business: "business",
  "Other Financial Expenses": "finance",
  "Other Services": "services",
  Others: "others",
};

/** For people's own categories: not the greys of the last three, and not the red of a debt. */
const OWN_KEYS = [
  "food",
  "transport",
  "household",
  "bills",
  "pets",
  "family",
  "shopping",
  "health",
  "gifts",
  "travel",
  "entertainment",
  "education",
  "investment",
  "business",
];

/** For money that comes in or only moves. */
const MONEY_COLOR = "var(--brand-accent)";

/** The default categories with their older names, and their subcategories in the same colour. */
const COLOR_BY_NAME = new Map<string, string>([
  ["transfer fees", "var(--cat-finance)"],
  ["no category", "var(--cat-others)"],
]);
for (const main of DEFAULT_USER_CATEGORIES) {
  const key = COLOR_KEYS[main.name];
  for (const { name, legacyNames = [] } of [main, ...(main.children ?? [])]) {
    for (const known of [name, ...legacyNames]) {
      COLOR_BY_NAME.set(known.toLowerCase(), key ? `var(--cat-${key})` : MONEY_COLOR);
    }
  }
}

export function categoryColor(name: string, type?: string): string {
  if (type === "transfer" || type === "saving_contribution") return MONEY_COLOR;
  if (type === "debt_payment") return "var(--cat-loans)";

  const key = name.trim().toLowerCase();
  const known = COLOR_BY_NAME.get(key);
  if (known) return known;
  if (type === "income") return MONEY_COLOR;

  // The name decides, so a category keeps its colour without one being stored.
  let sum = 0;
  for (const char of key) sum = (sum * 31 + char.codePointAt(0)!) % 99_991;
  return `var(--cat-${OWN_KEYS[sum % OWN_KEYS.length]})`;
}

/** For one chart. Where two categories share a colour, the smaller one gets a stronger shade. */
export function categoryColors(largestFirst: readonly string[]): string[] {
  const used = new Map<string, number>();
  return largestFirst.map((name) => {
    const color = categoryColor(name);
    const before = used.get(color) ?? 0;
    used.set(color, before + 1);
    return before === 0
      ? color
      : `color-mix(in oklab, ${color} ${Math.round(100 * 0.6 ** before)}%, var(--text-primary))`;
  });
}
