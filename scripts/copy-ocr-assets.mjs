// Serves the OCR engine and PDF reader from our own domain instead of a CDN.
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
const { version } = JSON.parse(
  fs.readFileSync(path.join(modules, "pdfjs-dist/package.json"), "utf8")
);
const pdfFiles = [
  ["legacy/build/pdf.worker.min.mjs", "pdf.worker.min.mjs"],
  // Decoders for the image formats scanners use.
  ...["jbig2.wasm", "openjpeg.wasm", "qcms_bg.wasm"].map((name) => [`wasm/${name}`, `wasm/${name}`]),
].map(([from, to]) => [`pdfjs-dist/${from}`, `../pdf-${version}/${to}`]);

for (const [from, to] of [...files, ...pdfFiles]) {
  const destination = path.join(target, to);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(path.join(modules, from), destination);
}
