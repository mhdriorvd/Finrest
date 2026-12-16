import { describe, expect, it } from "vitest";
import { frameInVideo } from "@/src/components/upload/cameraFrame";

const view = { x: 0, y: 0, width: 400, height: 800 };

describe("frameInVideo", () => {
  it("accounts for the sides the screen cuts off", () => {
    // 1600x1600 covers 400x800 at half size, hiding 400 source pixels on each side.
    const frame = { x: 100, y: 200, width: 200, height: 400 };
    expect(frameInVideo(frame, view, { width: 1600, height: 1600 }, 0)).toEqual({
      x: 600,
      y: 400,
      width: 400,
      height: 800,
    });
  });

  it("stays inside the video", () => {
    expect(frameInVideo(view, view, { width: 400, height: 800 }, 0.1)).toEqual({
      x: 0,
      y: 0,
      width: 400,
      height: 800,
    });
  });
});
