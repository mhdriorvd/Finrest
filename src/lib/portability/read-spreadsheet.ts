"use client";

import { readSheet } from "read-excel-file/browser";

/** Excel writes semicolons in locales where the comma is the decimal mark, such as Indonesia. */
function detectDelimiter(csvText: string): "," | ";" {
  for (const line of csvText.split("\n")) {
    const unquoted = line.replace(/"[^"]*"/g, "");
    const semicolons = unquoted.split(";").length;
    const commas = unquoted.split(",").length;
    if (semicolons > 1 || commas > 1) return semicolons > commas ? ";" : ",";
  }
  return ",";
}

/** Numbers become whole rupiah, so "3333.333" is never mistaken for 3,333,333. */
export function spreadsheetCellToText(cell: unknown): string {
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  if (typeof cell === "number") return String(Math.round(cell));
  return cell === null || cell === undefined ? "" : String(cell).trim();
}

export function parseCsvText(csvText: string): string[][] {
  const delimiter = detectDelimiter(csvText);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = "";
    } else if (ch !== "\r") {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) {
    rows.push(row);
  }
  return rows;
}

export async function parseSpreadsheetFile(file: File): Promise<string[][]> {
  if (file.name.toLowerCase().endsWith(".csv")) {
    const text = await file.text();
    return parseCsvText(text);
  }
  const rawRows = await readSheet(file);
  return rawRows.map((row) => row.map(spreadsheetCellToText));
}
