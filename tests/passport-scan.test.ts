/** The site's own part of passport scanning. The reading rules have their tests in packages/passport-scanner. */
import { describe, expect, it } from "vitest";
import { ScanSession, type LightGrid, type TextLine } from "@passport/core";
import { boxesFrom } from "@/lib/passport-scan/boxes";
import { GRID_ROWS, GRID_STEP, lightGrid } from "@/lib/passport-scan/light";
import { LiveScan, sameView } from "@/lib/passport-scan/live";
import type { Box, Pixels } from "@/lib/passport-scan/pixels";
import { codeBoxes, enough, readText, spell, startingAt, type Models } from "@/lib/passport-scan/reader";

const LINE1 = "P<INDSAMPLE<<ASHA<MEERA<<<<<<<<<<<<<<<<<<<<<";
const LINE2 = "Z1234560<0IND9408148F3303089<<<<<<<<<<<<<<08";
const box = (x: number, y: number, w: number, h: number): Box => [x, y, x + w, y, x + w, y + h, x, y + h];
const blank = (width: number, height: number, shade = 200): Pixels => ({ width, height, data: new Uint8ClampedArray(width * height * 4).fill(shade) });

describe("finding lines of text", () => {
  it("puts one box round each line, a little larger than the marks", () => {
    const w = 64, h = 32, map = new Float32Array(w * h);
    for (let y = 10; y < 15; y++) for (let x = 8; x < 48; x++) map[y * w + x] = 0.9;
    for (let y = 24; y < 28; y++) for (let x = 20; x < 30; x++) map[y * w + x] = 0.2;
    const found = boxesFrom(map, w, h, 2, 2);
    expect(found).toHaveLength(1);
    const [x0, y0, x1, , , y2] = found[0];
    expect(x0).toBeLessThan(16);
    expect(x1).toBeGreaterThan(96);
    expect(y0).toBeLessThan(20);
    expect(y2).toBeGreaterThan(30);
  });
  it("starts a turned line at its own first letter", () => {
    const b = box(10, 20, 100, 8);
    expect(startingAt(b, 0)).toEqual(b);
    expect(startingAt(b, 180).slice(0, 2)).toEqual([110, 28]);
  });
});

describe("spelling a line out", () => {
  it("joins repeats, skips the empty place, and says how sure it is", () => {
    const row = (i: number, p = 0.9) => Float32Array.from({ length: 4 }, (_, k) => (k === i ? p : 0));
    const data = Float32Array.from([row(1), row(1), row(0), row(1), row(2, 0.7), row(0)].flatMap((r) => [...r]));
    const { text, sure } = spell(data, 4, "AB<");
    expect(text).toBe("AAB");
    expect(sure).toBeCloseTo((0.9 + 0.9 + 0.7) / 3);
  });
});

/** Pretend models: the finder sees the boxes given, and the reader says each one's words by how wide the box is. */
function pretend(boxes: Box[], words: (width: number) => string): Models & { reads: number } {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<abcdefghijklmnopqrstuvwxyz/ ";
  const m = {
    letters,
    reads: 0,
    find: async (_: Float32Array, [, , h, w]: number[]) => {
      const data = new Float32Array(w * h);
      for (const b of boxes) for (let y = b[1]; y < b[5]; y++) for (let x = b[0]; x < b[2]; x++) data[y * w + x] = 1;
      return { data, dims: [1, 1, h, w] };
    },
    read: async (_: Float32Array, dims: number[]) => {
      m.reads++;
      const size = letters.length + 1, text = words(dims[3]), data = new Float32Array(text.length * 2 * size);
      [...text].forEach((c, i) => {
        data[i * 2 * size + letters.indexOf(c) + 1] = 1;
        data[(i * 2 + 1) * size] = 1;
      });
      return { data, dims: [1, text.length * 2, size] };
    },
  };
  return m;
}

