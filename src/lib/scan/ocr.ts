import type { Worker as OcrWorker } from "tesseract.js";
import { grayToCanvas, loadGray } from "./image";
import {
  scanImage,
  TARGET_LONG_SIDE,
  type ImageScan,
  type OcrLine,
  type Recognize,
} from "./pipeline";

/** Served by us, see scripts/copy-ocr-assets.mjs. Documents and engine stay off third-party hosts. */
const OCR_ASSETS = "/ocr/v7";

let engine: Promise<OcrWorker> | null = null;

/** Raised when the engine files could not be downloaded, usually because of the connection. */
export class OcrUnavailableError extends Error {}

function loadEngine(): Promise<OcrWorker> {
  engine ??= import("tesseract.js")
    .then(({ createWorker }) =>
      createWorker(["ind", "eng"], 1, {
        workerPath: `${OCR_ASSETS}/worker.min.js`,
        corePath: `${OCR_ASSETS}/core`,
        langPath: `${OCR_ASSETS}/lang`,
        workerBlobURL: false,
        // The default handler throws from the worker callback and would surface as a page error.
        errorHandler: () => {},
      })
    )
    .catch(() => {
      engine = null;
      throw new OcrUnavailableError();
    });
  return engine;
}

/** Starts the download early, while someone is still choosing or framing a photo. */
export function warmUpOcr(): void {
  loadEngine().catch(() => {});
}

/** Stops any reading in progress and frees the engine's memory. */
export function stopOcr(): void {
  const running = engine;
  engine = null;
  running?.then((worker) => worker.terminate()).catch(() => {});
}

export async function scanImageFile(
  file: Blob,
  onLines?: (lines: OcrLine[]) => void
): Promise<ImageScan> {
  const [image, worker] = await Promise.all([loadGray(file, TARGET_LONG_SIDE), loadEngine()]);
  const { PSM } = await import("tesseract.js");
  const recognize: Recognize = async (gray, mode) => {
    await worker.setParameters({
      tessedit_pageseg_mode: mode === "block" ? PSM.SINGLE_BLOCK : PSM.SINGLE_COLUMN,
    });
    const { data } = await worker.recognize(grayToCanvas(gray), {}, { blocks: true, text: true });
    return (data.blocks ?? [])
      .flatMap((block) => block.paragraphs)
      .flatMap((paragraph) => paragraph.lines)
      .map((line) => ({ text: line.text, confidence: line.confidence, box: line.bbox }));
  };
  return scanImage(image, recognize, onLines);
}
