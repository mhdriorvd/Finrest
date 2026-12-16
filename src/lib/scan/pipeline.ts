import { pickReading, readReceiptLines, type ReceiptReading } from "@/src/modules/scan/receipt-text";
import { cropAndScale, findPaper, flattenLight, rotateQuarter, type GrayImage } from "./pixels";

export const TARGET_LONG_SIDE = 2000;

export interface OcrLine {
  text: string;
  confidence: number;
  box: { x0: number; y0: number; x1: number; y1: number };
}

export type Recognize = (image: GrayImage, mode: "block" | "column") => Promise<OcrLine[]>;

export interface ImageScan {
  reading: ReceiptReading;
  lines: OcrLine[];
}

function meanConfidence(lines: OcrLine[]): number {
  let weight = 0;
  let sum = 0;
  for (const line of lines) {
    const length = line.text.trim().length;
    weight += length;
    sum += length * line.confidence;
  }
  return weight ? sum / weight : 0;
}

/** Extra passes stop after this, so a hopeless photo does not keep someone waiting. */
const EXTRA_PASS_BUDGET_MS = 12_000;

/**
 * Reads once, and spends extra passes only when the total is not yet confirmed.
 * Boxes in the result and in `onLines` are fractions of the source image (0 to 1).
 */
export async function scanImage(
  original: GrayImage,
  recognize: Recognize,
  onLines?: (lines: OcrLine[]) => void
): Promise<ImageScan> {
  const started = performance.now();
  const hasTime = () => performance.now() - started < EXTRA_PASS_BUDGET_MS;
  const full = { x: 0, y: 0, width: original.width, height: original.height };
  const region = findPaper(original) ?? full;
  let source = region === full ? original : cropAndScale(original, region, TARGET_LONG_SIDE);
  let image = flattenLight(source);
  let lines = await recognize(image, "block");

  const scaleX = region.width / image.width / original.width;
  const scaleY = region.height / image.height / original.height;
  onLines?.(
    lines.map((line) => ({
      ...line,
      box: {
        x0: region.x / original.width + line.box.x0 * scaleX,
        x1: region.x / original.width + line.box.x1 * scaleX,
        y0: region.y / original.height + line.box.y0 * scaleY,
        y1: region.y / original.height + line.box.y1 * scaleY,
      },
    }))
  );

  const readings = [readReceiptLines(lines)];
  if (readings[0].totalConfirmed) return { reading: readings[0], lines };

  if (meanConfidence(lines) < 60) {
    for (const clockwise of [true, false]) {
      if (!hasTime()) break;
      const turned = rotateQuarter(image, clockwise);
      const turnedLines = await recognize(turned, "block");
      if (meanConfidence(turnedLines) > meanConfidence(lines) + 10) {
        image = turned;
        source = rotateQuarter(source, clockwise);
        lines = turnedLines;
        readings.unshift(readReceiptLines(turnedLines));
        break;
      }
    }
  }
  const confirmed = () => readings.some((r) => r.totalConfirmed);
  if (!confirmed() && hasTime()) readings.push(readReceiptLines(await recognize(source, "block")));
  if (!confirmed() && hasTime()) readings.push(readReceiptLines(await recognize(image, "column")));
  return { reading: pickReading(readings), lines };
}
