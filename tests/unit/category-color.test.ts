import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { categoryColor, categoryColors } from "@/src/lib/format/category-color";
import { DEFAULT_USER_CATEGORIES } from "@/src/modules/auth/defaults";

const expenses = DEFAULT_USER_CATEGORIES.filter((c) => c.type === "expense");

describe("The colour of a category", () => {
  it("is its own for every main expense category", () => {
    expect(new Set(expenses.map((c) => categoryColor(c.name))).size).toBe(expenses.length);
    expect(categoryColor("Food & Beverage")).toBe("var(--cat-food)");
  });

  it("is shared by its subcategories and older names", () => {
    for (const main of expenses) {
      for (const child of main.children ?? []) {
        expect(categoryColor(child.name)).toBe(categoryColor(main.name));
      }
    }
    expect(categoryColor(" jajan & kafe ")).toBe("var(--cat-food)");
    expect(categoryColor("Monthly Groceries", "expense")).toBe("var(--cat-household)");
  });

  it("stays the same for a category people made themselves, and is no grey or red", () => {
    const own = ["Arisan", "Ngopi", "Laundry", "Skripsi", "Pacaran", "🎸 Band", "Mainan"];
    for (const name of own) {
      expect(categoryColor(name)).toBe(categoryColor(name.toUpperCase()));
      expect(categoryColor(name)).not.toMatch(/finance|services|others|loans/);
    }
    expect(new Set(own.map((name) => categoryColor(name))).size).toBeGreaterThan(4);
  });

  it("says what kind of money it is where there is no category", () => {
    expect(categoryColor("Cicilan Motor", "debt_payment")).toBe(categoryColor("Loans"));
    expect(categoryColor("Dana Darurat", "saving_contribution")).toBe("var(--brand-accent)");
    expect(categoryColor("Salary", "income")).toBe("var(--brand-accent)");
    expect(categoryColor("Jualan", "income")).toBe("var(--brand-accent)");
    expect(categoryColor("Business", "income")).toBe(categoryColor("Business", "expense"));
  });

  it("gets a stronger shade for the smaller one when two in a chart share it", () => {
    const colors = categoryColors(["Transportation", "Food & Beverage", "Fuel", "Parking Fee"]);
    expect(colors.slice(0, 2)).toEqual(["var(--cat-transport)", "var(--cat-food)"]);
    expect(colors[2]).toBe(
      "color-mix(in oklab, var(--cat-transport) 60%, var(--text-primary))"
    );
    expect(new Set(colors).size).toBe(4);
  });

  it("is defined for the light and the dark theme", () => {
    const css = readFileSync("app/globals.css", "utf8");
    for (const main of expenses) {
      const variable = categoryColor(main.name).slice(4, -1);
      expect(css.split(`${variable}: #`), variable).toHaveLength(3);
    }
  });
});
