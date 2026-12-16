import { rgbaToGray, type GrayImage } from "./pixels";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Decodes a photo upright and scales its longest side to `longSide`. */
export async function loadGray(file: Blob, longSide: number): Promise<GrayImage> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const scale = longSide / Math.max(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Canvas is not available.");
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    return rgbaToGray(data, canvas.width, canvas.height);
  } finally {
    bitmap.close();
  }
}

export function grayToCanvas({ data, width, height }: GrayImage): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available.");
  const image = context.createImageData(width, height);
  for (let i = 0, p = 0; i < data.length; i += 1, p += 4) {
    image.data[p] = image.data[p + 1] = image.data[p + 2] = data[i];
    image.data[p + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}
