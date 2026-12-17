import { describe, expect, it } from "vitest";
import { parseCsvText, spreadsheetCellToText } from "@/src/lib/portability/read-spreadsheet";
import type { DraftContext } from "@/src/modules/scan/drafts";
import { detectColumns, tableToDrafts } from "@/src/modules/scan/table";

const ctx: DraftContext = {
  todayIso: "2026-12-16",
  accounts: [],
  categories: [
    { id: "food", name: "Food & Beverage", type: "expense", parentName: null },
    { id: "salary", name: "Salary", type: "income", parentName: null },
  ],
};

function read(csv: string) {
  const rows = parseCsvText(csv.trim());
  const map = detectColumns(rows);
  if (!map) throw new Error("columns not found");
  return tableToDrafts(rows, map, ctx).drafts.map((d) => ({
    type: d.type, amount: d.amount, date: d.date, note: d.note, flags: d.flags, categoryId: d.categoryId,
  }));
}

describe("spreadsheet cells", () => {
  it("splits on semicolons when the first line uses them", () => {
    expect(parseCsvText("Tanggal;Nominal\n13/12/2026;10.900,00")).toEqual([
      ["Tanggal", "Nominal"],
      ["13/12/2026", "10.900,00"],
    ]);
    expect(parseCsvText('"a;b",c\n1,2')).toEqual([["a;b", "c"], ["1", "2"]]);
  });

  it("writes numbers as whole rupiah", () => {
    expect(spreadsheetCellToText(3333.333)).toBe("3333");
    expect(spreadsheetCellToText(-45000)).toBe("-45000");
    expect(spreadsheetCellToText(new Date("2026-12-13T00:00:00Z"))).toBe("2026-12-13");
    expect(spreadsheetCellToText(null)).toBe("");
  });
});

describe("tableToDrafts", () => {
  it("reads a bank export with a preamble, debit and credit columns, and balances", () => {
    expect(
      read(`
Rekening;1234567890
Periode;01/12/2026 - 31/12/2026
Tanggal;Keterangan;Debit;Kredit;Saldo
01/12;SALDO AWAL;;;1.000.000,00
02/12;MAKAN SIANG;45.000,00;0,00;955.000,00
03/12;GAJI PT CONTOH;0,00;5.000.000,00;5.955.000,00
;SALDO AKHIR;;;5.955.000,00
;TOTAL;45.000,00;5.000.000,00;`)
    ).toEqual([
      { type: "expense", amount: 45000, date: "2026-12-02", note: "MAKAN SIANG", flags: [], categoryId: "food" },
      { type: "income", amount: 5000000, date: "2026-12-03", note: "GAJI PT CONTOH", flags: [], categoryId: "salary" },
    ]);
  });

  it("uses an unnamed DB/CR column", () => {
    const rows = read(`
Tanggal Transaksi,Keterangan,Cabang,Jumlah,,Saldo
'13/12/2026,TOKO A,0000,"50,000.00",DB,"950,000.00"
'14/12/2026,TOKO B,0000,"70,000.00",CR,"1,020,000.00"
Saldo Awal,=,"1,000,000.00"
Mutasi Debet,=,"50,000.00"`);
    expect(rows.map((r) => [r.type, r.amount, r.date])).toEqual([
      ["expense", 50000, "2026-12-13"],
      ["income", 70000, "2026-12-14"],
    ]);
  });

  it("uses signs, and asks when nothing tells the direction", () => {
    expect(
      read("Date,Description,Amount\n2026-12-01,A,-10000\n2026-12-02,B,20000").map((r) => [r.type, r.flags])
    ).toEqual([["expense", []], ["income", []]]);
    expect(read("Date,Description,Amount\n2026-12-01,A,10000")[0]).toMatchObject({
      type: "expense",
      flags: ["needs_check"],
    });
  });

  it("keeps a row whose amount is broken", () => {
    expect(read("Tanggal,Tipe,Nominal\n13/12/2026,keluar,???")[0]).toMatchObject({
      amount: null,
      flags: ["check_amount"],
    });
  });

  it("reads Finrest's own export, including the category", () => {
    const [row, transfer] = read(
      "Date,Type,Account,Category,Amount (IDR),Admin Fee,Note\n2026-12-01,expense,BCA,Food & Beverage,75000,0,Siang\n2026-12-02,transfer,BCA,,90000,0,Ke tabungan"
    );
    expect(row).toEqual({ type: "expense", amount: 75000, date: "2026-12-01", note: "Siang", flags: [], categoryId: "food" });
    expect(transfer.flags).toContain("needs_check");
  });

  it("reads a file without a header, and gives up when two columns could be the amount", () => {
    expect(read("13/12/2026,Bakso,25000\n14/12/2026,Es teh,5000").map((r) => [r.note, r.amount])).toEqual([
      ["Bakso", 25000],
      ["Es teh", 5000],
    ]);
    expect(detectColumns([["13/12/2026", "Bakso", "25000", "975000"]])).toBeNull();
    expect(detectColumns([["a", "b"], ["c", "d"]])).toBeNull();
  });
});
