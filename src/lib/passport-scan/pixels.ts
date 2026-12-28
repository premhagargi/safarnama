/** Picture data as the browser hands it over: red, green, blue, alpha, row by row. */
export type Pixels = { data: Uint8ClampedArray; width: number; height: number };

/** Corners clockwise from the text's own top left: x, y, x, y, and so on. Same order the reading rules use. */
export type Box = [number, number, number, number, number, number, number, number];

const clamp = (n: number, max: number) => (n < 0 ? 0 : n > max ? max : n);

/**
 * Fills one row of blue, green and red values by sampling the picture along a line. The open text models were
 * trained on pictures stored blue first, so that is the order they get.
 */
export function sampleRow(p: Pixels, x0: number, y0: number, dx: number, dy: number, n: number, put: (i: number, b: number, g: number, r: number) => void) {
  const { data, width: w, height: h } = p;
  for (let i = 0; i < n; i++) {
    const x = clamp(x0 + dx * i, w - 1), y = clamp(y0 + dy * i, h - 1);
    const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi;
    const a = (yi * w + xi) * 4;
    const b = xi + 1 < w ? a + 4 : a;
    const c = yi + 1 < h ? a + w * 4 : a;
    const d = c + (b - a);
    const wa = (1 - fx) * (1 - fy), wb = fx * (1 - fy), wc = (1 - fx) * fy, wd = fx * fy;
    put(
      i,
      data[a + 2] * wa + data[b + 2] * wb + data[c + 2] * wc + data[d + 2] * wd,
      data[a + 1] * wa + data[b + 1] * wb + data[c + 1] * wc + data[d + 1] * wd,
      data[a] * wa + data[b] * wb + data[c] * wc + data[d] * wd,
    );
  }
}
