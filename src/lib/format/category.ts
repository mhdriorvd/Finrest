import type { CategoryRecord } from "@/src/modules/transactions/repository";
import {
  DEFAULT_USER_CATEGORIES,
  EXPENSE_GROUP_ORDER,
  INCOME_GROUP_ORDER,
} from "@/src/modules/auth/defaults";

export { EXPENSE_GROUP_ORDER, INCOME_GROUP_ORDER };

const SHORT_CATEGORY_LABELS: Record<string, string> = {
  gaji: "Salary",
  "bisnis / freelance": "Additional Income",
  "bonus & thr": "Bonus",
  "hasil investasi": "Investment",
  investments: "Investment",
  "sewa & properti": "Rental",
  "refund & cashback": "Refunds",
  "komisi & afiliasi": "Commission",
  "uang saku": "Pocket Money",
  allowance: "Pocket Money",
  "hadiah & pemberian": "Gift",
  gifts: "Gift",
  "pemasukan lainnya": "Additional Income",
  "tempat tinggal / kos / kpr": "Rent",
  "makanan pokok & belanja dapur": "Monthly Groceries",
  transportasi: "Transportation",
  "listrik, air & internet": "Bills & Utilities",
  kesehatan: "Health & Sports",
  "pendidikan & keluarga": "Education",
  "cicilan hutang": "Loans",
  "jajan & kafe": "Food & Beverage",
  hiburan: "Entertainment",
  "belanja pribadi": "Shopping",
  "langganan digital": "Subscription (Netflix, Disney, Vidio)",
  "biaya admin bank": "Admin Fees",
  "donasi & sosial": "Donations & Gifts",
  "pengeluaran lainnya": "Others",
};

const ICON_BY_NAME: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const seed of DEFAULT_USER_CATEGORIES) {
    map[seed.name.toLowerCase()] = seed.icon;
    if (seed.legacyNames) {
      for (const leg of seed.legacyNames) {
        map[leg.toLowerCase()] = seed.icon;
      }
    }
    if (seed.children) {
      for (const child of seed.children) {
        map[child.name.toLowerCase()] = child.icon;
        if (child.legacyNames) {
          for (const leg of child.legacyNames) {
            map[leg.toLowerCase()] = child.icon;
          }
        }
      }
    }
  }
  return map;
})();

export const CURATED_CATEGORY_ICONS: readonly string[] = [
  "🍜", "🧑‍🍳", "🛵", "☕", "🍔", "🍞",
  "🚌", "🚕", "⛽", "🅿️", "🛣️", "🚗",
  "🏠", "🛒", "🧾", "💡", "💧", "📱",
  "🐈", "🐾", "👨‍👩‍👧", "👶", "🛍️", "👕",
  "💻", "⌚", "🧴", "🏃", "🩺", "💊",
  "🏀", "✂️", "🤲", "🎁", "✈️", "🛏️",
  "🍿", "🎮", "📚", "🏦", "💳", "🌱",
  "🪙", "📈", "💼", "📦", "💸", "⚙️",
  "🔖", "🏷️", "💰", "🧑‍💻", "⭐", "🎒",
  "➕", "⬇️", "📊", "🤝", "🎀",
];

const INCOME_CATEGORY_ORDER: readonly string[] = [
  "income",
  "salary",
  "gaji",
  "bonus",
  "bonus & thr",
  "pocket money",
  "allowance",
  "uang saku",
  "additional income",
  "freelance",
  "bisnis / freelance",
  "business",
  "investment",
  "investments",
  "hasil investasi",
  "gift",
  "gifts",
  "hadiah & pemberian",
  "loans",
  "incoming transfer",
  "pemasukan lainnya",
];

export function formatShortCategory(name: string): string {
  const key = name.trim().toLowerCase();
  return SHORT_CATEGORY_LABELS[key] ?? name.trim();
}

export function getCategoryIcon(
  name: string,
  dbIcon?: string | null,
  type?: string
): string {
  if (dbIcon && dbIcon.trim().length > 0) {
    return dbIcon.trim();
  }
  const key = name.trim().toLowerCase();
  if (ICON_BY_NAME[key]) {
    return ICON_BY_NAME[key];
  }
  const shortKey = formatShortCategory(name).toLowerCase();
  if (ICON_BY_NAME[shortKey]) {
    return ICON_BY_NAME[shortKey];
  }
  if (key.includes("coffee") || key.includes("kopi") || key.includes("kafe")) return "☕";
  if (key.includes("food") || key.includes("makan") || key.includes("dining") || key.includes("resto")) return "🍜";
  if (key.includes("grocer") || key.includes("dapur") || key.includes("market")) return "🛒";
  if (key.includes("transport") || key.includes("ride") || key.includes("grab") || key.includes("gojek")) return "🚕";
  if (key.includes("fuel") || key.includes("bensin")) return "⛽";
  if (key.includes("bill") || key.includes("utilit") || key.includes("listrik") || key.includes("wifi")) return "🧾";
  if (key.includes("rent") || key.includes("kos") || key.includes("kpr") || key.includes("house")) return "🏠";
  if (key.includes("pet") || key.includes("cat") || key.includes("dog")) return "🐈";
  if (key.includes("family") || key.includes("keluarga") || key.includes("child") || key.includes("parent")) return "👨‍👩‍👧";
  if (key.includes("shop") || key.includes("belanja") || key.includes("cloth")) return "🛍️";
  if (key.includes("health") || key.includes("sehat") || key.includes("doctor") || key.includes("sport")) return "🏃";
  if (key.includes("travel") || key.includes("flight") || key.includes("hotel")) return "✈️";
  if (key.includes("entertain") || key.includes("hibur") || key.includes("movie") || key.includes("game")) return "🍿";
  if (key.includes("edu") || key.includes("book") || key.includes("course")) return "📚";
  if (key.includes("incoming transfer") || key.includes("transfer masuk")) return "⬇️";
  if (key.includes("pocket money") || key.includes("uang saku")) return "🎒";
  if (key.includes("additional income")) return "➕";
  if (key.includes("bonus")) return "⭐";
  if (key.includes("salary") || key.includes("gaji")) return "🧑‍💻";
  if (key.includes("loan") || key.includes("debt") || key.includes("hutang") || key.includes("credit")) return "🏦";
  if (key.includes("invest") || key.includes("stock") || key.includes("gold") || key.includes("crypto")) return "🌱";
  if (key.includes("business") || key.includes("bisnis")) return "💼";
  if (key.includes("gift") || key.includes("hadiah")) return "🎁";
  if (key.includes("donat") || key.includes("amal")) return "🤲";
  if (type === "income") return "💰";
  return "🏷️";
}

