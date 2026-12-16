import { describe, expect, it } from "vitest";
import { guessCategoryId } from "@/src/modules/scan/categorize";
import { buildReceiptDraft } from "@/src/modules/scan/drafts";
import { cleanOcrLine, pickReading, readReceiptLines } from "@/src/modules/scan/receipt-text";

const read = (text: string, confidence = 70) =>
  readReceiptLines(text.trim().split("\n").map((line) => ({ text: line, confidence })));

const CAFE = `
Cafe Contoh
Jl. Mawar No.20
Telp 021-33335800
Tanggal: 24-05-2023 16:45
Bakso
2 x 12,000 24,000
Cap Jay
3 x 17,000 51,000
Subtotal 75,000
Pajak 7,500
Total 82,500
TUNAI 100,000
Kembalian 17,500`;

describe("readReceiptLines", () => {
  it("reads a receipt whose numbers support each other", () => {
    const { totalConfirmed, transaction } = read(CAFE);
    expect(totalConfirmed).toBe(true);
    expect(transaction).toMatchObject({ totalText: "82500", merchant: "Cafe Contoh", type: "expense" });
    expect(transaction.dateText).toContain("24-05-2023");
    expect(transaction.items.map((i) => [i.name, i.amountText])).toEqual([
      ["Bakso", "24000"],
      ["Cap Jay", "51000"],
    ]);
    expect(transaction.charges).toEqual([{ label: "Pajak", amountText: "7500", isDiscount: false }]);
  });

  it("warns when the total line was misread", () => {
    const { totalConfirmed } = read(CAFE.replace("Total 82,500", "Total 82,300"));
    expect(totalConfirmed).toBe(false);
  });

  it("never takes cash, change, or a subtotal alone as a confirmed total", () => {
    expect(read("Toko\nSubtotal 75,000\nTUNAI 100,000").totalConfirmed).toBe(false);
    expect(read("Toko\nTotal 82,500").totalConfirmed).toBe(false);
  });

  it("trusts a single total only on clean print", () => {
    const text = "Kode Pembayaran 1212127753841\nTotal Pembayaran Rp24.000";
    expect(read(text, 95)).toMatchObject({ totalConfirmed: true, transaction: { totalText: "24000" } });
    expect(read(text, 60).totalConfirmed).toBe(false);
  });

  it("confirms fuel receipts from price and volume", () => {
    const reading = read(`PERTAMINA
Waktu : 27/10/2021 16:03:41
Harga/Liter: Rp. 9,000
Volume : (L) 27.77
Total Harga : Rp. 250,000`);
    expect(reading).toMatchObject({
      totalConfirmed: true,
      transaction: { totalText: "250000", merchant: "Pertamina", items: [] },
    });
  });

  it("reads the shop from its website and keeps addresses and deductions out of the items", () => {
    const { totalConfirmed, transaction } = read(`
KEC GEGER, KAB MADIUN, 63171
02.09.22-15:26
MINUMAN 320 2 11300 22,600
POPOK 34/M 1 58500 58,500
POTONGAN POPOK (10,000)
TOTAL : 71,100
KONTAK@INDOMARET.CO.ID`);
    expect(transaction.merchant).toBe("Indomaret");
    expect(transaction.items.map((i) => i.amountText)).toEqual(["22600", "58500"]);
    expect(transaction).toMatchObject({ totalText: "71100" });
    expect(totalConfirmed).toBe(true);
  });

  it("subtracts discounts", () => {
    const reading = read(`Indomaret
SUSU 2 11300 22,600
POPOK 1 58500 58,500
HARGA JUAL : 81,100
VOUCHER : (10,000)
TOTAL : 71,100
TUNAI : 71,100`);
    expect(reading).toMatchObject({ totalConfirmed: true, transaction: { totalText: "71100" } });
    expect(reading.transaction.charges[0]).toMatchObject({ amountText: "10000", isDiscount: true });
  });

  it("ignores phone, reference, and savings numbers", () => {
    const reading = read("Mobile 082162050417\nRef 202612113001\nTotal Penghematan Rp5.000");
    expect(reading.transaction.totalText).toBe("");
  });

  it("recognises money received and foreign currency", () => {
    expect(read("Transfer Masuk\nTotal Rp 50.000").transaction.type).toBe("income");
    expect(read("Hotel\nTotal CHF 54.50").transaction.currency).toBe("CHF");
    expect(read("Hotel $a\nTotal Rp 54.500").transaction.currency).toBeNull();
  });

  it("repairs misread keywords and digits", () => {
    expect(cleanOcrLine("Tora) Harga: Rp. 500,0C0")).toBe("total harga Rp. 500,000");
    expect(cleanOcrLine("Cash 300. 000")).toBe("cash 300.000");
  });
});

describe("pickReading", () => {
  it("does not trust passes that confirm different totals", () => {
    const a = read("Total 82,500\nTunai 82,500");
    const b = read("Total 32,500\nTunai 32,500");
    expect(a.totalConfirmed && b.totalConfirmed).toBe(true);
    expect(pickReading([a, b]).totalConfirmed).toBe(false);
    expect(pickReading([read("Total 9,000"), a]).transaction.totalText).toBe("82500");
  });
});

describe("buildReceiptDraft", () => {
  const ctx = { categories: [], accounts: [], todayIso: "2026-12-16" };
  it("marks an unconfirmed total", () => {
    const draft = buildReceiptDraft(read("Toko\n13/12/2026\nTotal 82,500"), ctx);
    expect(draft).toMatchObject({ amount: 82500, flags: ["check_amount"] });
    expect(buildReceiptDraft(read(CAFE), ctx).flags).toEqual([]);
  });
});

describe("guessCategoryId", () => {
  const categories = [
    { id: "fuel", name: "Fuel", type: "expense" as const, parentName: "Transportation" },
    { id: "food", name: "Food & Beverage", type: "expense" as const, parentName: null },
    { id: "salary", name: "Salary", type: "income" as const, parentName: null },
  ];
  it("uses keywords, falls back to the parent, and respects the type", () => {
    expect(guessCategoryId("PERTAMINA 34.40111", "expense", categories)).toBe("fuel");
    expect(guessCategoryId("Starbucks", "expense", categories)).toBe("food");
    expect(guessCategoryId("GAJI DES", "income", categories)).toBe("salary");
    expect(guessCategoryId("GAJI DES", "expense", categories)).toBeNull();
    expect(guessCategoryId("Toko Rezeki", "expense", categories)).toBeNull();
  });
});
