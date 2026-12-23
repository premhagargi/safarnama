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

/**
 * How the photo sits at the top of the trip page, told from its place here
 * (`w` by `h`, in the middle of a screen `W` by `H`): the same cut and the same
 * framing, so it leaves and lands without a jump.
 */
export function restingPlace(w: number, h: number, W: number, H: number, hero: number, frame: { x: number; y: number; rise: number }) {
  const tall = hero * (1 + frame.rise / 100);
  const scale = Math.max(W / w, tall / h);
  const left = ((W - w * scale) * frame.x) / 100;
  const top = hero - tall + ((tall - h * scale) * frame.y) / 100;
  return { scale, x: left + (w * scale) / 2 - W / 2, y: top + (h * scale) / 2 - H / 2 };
}