export function getIncomeCategoryRank(name: string): number {
  const key = name.trim().toLowerCase();
  const idx = INCOME_CATEGORY_ORDER.indexOf(key);
  if (idx !== -1) return idx;
  if (key.includes("lainnya") || key.includes("other")) return 99;
  return 50;
}

export interface CategoryParentNode {
  category: CategoryRecord;
  children: CategoryRecord[];
}

export interface CategoryGroupSection {
  groupName: string;
  parents: CategoryParentNode[];
}

export function buildCategoryGroups(
  categories: readonly CategoryRecord[],
  type: "income" | "expense"
): CategoryGroupSection[] {
  const filtered = categories.filter((c) => c.type === type);
  const byId = new Map<string, CategoryRecord>();
  for (const c of filtered) byId.set(c.id, c);

  const childrenByParent = new Map<string, CategoryRecord[]>();
  const topLevel: CategoryRecord[] = [];

  for (const c of filtered) {
    if (c.parentId && byId.has(c.parentId)) {
      const list = childrenByParent.get(c.parentId) ?? [];
      list.push(c);
      childrenByParent.set(c.parentId, list);
    } else {
      topLevel.push(c);
    }
  }

  for (const list of childrenByParent.values()) {
    list.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  }

  const orderList: readonly string[] =
    type === "income" ? INCOME_GROUP_ORDER : EXPENSE_GROUP_ORDER;
  const groupRank = (g: string) => {
    const idx = orderList.indexOf(g.toUpperCase());
    return idx === -1 ? 99 : idx;
  };

  const grouped = new Map<string, CategoryParentNode[]>();
  for (const parent of topLevel) {
    const gName = (parent.groupName || (type === "income" ? "INCOME CATEGORIES" : "OTHERS")).toUpperCase();
    const arr = grouped.get(gName) ?? [];
    arr.push({
      category: parent,
      children: childrenByParent.get(parent.id) ?? [],
    });
    grouped.set(gName, arr);
  }

  for (const parents of grouped.values()) {
    parents.sort(
      (a, b) =>
        a.category.sortOrder - b.category.sortOrder ||
        a.category.name.localeCompare(b.category.name)
    );
  }

  return Array.from(grouped.entries())
    .sort(([ga], [gb]) => groupRank(ga) - groupRank(gb) || ga.localeCompare(gb))
    .map(([groupName, parents]) => ({ groupName, parents }));
}

/** By the name on screen or the stored one, which differ for older categories. */
export function matchesCategory(category: CategoryRecord, search: string): boolean {
  const query = search.trim().toLowerCase();
  return (
    formatShortCategory(category.name).toLowerCase().includes(query) ||
    category.name.toLowerCase().includes(query)
  );
}

/** What matches a search: a category with all its subcategories, or only the matching ones. */
export function filterCategoryGroups(
  groups: readonly CategoryGroupSection[],
  search: string
): CategoryGroupSection[] {
  const query = search.trim().toLowerCase();
  if (!query) return [...groups];
  return groups
    .map(({ groupName, parents }) => ({
      groupName,
      parents: parents.flatMap((node) => {
        if (matchesCategory(node.category, query) || groupName.toLowerCase().includes(query)) return [node];
        const children = node.children.filter((c) => matchesCategory(c, query));
        return children.length > 0 ? [{ ...node, children }] : [];
      }),
    }))
    .filter((g) => g.parents.length > 0);
}

/** `DAILY NEEDS` is how a group is stored, `Daily needs` is how it reads. */
export function formatGroupName(groupName: string): string {
  return groupName.charAt(0).toUpperCase() + groupName.slice(1).toLowerCase();
}

export function splitMerchantAndDetail(note: string): { merchant: string; detail: string } {
  const trimmed = note.trim();
  if (!trimmed) return { merchant: "", detail: "" };
  const sepIdx = trimmed.indexOf(" · ");
  if (sepIdx !== -1) {
    return {
      merchant: trimmed.slice(0, sepIdx).trim(),
      detail: trimmed.slice(sepIdx + 3).trim(),
    };
  }
  return { merchant: "", detail: trimmed };
}

export function combineMerchantAndDetail(merchant: string, detail: string): string {
  const m = merchant.trim();
  const d = detail.trim();
  if (m && d) return `${m} · ${d}`;
  return m || d;
}