describe("reading a page", () => {
  const page = blank(640, 480);
  const lines = [box(40, 400, 520, 12), box(40, 440, 520, 12), box(40, 40, 60, 14)];
  it("reads both code lines and leaves the rest for the photo", async () => {
    let n = 0;
    const m = pretend(lines, (w) => (w > 600 ? (n++ % 2 ? LINE2 : LINE1) : "SAMPLE"));
    const live = await readText(page, m, "live");
    expect(live.every((l) => l.text.length === 44)).toBe(true);
    const photo = await readText(page, m, "photo");
    expect(photo.some((l) => l.text === "SAMPLE")).toBe(true);
  });
  it("looks straight at the lines again while the phone stays put", async () => {
    const m = pretend([], () => LINE2);
    const known = [box(40, 400, 520, 12), box(40, 440, 520, 12)];
    expect(await readText(page, m, "live", known)).toMatchObject([{ text: LINE2, box: known[0] }, { text: LINE2, box: known[1] }]);
    expect(m.reads).toBe(2);
  });
  it("only trusts places where both lines came out whole", () => {
    const at = (text: string): TextLine => ({ text, box: box(0, 0, 10, 1) });
    expect(codeBoxes([at(LINE1), at(LINE2)])).toHaveLength(2);
    expect(codeBoxes([at(LINE1), at(LINE2.slice(0, 26))])).toHaveLength(0);
  });
  it("stops reading once print backs up everything the code lines say", () => {
    const at = (text: string): TextLine => ({ text, box: box(0, 0, 10, 1) });
    const all = [LINE1, LINE2, "SAMPLE", "ASHA MEERA", "Z1234560", "14/08/1994", "09/03/2023", "08/03/2033"].map(at);
    expect(enough(all)).toBe(true);
    for (let i = 0; i < all.length; i++) expect(enough(all.filter((_, k) => k !== i))).toBe(false);
  });
});

describe("light", () => {
  it("sees brightness, burnt-out white and edges in the right cell", () => {
    const w = GRID_STEP * 10, h = GRID_ROWS * 8, p = blank(w, h, 100);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 10; x++) p.data.fill(255, (y * w + x) * 4, (y * w + x) * 4 + 4);
    const g = lightGrid(p, 1);
    expect(g.mean[0]).toBe(255);
    expect(g.hot[0]).toBe(1);
    expect(g.mean[1]).toBe(100);
    expect(g.wide[1]).toBe(0);
  });
});

describe("pairing a slow reader with a quick eye", () => {
  const cells = GRID_STEP * GRID_ROWS;
  const grid = (mean: number): LightGrid => ({ cols: GRID_STEP, rows: GRID_ROWS, mean: Array(cells).fill(mean), hot: Array(cells).fill(0), near: Array(cells).fill(500), wide: Array(cells).fill(3000) });
  const lines: TextLine[] = [
    { text: LINE1, box: box(100, 1190, 1220, 36) },
    { text: LINE2, box: box(100, 1262, 1220, 36) },
  ];
  const shot = (at: number, g = grid(150)) => ({ at, width: 1440, height: 1920, grid: g });

  it("says nothing before the first reading", () => expect(new LiveScan(new ScanSession("2026-12-24")).see(0, grid(150))).toBeNull());
  it("counts each reading once, however often it is looked at", () => {
    const live = new LiveScan(new ScanSession("2026-12-24", undefined, 2));
    live.read(shot(0), lines);
    for (let at = 0; at < 1500; at += 150) expect(live.see(at, grid(150))?.state.phase).toBe("reading");
    live.read(shot(1500), lines);
    expect(live.see(1500, grid(150))?.state.phase).toBe("shoot");
  });
  it("asks again for the photo when the phone moved at the last moment", () => {
    const live = new LiveScan(new ScanSession("2026-12-24", undefined, 2));
    for (const at of [0, 1000]) {
      live.read(shot(at), lines);
      live.see(at, grid(150));
    }
    live.wait();
    expect(live.see(1200, grid(20))).toMatchObject({ still: false, state: { phase: "shoot" } });
    live.wait();
    expect(live.see(1400, grid(151))).toMatchObject({ still: true, state: { phase: "shoot" } });
  });
  it("knows the same view from a moved one", () => {
    expect(sameView(grid(100), grid(104))).toBe(true);
    expect(sameView(grid(100), grid(140))).toBe(false);
  });
});
