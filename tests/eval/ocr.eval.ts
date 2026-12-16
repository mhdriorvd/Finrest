import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { createWorker, PSM } from "tesseract.js";
import { rgbaToGray, type GrayImage } from "@/src/lib/scan/pixels";
import { scanImage, TARGET_LONG_SIDE, type Recognize } from "@/src/lib/scan/pipeline";
import { buildReceiptDraft } from "@/src/modules/scan/drafts";

/** On-device OCR accuracy on the private samples. Needs ffmpeg. Nothing leaves this machine. */
const DIR = path.resolve(process.cwd(), "tests/eval/private");
const LANG = path.resolve(process.cwd(), "public/ocr/v7/lang");

interface Expected {
  file: string;
  total: number | null;
  date: string | null;
  scored: boolean;
}

function loadGray(file: string): GrayImage {
  const size = execFileSync("ffprobe", [
    "-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", file,
  ]).toString().trim().split(",").map(Number);
  const scale = TARGET_LONG_SIDE / Math.max(...size);
  const [width, height] = size.map((s) => Math.round(s * scale));
  const rgba = execFileSync(
    "ffmpeg",
    ["-v", "error", "-i", file, "-vf", `scale=${width}:${height}:flags=bicubic`, "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
    { maxBuffer: 1 << 28 }
  );
  return rgbaToGray(rgba, width, height);
}

const toPgm = ({ data, width, height }: GrayImage) =>
  Buffer.concat([Buffer.from(`P5\n${width} ${height}\n255\n`), Buffer.from(data)]);

it("never reports a wrong total without a warning", async () => {
  const samples = JSON.parse(fs.readFileSync(path.join(DIR, "expected.json"), "utf8")) as Expected[];
  const worker = await createWorker(["ind", "eng"], 1, { langPath: LANG, cacheMethod: "none" });
  const recognize: Recognize = async (image, mode) => {
    await worker.setParameters({ tessedit_pageseg_mode: mode === "block" ? PSM.SINGLE_BLOCK : PSM.SINGLE_COLUMN });
    const { data } = await worker.recognize(toPgm(image), {}, { blocks: true, text: true });
    return (data.blocks ?? []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines).map((l) => ({
      text: l.text, confidence: l.confidence, box: l.bbox,
    }));
  };

  const report: string[] = [];
  let correct = 0, filled = 0, scored = 0, dates = 0, dated = 0;
  const silentlyWrong: string[] = [];
  for (const sample of samples) {
    const started = performance.now();
    const scan = await scanImage(loadGray(path.join(DIR, sample.file)), recognize);
    const draft = buildReceiptDraft(scan.reading, { categories: [], accounts: [], todayIso: "2026-12-16" });
    const ok = draft.amount === sample.total;
    const warned = draft.flags.includes("check_amount") || draft.flags.includes("foreign_currency");
    if (!ok && !warned) silentlyWrong.push(sample.file);
    if (sample.scored) {
      scored += 1;
      correct += ok ? 1 : 0;
      filled += ok && !warned ? 1 : 0;
      if (sample.date) { dated += 1; dates += draft.date === sample.date ? 1 : 0; }
    }
    report.push(
      `${sample.file.padEnd(28)} ${sample.scored ? " " : "*"} ${ok ? "ok  " : "MISS"} got=${draft.amount} want=${sample.total} ` +
        `| date ${draft.date === sample.date ? "ok" : `${draft.date} want ${sample.date}`} | "${draft.merchant}" items=${draft.items.length} [${draft.flags}] ${((performance.now() - started) / 1000).toFixed(1)}s`
    );
    if (process.env.OCR_EVAL_TEXT) report.push(scan.lines.map((l) => `      ${Math.round(l.confidence)} ${l.text.trim()}`).join("\n"));
  }
  await worker.terminate();
  report.push(`SCORE total ${correct}/${scored}, of which ${filled} without a warning; date ${dates}/${dated}; silently wrong: ${silentlyWrong.length}`);
  fs.writeFileSync(path.join(DIR, "ocr-report.txt"), `${report.join("\n")}\n`);
  expect(silentlyWrong).toEqual([]);
});
