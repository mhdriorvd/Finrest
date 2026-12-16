import { describe, expect, it } from "vitest";
import { cropAndScale, findPaper, flattenLight, rotateQuarter, type GrayImage } from "@/src/lib/scan/pixels";

const image = (width: number, height: number, at: (x: number, y: number) => number): GrayImage => ({
  width,
  height,
  data: Uint8ClampedArray.from({ length: width * height }, (_, i) => at(i % width, Math.floor(i / width))),
});

describe("pixels", () => {
  it("rotates back to the original", () => {
    const source = image(3, 2, (x, y) => y * 3 + x);
    const turned = rotateQuarter(source, true);
    expect([turned.width, turned.height]).toEqual([2, 3]);
    expect(Array.from(turned.data)).toEqual([3, 0, 4, 1, 5, 2]);
    expect(rotateQuarter(turned, false)).toEqual(source);
  });

  it("removes a shadow but keeps ink dark", () => {
    const paper = image(200, 200, (x, y) => (x === 50 && y % 4 ? 40 : x === 150 && y % 4 ? 20 : x < 100 ? 220 : 110));
    const flat = flattenLight(paper);
    expect(flat.data[10 * 200 + 20]).toBeGreaterThan(220);
    expect(flat.data[10 * 200 + 180]).toBeGreaterThan(220);
    expect(flat.data[10 * 200 + 50]).toBeLessThan(60);
    expect(flat.data[10 * 200 + 150]).toBeLessThan(60);
  });

  it("finds a sheet of paper on a dark table", () => {
    const photo = image(400, 600, (x, y) => (x >= 120 && x < 280 && y >= 100 && y < 500 ? 230 : 40));
    const region = findPaper(photo)!;
    expect(region.x).toBeGreaterThan(95);
    expect(region.x).toBeLessThan(121);
    expect(region.x + region.width).toBeGreaterThan(279);
    expect(region.y + region.height).toBeGreaterThan(499);
    expect(cropAndScale(photo, region, 800).height).toBe(800);
  });

  it("leaves full-page images alone", () => {
    expect(findPaper(image(300, 600, (x, y) => (y % 20 === 0 ? 30 : 250)))).toBeNull();
  });
});
