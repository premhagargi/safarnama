/**
 * Light and sharpness on a coarse grid. The same sums as the app's camera part does (LumaGrid in Kotlin and
 * Swift), so the limits tuned there hold here too.
 */
import type { LightGrid } from "@passport/core/types";
import type { Pixels } from "./pixels";

const COLS = 48, ROWS = 64;
/** The limits are measured on pictures this wide. */
export const GRID_WIDTH = 1440;
export const GRID_STEP = COLS, GRID_ROWS = ROWS;

/** Every `skip`th row is enough: the result barely changes and the work does. */
export function lightGrid({ data, width, height }: Pixels, skip = 4): LightGrid {
  const cw = Math.floor(width / COLS), ch = Math.floor(height / ROWS), cells = COLS * ROWS;
  const mean = new Array<number>(cells), hot = new Array<number>(cells), near = new Array<number>(cells), far = new Array<number>(cells);
  const row = new Float32Array(cw);
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      let sum = 0, burnt = 0, n1 = 0, n4 = 0, rows = 0;
      for (let y = r * ch; y < (r + 1) * ch; y += skip) {
        rows++;
        let i = (y * width + c * cw) * 4;
        for (let x = 0; x < cw; x++, i += 4) {
          const v = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          row[x] = v;
          sum += v;
          if (v >= 250) burnt++;
          if (x > 0) n1 += (v - row[x - 1]) ** 2;
          if (x > 3) n4 += (v - row[x - 4]) ** 2;
        }
      }
      const at = r * COLS + c;
      mean[at] = Math.round(sum / (rows * cw));
      hot[at] = burnt / (rows * cw);
      near[at] = n1 / (rows * (cw - 1));
      far[at] = n4 / (rows * (cw - 4));
    }
  return { cols: COLS, rows: ROWS, mean, hot, near, wide: far };
}
