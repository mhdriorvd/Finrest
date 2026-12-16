/** Plain pixel work, free of browser APIs so the accuracy check can run the same code. */
export interface GrayImage {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export function rgbaToGray(rgba: ArrayLike<number>, width: number, height: number): GrayImage {
  const data = new Uint8ClampedArray(width * height);
  for (let i = 0, p = 0; i < data.length; i += 1, p += 4) {
    data[i] = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
  }
  return { data, width, height };
}

/** Divides each pixel by its surroundings, which removes shadows and uneven light. */
export function flattenLight({ data, width, height }: GrayImage): GrayImage {
  const stride = width + 1;
  const integral = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let rowSum = 0;
    for (let x = 0; x < width; x += 1) {
      rowSum += data[y * width + x];
      integral[(y + 1) * stride + x + 1] = integral[y * stride + x + 1] + rowSum;
    }
  }
  const radius = Math.max(12, Math.round(Math.min(width, height) / 24));
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y += 1) {
    const top = Math.max(0, y - radius);
    const bottom = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x += 1) {
      const left = Math.max(0, x - radius);
      const right = Math.min(width, x + radius + 1);
      const sum =
        integral[bottom * stride + right] -
        integral[top * stride + right] -
        integral[bottom * stride + left] +
        integral[top * stride + left];
      const mean = sum / ((bottom - top) * (right - left));
      const ratio = data[y * width + x] / Math.max(mean, 1);
      // Paper lands near 1 and becomes white; ink falls well below it.
      out[y * width + x] = ((ratio - 0.45) / 0.5) * 255;
    }
  }
  return { data: out, width, height };
}

export function rotateQuarter({ data, width, height }: GrayImage, clockwise: boolean): GrayImage {
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const nx = clockwise ? height - 1 - y : y;
      const ny = clockwise ? x : width - 1 - x;
      out[ny * height + nx] = data[y * width + x];
    }
  }
  return { data: out, width: height, height: width };
}

export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Cuts out a region and scales it so its longest side matches `longSide`. */
export function cropAndScale(source: GrayImage, region: Region, longSide: number): GrayImage {
  const scale = longSide / Math.max(region.width, region.height);
  const width = Math.max(1, Math.round(region.width * scale));
  const height = Math.max(1, Math.round(region.height * scale));
  const data = new Uint8ClampedArray(width * height);
  const maxX = source.width - 1;
  const maxY = source.height - 1;
  for (let y = 0; y < height; y += 1) {
    const sy = Math.min(maxY, region.y + y / scale);
    const y0 = Math.floor(sy);
    const y1 = Math.min(maxY, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < width; x += 1) {
      const sx = Math.min(maxX, region.x + x / scale);
      const x0 = Math.floor(sx);
      const x1 = Math.min(maxX, x0 + 1);
      const fx = sx - x0;
      const top = source.data[y0 * source.width + x0] * (1 - fx) + source.data[y0 * source.width + x1] * fx;
      const bottom = source.data[y1 * source.width + x0] * (1 - fx) + source.data[y1 * source.width + x1] * fx;
      data[y * width + x] = top * (1 - fy) + bottom * fy;
    }
  }
  return { data, width, height };
}

function otsuThreshold(data: Uint8ClampedArray): number {
  const histogram = new Array<number>(256).fill(0);
  for (const value of data) histogram[value] += 1;
  const sum = histogram.reduce((total, count, value) => total + count * value, 0);
  let best = 127;
  let bestSpread = 0;
  let darkCount = 0;
  let darkSum = 0;
  for (let t = 0; t < 256; t += 1) {
    darkCount += histogram[t];
    darkSum += t * histogram[t];
    const brightCount = data.length - darkCount;
    if (!darkCount || !brightCount) continue;
    const gap = darkSum / darkCount - (sum - darkSum) / brightCount;
    const spread = darkCount * brightCount * gap * gap;
    if (spread > bestSpread) {
      bestSpread = spread;
      best = t;
    }
  }
  return best;
}

/** Finds the bright sheet of paper, or null when it already fills the photo or is unclear. */
export function findPaper(source: GrayImage): Region | null {
  const small = cropAndScale(
    source,
    { x: 0, y: 0, width: source.width, height: source.height },
    160
  );
  const { width, height } = small;
  const threshold = otsuThreshold(small.data);
  const seen = new Uint8Array(small.data.length);
  let best = { count: 0, left: 0, right: 0, top: 0, bottom: 0 };
  for (let start = 0; start < seen.length; start += 1) {
    if (seen[start] || small.data[start] <= threshold) continue;
    const blob = { count: 0, left: width, right: 0, top: height, bottom: 0 };
    const stack = [start];
    seen[start] = 1;
    while (stack.length > 0) {
      const at = stack.pop()!;
      const x = at % width;
      const y = (at - x) / width;
      blob.count += 1;
      blob.left = Math.min(blob.left, x);
      blob.right = Math.max(blob.right, x);
      blob.top = Math.min(blob.top, y);
      blob.bottom = Math.max(blob.bottom, y);
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const next = ny * width + nx;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        if (seen[next] || small.data[next] <= threshold) continue;
        seen[next] = 1;
        stack.push(next);
      }
    }
    if (blob.count > best.count) best = blob;
  }

  const boxWidth = best.right - best.left + 1;
  const boxHeight = best.bottom - best.top + 1;
  const share = (boxWidth * boxHeight) / (width * height);
  const solid = best.count / (boxWidth * boxHeight);
  if (share < 0.08 || share > 0.8 || solid < 0.5) return null;
  // A strip along the edges is usually the table, not the receipt.
  const edges = [
    best.left === 0,
    best.top === 0,
    best.right === width - 1,
    best.bottom === height - 1,
  ].filter(Boolean).length;
  if (edges >= 2 && share < 0.5) return null;

  const scale = source.width / width;
  const margin = 2;
  const x = Math.max(0, (best.left - margin) * scale);
  const y = Math.max(0, (best.top - margin) * scale);
  return {
    x,
    y,
    width: Math.min(source.width - x, (boxWidth + margin * 2) * scale),
    height: Math.min(source.height - y, (boxHeight + margin * 2) * scale),
  };
}
