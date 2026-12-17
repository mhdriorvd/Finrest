import { describe, expect, it } from "vitest";
import { parseCsvText } from "@/src/lib/portability/read-spreadsheet";

describe("CSV parser for transaction import", () => {
  it("parses quoted commas, escaped quotes, and trims empty lines cleanly", () => {
    const sample = [
      'Tanggal,Tipe,Rekening,Kategori,"Nominal (IDR)",Catatan',
      '2026-12-01,income,BCA Gaji,Gaji,12000000,"Gaji ""Desember"", bersih"',
      "2026-12-03,expense,BCA Gaji,Makan,75000,Makan siang",
      "",
    ].join("\r\n");

    const rows = parseCsvText(sample);
    expect(rows).toHaveLength(3);
    expect(rows[0][4]).toBe("Nominal (IDR)");
    expect(rows[1][5]).toBe('Gaji "Desember", bersih');
    expect(rows[2][4]).toBe("75000");
  });
});
