interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Finds the part of the video inside the on-screen frame. The video covers its
 * box, so its edges are cut off on screen. `margin` keeps a receipt that sticks out a little.
 */
export function frameInVideo(
  frame: Rect,
  view: Rect,
  video: { width: number; height: number },
  margin = 0.04
): Rect {
  const scale = Math.max(view.width / video.width, view.height / video.height);
  const hiddenX = (video.width * scale - view.width) / 2;
  const hiddenY = (video.height * scale - view.height) / 2;
  const left = (frame.x - view.x - frame.width * margin + hiddenX) / scale;
  const top = (frame.y - view.y - frame.height * margin + hiddenY) / scale;
  const right = left + (frame.width * (1 + margin * 2)) / scale;
  const bottom = top + (frame.height * (1 + margin * 2)) / scale;
  const x = Math.max(0, Math.round(left));
  const y = Math.max(0, Math.round(top));
  return {
    x,
    y,
    width: Math.min(video.width, Math.round(right)) - x,
    height: Math.min(video.height, Math.round(bottom)) - y,
  };
}
