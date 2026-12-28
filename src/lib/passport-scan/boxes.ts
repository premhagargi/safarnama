/**
 * Turns the text finder's answer, a map of how likely each point is to be text, into one box per line of text.
 * This is the usual last step for this kind of model: cut at a threshold, group what touches, fit a turned
 * rectangle, and grow it a little because the model marks only the core of each line.
 */
import type { Box } from "./pixels";

export const FIND = { cut: 0.3, sure: 0.5, grow: 1.6, smallest: 3 };
type P = [number, number];

export function boxesFrom(map: Float32Array, w: number, h: number, scaleX: number, scaleY: number): Box[] {
  const on = thicken(map, w, h);
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  const out: Box[] = [];
  for (let start = 0; start < on.length; start++) {
    if (!on[start] || seen[start]) continue;
    let top = 0, n = 0, sum = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    stack[top++] = start;
    seen[start] = 1;
    // Only the first and last point of each row can be on the outline.
    const left = new Map<number, number>(), right = new Map<number, number>();
    while (top) {
      const i = stack[--top], x = i % w, y = (i / w) | 0;
      n++;
      sum += map[i];
      sx += x;
      sy += y;
      sxx += x * x;
      syy += y * y;
      sxy += x * y;
      if (x < (left.get(y) ?? w)) left.set(y, x);
      if (x > (right.get(y) ?? -1)) right.set(y, x);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy, j = ny * w + nx;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[j] || !on[j]) continue;
          seen[j] = 1;
          stack[top++] = j;
        }
    }
    if (n < FIND.smallest * FIND.smallest || sum / n < FIND.sure) continue;
    const outline = hull([...left].map(([y, x]) => [x, y] as P).concat([...right].map(([y, x]) => [x, y] as P)));
    const lean = Math.atan2(2 * (sxy / n - (sx * sy) / n / n), sxx / n - (sx / n) ** 2 - syy / n + (sy / n) ** 2) / 2;
    const rect = fit(outline, lean);
    if (!rect || Math.min(rect.w, rect.h) < FIND.smallest) continue;
    out.push(corners(rect, scaleX, scaleY));
  }
  return out;
}

/** Joins points that nearly touch, so one line of print doesn't fall apart. */
function thicken(map: Float32Array, w: number, h: number): Uint8Array {
  const on = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (map[i] <= FIND.cut) continue;
      on[i] = 1;
      if (x + 1 < w) on[i + 1] = 1;
      if (y + 1 < h) on[i + w] = 1;
      if (x + 1 < w && y + 1 < h) on[i + w + 1] = 1;
    }
  return on;
}

type Rect = { cx: number; cy: number; w: number; h: number; ux: number; uy: number };

function hull(points: P[]): P[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: P[]) => {
    const s: P[] = [];
    for (const q of list) {
      while (s.length > 1 && cross(s[s.length - 2], s[s.length - 1], q) <= 0) s.pop();
      s.push(q);
    }
    s.pop();
    return s;
  };
  return [...half(p), ...half(p.reverse())];
}

/** The rectangle around the outline with one side along the given direction. */
function along(outline: P[], ux: number, uy: number): Rect {
  let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
  for (const [x, y] of outline) {
    const s = x * ux + y * uy, t = -x * uy + y * ux;
    s0 = Math.min(s0, s);
    s1 = Math.max(s1, s);
    t0 = Math.min(t0, t);
    t1 = Math.max(t1, t);
  }
  const s = (s0 + s1) / 2, t = (t0 + t1) / 2;
  return { cx: s * ux - t * uy, cy: s * uy + t * ux, w: s1 - s0, h: t1 - t0, ux, uy };
}

/**
 * The best rectangle around one line of text. Long lines follow the direction their marks run in, because a single
 * tall letter at one end would tip the tightest rectangle and make a flat page look tilted. Short ones get the tightest.
 */
function fit(outline: P[], lean: number): Rect | null {
  if (outline.length < 3) return null;
  const run = along(outline, Math.cos(lean), Math.sin(lean));
  if (run.w > run.h * 6) return run;
  let best: Rect | null = null;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!len) continue;
    const r = along(outline, (b[0] - a[0]) / len, (b[1] - a[1]) / len);
    if (!best || r.w * r.h < best.w * best.h) best = r;
  }
  return best;
}

/** Grown, scaled to the picture, and with its corners named so the text reads left to right. */
function corners(r: Rect, scaleX: number, scaleY: number): Box {
  const by = (r.w * r.h * FIND.grow) / (2 * (r.w + r.h));
  const w = r.w / 2 + by, h = r.h / 2 + by;
  const at = (s: number, t: number): P => [(r.cx + s * w * r.ux - t * h * r.uy + 0.5) * scaleX, (r.cy + s * w * r.uy + t * h * r.ux + 0.5) * scaleY];
  const byX = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)].sort((a, b) => a[0] - b[0]);
  const [tl, bl] = byX.slice(0, 2).sort((a, b) => a[1] - b[1]);
  const [tr, br] = byX.slice(2).sort((a, b) => a[1] - b[1]);
  return [...tl, ...tr, ...br, ...bl] as Box;
}
