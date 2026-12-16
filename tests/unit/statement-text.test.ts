import { describe, expect, it } from "vitest";
import { groupTextLines } from "@/src/lib/scan/text-lines";
import { buildStatementResult } from "@/src/modules/scan/drafts";
import { readStatement, type StatementLine } from "@/src/modules/scan/statement-text";

const ctx = { todayIso: "2026-12-16", categories: [], accounts: [] };
const plain = (text: string): StatementLine[] =>
  text.trim().split("\n").map((line) => ({ text: line.trim(), cells: [] }));

function read(lines: StatementLine[]) {
  const reading = readStatement(lines);
  if (!reading) throw new Error("not a statement");
  const result = buildStatementResult(reading, ctx);
  return {
    balanceMismatch: result.balanceMismatch,
    rows: result.drafts.map((d) => [d.date, d.type, d.amount, d.note, d.flags.join()]),
  };
}

const STATEMENT = `
PERIODE : 01/12/2026 - 31/12/2026
TANGGAL KETERANGAN CBG MUTASI SALDO
01/12 SALDO AWAL 100,000.00
02/12 TRSF E-BANKING DB 0212/FTSCY/WS95031 30,000.00 DB 70,000.00
TOKO CONTOH
05/12 SETORAN TUNAI 50,000.00 120,000.00
Bersambung ke halaman berikut
SALDO AKHIR : 120,000.00`;

describe("readStatement", () => {
  it("reads rows, details, and direction from markers or the running balance", () => {
    const result = read(plain(STATEMENT));
    expect(result.rows).toEqual([
      ["2026-12-02", "expense", 30000, "TRSF E-BANKING DB 0212/FTSCY/WS95031 TOKO CONTOH", ""],
      ["2026-12-05", "income", 50000, "SETORAN TUNAI", ""],
    ]);
    expect(result.balanceMismatch).toBe(false);
  });

  it("warns when a row is missing, but not when no balance is printed", () => {
    const missing = STATEMENT.replace(/05\/12.*\n/, "");
    expect(read(plain(missing)).balanceMismatch).toBe(true);
    expect(read(plain(missing.replace(/SALDO AKHIR.*/, ""))).balanceMismatch).toBe(false);
  });

  it("places short dates in a period that crosses new year", () => {
    const { rows } = read(plain(`
Periode 15 Des 2025 - 14 Jan 2026
28/12 KOPI 20.000,00 DB
03/01 GAJI 900.000,00 CR
05/01 TIKET 10.000,00`));
    expect(rows.map((r) => [r[0], r[1], r[4]])).toEqual([
      ["2025-12-28", "expense", ""],
      ["2026-01-03", "income", ""],
      ["2026-01-05", "expense", "needs_check"],
    ]);
  });

  it("uses the position of the debit and credit columns", () => {
    const cell = (str: string, x: number, y: number) => ({ str, x, y, width: str.length * 5 });
    const lines = groupTextLines([
      cell("Tanggal", 10, 700), cell("Uraian", 80, 700), cell("Debit", 300, 700), cell("Kredit", 400, 700), cell("Saldo", 500, 700),
      cell("500.000", 395, 680.6), cell("02 Des 2026", 10, 680), cell("Transfer masuk", 80, 680), cell("700.000", 495, 680),
      cell("03 Des 2026", 10, 660), cell("Belanja", 80, 660), cell("45.000", 298, 660), cell("655.000", 495, 660),
    ]);
    expect(lines[1].text).toBe("02 Des 2026 Transfer masuk 500.000 700.000");
    expect(read(lines).rows).toEqual([
      ["2026-12-02", "income", 500000, "Transfer masuk", ""],
      ["2026-12-03", "expense", 45000, "Belanja", ""],
    ]);
  });

  it("does not take a receipt for a statement", () => {
    expect(readStatement(plain("TOKO\n13/12/2026 10:22\nRoti 12.000\nTotal 12.000"))).toBeNull();
  });
});
