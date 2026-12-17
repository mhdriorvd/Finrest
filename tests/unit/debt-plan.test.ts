import { describe, expect, it } from "vitest";
import { compareDebtStrategies, type DebtInput } from "@/src/lib/finance/debt-engine";
import {
  EMPTY_DEBT_PLAN,
  describePlanLead,
  findCheaperOrder,
  formatDuration,
  ordinalDay,
  parseDebtPlan,
} from "@/src/lib/finance/debt-plan";

const debt = (id: string, remaining: number, rate: number, minimum: number): DebtInput => ({
  id,
  name: id,
  principalAmount: remaining,
  remainingAmount: remaining,
  annualInterestRate: rate,
  interestType: "effective",
  minimumPayment: minimum,
  customPriority: 1,
});
const money = (n: number) => `#${n}`;
const compare = (debts: DebtInput[], extra = 0) => compareDebtStrategies(debts, extra, "2026-12");

describe("debt plan", () => {
  it("reads back a stored plan and drops anything it does not know", () => {
    expect(parseDebtPlan('{"extra":"500000","order":"snowball"}')).toEqual({
      extra: "500000",
      order: "snowball",
    });
    for (const raw of [null, "", "not json", "5", "[]", '{"extra":500000,"order":"minimum_only"}', '{"extra":"-1"}']) {
      expect(parseDebtPlan(raw)).toEqual(EMPTY_DEBT_PLAN);
    }
  });

  it("writes the day of the month as it is said", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 20, 21, 22, 23, 30, 31].map(ordinalDay)).toEqual([
      "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "20th", "21st", "22nd", "23rd", "30th", "31st",
    ]);
  });

  it("writes a long time in years", () => {
    expect([1, 2, 12, 13, 24, 98].map(formatDuration)).toEqual([
      "1 month", "2 months", "1 year", "1 year 1 month", "2 years", "8 years 2 months",
    ]);
  });

  it("says how much sooner the plan is done than the minimum payments", () => {
    const debts = [debt("card", 6_200_000, 21, 450_000), debt("motor", 11_250_000, 12, 980_000)];
    expect(describePlanLead(compare(debts), "avalanche", money)).toBe("2 months sooner than minimum only");
    expect(describePlanLead(compare(debts, 1_000_000), "avalanche", money)).toBe("8 months sooner than minimum only");
    // One debt and nothing extra is the same as the minimum.
    expect(describePlanLead(compare([debts[0]!]), "avalanche", money)).toBe("Pay a little extra to finish sooner");
  });

  it("does not compare with minimum payments that never finish", () => {
    const growing = [debt("loan", 10_000_000, 36, 200_000)];
    expect(describePlanLead(compare(growing), "avalanche", money)).toBeNull();
    expect(describePlanLead(compare(growing, 2_000_000), "avalanche", money)).toBe(
      "The minimum payments alone do not finish it"
    );
  });

  it("points at a cheaper order only when there is one", () => {
    const debts = [debt("card", 28_000_000, 24, 1_200_000), debt("paylater", 2_000_000, 8, 300_000)];
    const result = compare(debts, 1_000_000);
    expect(findCheaperOrder(result, "avalanche")).toBeNull();
    const hint = findCheaperOrder(result, "snowball");
    expect(hint?.order).toBe("avalanche");
    expect(hint?.saved).toBe(result.snowball.totalInterestPaid - result.avalanche.totalInterestPaid);
  });
});
