import type { PDFDocumentProxy } from "pdfjs-dist";
import type { StatementLine } from "@/src/modules/scan/statement-text";
import { TARGET_LONG_SIDE } from "./pipeline";
import { groupTextLines } from "./text-lines";

export type PdfPage = { kind: "text"; lines: StatementLine[] } | { kind: "image"; image: Blob };

export interface PdfFile {
  pageCount: number;
  readPage(index: number): Promise<PdfPage>;
  close(): void;
}

export class PdfPasswordError extends Error {
  constructor(readonly wrong: boolean) {
    super("This PDF needs a password.");
  }
}

/** Scanned pages carry no text, or only a stamp added by the scanner. */
const MIN_TEXT_LENGTH = 20;

async function renderPage(pdf: PDFDocumentProxy, pageNumber: number): Promise<Blob> {
  const page = await pdf.getPage(pageNumber);
  const { width, height } = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: TARGET_LONG_SIDE / Math.max(width, height) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvas, viewport }).promise;
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not render the page.");
  return blob;
}

/** Opens a PDF on this device. The password never leaves the browser. */
export async function openPdf(file: Blob, password?: string): Promise<PdfFile> {
  // The legacy build also runs on older iPhones.
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  // Served by us, see scripts/copy-ocr-assets.mjs.
  const assets = `/ocr/pdf-${pdfjs.version}`;
  pdfjs.GlobalWorkerOptions.workerSrc = `${assets}/pdf.worker.min.mjs`;

  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    password,
    wasmUrl: `${assets}/wasm/`,
  });
  let pdf: PDFDocumentProxy;
  try {
    pdf = await task.promise;
  } catch (error) {
    void task.destroy();
    if (error instanceof Error && error.name === "PasswordException") {
      throw new PdfPasswordError(password !== undefined);
    }
    throw error;
  }

  return {
    pageCount: pdf.numPages,
    async readPage(index) {
      const page = await pdf.getPage(index + 1);
      const content = await page.getTextContent();
      const items = content.items.flatMap((item) =>
        "str" in item
          ? [{ str: item.str, x: item.transform[4], y: item.transform[5], width: item.width }]
          : []
      );
      const length = items.reduce((sum, item) => sum + item.str.trim().length, 0);
      return length >= MIN_TEXT_LENGTH
        ? { kind: "text", lines: groupTextLines(items) }
        : { kind: "image", image: await renderPage(pdf, index + 1) };
    },
    close: () => void task.destroy(),
  };
}
