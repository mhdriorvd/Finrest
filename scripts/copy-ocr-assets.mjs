// Serves the OCR engine from our own domain instead of the CDN tesseract.js defaults to.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const modules = path.join(root, "node_modules");
// Bump together with OCR_ASSETS in src/lib/scan/ocr.ts: browsers cache this folder forever.
const target = path.join(root, "public/ocr/v7");
const files = [
  ["tesseract.js/dist/worker.min.js", "worker.min.js"],
  ...["", "-simd", "-relaxedsimd"].map((variant) => [
    `tesseract.js-core/tesseract-core${variant}-lstm.wasm.js`,
    `core/tesseract-core${variant}-lstm.wasm.js`,
  ]),
  ...["ind", "eng"].map((lang) => [
    `@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`,
    `lang/${lang}.traineddata.gz`,
  ]),
];
for (const [from, to] of files) {
  const destination = path.join(target, to);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(path.join(modules, from), destination);
}
