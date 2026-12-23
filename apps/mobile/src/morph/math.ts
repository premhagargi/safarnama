/**
 * The arithmetic of a part travelling between two screens. Kept free of React
 * so it can be tested, and marked as worklets so it runs on the UI thread.
 */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Pose {
  translateX: number;
  translateY: number;
  scale: number;
}

/**
 * Where a part sits at `t` (0 = as it was on the last screen, 1 = in its place here).
 * It is laid out in its final place and only ever moved and scaled from there,
 * around its top-left corner. `scroll` is how far this screen has scrolled since.
 */
export function pose(t: number, from: Box, to: Box, startScale: number, scroll = 0): Pose {
  "worklet";
  const scale = startScale + (1 - startScale) * t;
  // Line up the middles, so a line of text that is taller here still starts exactly over the old one.
  const startY = from.y + from.height / 2 - (to.height * startScale) / 2;
  return {
    translateX: (1 - t) * (from.x - to.x),
    translateY: (1 - t) * (startY - (to.y - scroll)),
    scale,
  };
}

/** How far along `t` is between two marks, held at 0 and 1 outside them. */
export function between(t: number, start: number, end: number): number {
  "worklet";
  return Math.min(1, Math.max(0, (t - start) / (end - start)));
}

/** Let go of a drag: does it carry on closing, or settle back? */
export function shouldClose(dragged: number, velocity: number, size: number): boolean {
  "worklet";
  return dragged > size * 0.28 || (velocity > 700 && dragged > 24);
}
