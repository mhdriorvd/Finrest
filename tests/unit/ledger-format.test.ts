import { afterEach, describe, expect, it } from "vitest";
import { formatAmount, formatShortDate, setActiveCurrency } from "@/src/lib/format/currency";
import { dailySpending, ledgerDayHeading, otherAccountLabel } from "@/src/lib/format/ledger";

const now = new Date(2026, 11, 17);

afterEach(() => setActiveCurrency("IDR"));

describe("formatAmount", () => {
  it("groups digits without the currency symbol", () => {
    expect(formatAmount(15600000)).toBe("15.600.000");
    setActiveCurrency("USD");
    expect(formatAmount(15600000)).toBe("15,600,000");
  });

  it("hides the digits in privacy mode", () => {
    expect(formatAmount(15600000, true)).toBe("••••••");
  });
});

describe("formatShortDate", () => {
  it("leaves the year out only for the current year", () => {
    expect(formatShortDate("2026-12-14", { now })).toBe("Dec 14");
    expect(formatShortDate("2026-12-14", { now, weekday: true })).toBe("Mon, Dec 14");
    expect(formatShortDate("2025-12-14", { now })).toBe("Dec 14, 2025");
  });
});

describe("ledgerDayHeading", () => {
  it("names today and yesterday, also across a month", () => {
    expect(ledgerDayHeading("2026-12-17", now)).toBe("Today");
    expect(ledgerDayHeading("2026-12-16", now)).toBe("Yesterday");
    expect(ledgerDayHeading("2026-11-30", new Date(2026, 11, 1))).toBe("Yesterday");
    expect(ledgerDayHeading("2026-12-14", now)).toBe("Mon, Dec 14");
  });
});

describe("dailySpending", () => {
  const tx = (type: "income" | "expense" | "transfer" | "debt_payment", amount: number, adminFee = 0) => ({
    type,
    amount,
    adminFee,
  });

  it("adds up the day's expenses and leaves income and transfers out", () => {
    expect(dailySpending([tx("expense", 50000), tx("debt_payment", 20000), tx("income", 900000), tx("transfer", 70000)])).toBe(70000);
  });

  it("counts fees, so the days add up to the month's Out", () => {
    expect(dailySpending([tx("expense", 50000, 1000), tx("expense", 20000), tx("transfer", 70000, 2500)])).toBe(73500);
  });

  it("is empty when one expense already says it all", () => {
    expect(dailySpending([tx("expense", 50000), tx("income", 900000)])).toBeNull();
    expect(dailySpending([])).toBeNull();
  });
});

describe("otherAccountLabel", () => {
  const transfer = { accountId: "a", accountName: "BCA", destinationAccountId: "b", destinationAccountName: "GoPay" };
  const single = { accountId: "a", accountName: "BCA", destinationAccountId: null, destinationAccountName: null };

  it("shows the accounts while all of them are listed", () => {
    expect(otherAccountLabel(single, "")).toBe("BCA");
    expect(otherAccountLabel(transfer, "")).toBe("BCA → GoPay");
  });

  it("keeps only the other side once one account is chosen", () => {
    expect(otherAccountLabel(single, "a")).toBe("");
    expect(otherAccountLabel(transfer, "a")).toBe("To GoPay");
    expect(otherAccountLabel(transfer, "b")).toBe("From BCA");
  });
});
