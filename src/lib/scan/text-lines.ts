import type { StatementLine } from "@/src/modules/scan/statement-text";

export interface PositionedText {
  str: string;
  x: number;
  /** Measured from the bottom of the page, as PDF does. */
  y: number;
  width: number;
}

const SAME_LINE = 3;
const CELL_GAP = 9;

/** Rebuilds printed lines from loose pieces of PDF text: top to bottom, left to right. */
export function groupTextLines(items: PositionedText[]): StatementLine[] {
  const rows: { y: number; items: PositionedText[] }[] = [];
  for (const item of [...items].sort((a, b) => b.y - a.y)) {
    if (!item.str.trim()) continue;
    const row = rows[rows.length - 1];
    if (row && row.y - item.y <= SAME_LINE) row.items.push(item);
    else rows.push({ y: item.y, items: [item] });
  }
  return rows.map((row) => {
    const cells: StatementLine["cells"] = [];
    for (const item of row.items.sort((a, b) => a.x - b.x)) {
      const text = item.str.trim();
      const x1 = item.x + item.width;
      const last = cells[cells.length - 1];
      const gap = last ? item.x - last.x1 : Infinity;
      if (last && gap < CELL_GAP) {
        // Some PDFs place every letter on its own; a real space leaves a visible gap.
        last.text += gap > 1 || /^\s/.test(item.str) ? ` ${text}` : text;
        last.x1 = Math.max(last.x1, x1);
      } else {
        cells.push({ text, x0: item.x, x1 });
      }
    }
    return { text: cells.map((cell) => cell.text).join(" "), cells };
  });
}
