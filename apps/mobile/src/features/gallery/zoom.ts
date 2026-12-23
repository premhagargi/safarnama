/** How far a zoomed photo may be moved before its edge would come inside the screen. */
export function reach(size: number, screen: number, scale: number): number {
  "worklet";
  return Math.max(0, (size * scale - screen) / 2);
}

export function hold(value: number, limit: number): number {
  "worklet";
  return Math.min(limit, Math.max(-limit, value));
}

/** Moves the photo so the point under the fingers stays under them while the scale changes. */
export function keepUnder(offset: number, point: number, before: number, after: number): number {
  "worklet";
  return point - ((point - offset) * after) / before;
}
