/** Reads the text in a picture with two small open models: one finds the lines, the other spells them out. */
import { readLine1, readLine2 } from "@passport/core/mrz";
import { confirmName, numberPrinted, printedDates } from "@passport/core/printed";
import type { TextLine } from "@passport/core/types";
import { boxesFrom } from "./boxes";
import { sampleRow, type Box, type Pixels } from "./pixels";

/** Runs one model on one input. The browser and the tests each bring their own. */
export type Run = (input: Float32Array, dims: number[]) => Promise<{ data: Float32Array; dims: readonly number[] }>;
export type Models = { find: Run; read: Run; letters: string };

const MEAN = [0.406, 0.456, 0.485], SPREAD = [0.225, 0.224, 0.229];
const TALL = 48;
/** Longer than any line on a passport. Stops one bad box from eating the phone's memory. */
const LONGEST = 2400;
/** Code letters are printed far apart, so long lines read just as well narrower, and much sooner. */
const SQUEEZE = 0.7;
/** Below this the reader is guessing. */
const SURE = 0.5;

const to32 = (n: number) => Math.max(32, Math.round(n / 32) * 32);

export async function findLines(p: Pixels, find: Run, longSide: number): Promise<Box[]> {
  const shrink = Math.min(1, longSide / Math.max(p.width, p.height));
  const w = to32(p.width * shrink), h = to32(p.height * shrink), n = w * h;
  const input = new Float32Array(3 * n);
  const sx = p.width / w, sy = p.height / h;
  for (let y = 0; y < h; y++)
    sampleRow(p, sx / 2 - 0.5, (y + 0.5) * sy - 0.5, sx, 0, w, (x, b, g, r) => {
      const i = y * w + x;
      input[i] = (b / 255 - MEAN[2]) / SPREAD[2];
      input[n + i] = (g / 255 - MEAN[1]) / SPREAD[1];
      input[2 * n + i] = (r / 255 - MEAN[0]) / SPREAD[0];
    });
  const out = await find(input, [1, 3, h, w]);
  return boxesFrom(out.data, w, h, sx, sy);
}

const wide = (b: Box) => Math.max(Math.hypot(b[2] - b[0], b[3] - b[1]), Math.hypot(b[4] - b[6], b[5] - b[7]));
const high = (b: Box) => Math.max(Math.hypot(b[6] - b[0], b[7] - b[1]), Math.hypot(b[4] - b[2], b[5] - b[3]));

export async function readLine(p: Pixels, box: Box, models: Pick<Models, "read" | "letters">): Promise<TextLine | null> {
  const natural = (TALL * wide(box)) / Math.max(1, high(box));
  const w = Math.min(LONGEST, Math.max(16, Math.ceil(natural * (natural > 900 ? SQUEEZE : 1)))), n = w * TALL;
  const input = new Float32Array(3 * n);
  for (let y = 0; y < TALL; y++) {
    const t = (y + 0.5) / TALL;
    // Where this row starts and ends in the picture. The box may lean, and its ends may differ in height.
    const x0 = box[0] + (box[6] - box[0]) * t, y0 = box[1] + (box[7] - box[1]) * t;
    const x1 = box[2] + (box[4] - box[2]) * t, y1 = box[3] + (box[5] - box[3]) * t;
    const dx = (x1 - x0) / w, dy = (y1 - y0) / w;
    sampleRow(p, x0 + dx / 2 - 0.5, y0 + dy / 2 - 0.5, dx, dy, w, (x, b, g, r) => {
      const i = y * w + x;
      input[i] = b / 127.5 - 1;
      input[n + i] = g / 127.5 - 1;
      input[2 * n + i] = r / 127.5 - 1;
    });
  }
  const out = await models.read(input, [1, 3, TALL, w]);
  const { text, sure } = spell(out.data, out.dims[2], models.letters);
  return text && sure > SURE ? { text, box: box.map(Math.round) as Box } : null;
}

/** The model answers once per narrow slice. Repeats are one letter, and place 0 means "nothing here". */
export function spell(data: Float32Array, size: number, letters: string): { text: string; sure: number } {
  let text = "", sum = 0, last = 0;
  for (let at = 0; at < data.length; at += size) {
    let best = 0;
    for (let i = 1; i < size; i++) if (data[at + i] > data[at + best]) best = i;
    if (best && best !== last) {
      text += letters[best - 1];
      sum += data[at + best];
    }
    last = best;
  }
  return { text: text.trim(), sure: text ? sum / text.length : 0 };
}

export type Effort = "live" | "photo";
/** How big the finder's copy is, and how many lines to read. Live frames only need enough to say what's in view. */
const EFFORT: Record<Effort, { side: number; lines: number }> = { live: { side: 640, lines: 10 }, photo: { side: 1280, lines: 48 } };

type Quarter = 0 | 90 | 180 | 270;
/** Which corner of the box the text starts at, when the page lies a quarter, a half or three quarters round. */
const STARTS: Record<Quarter, number> = { 0: 0, 90: 1, 180: 2, 270: 3 };
export const startingAt = (b: Box, q: Quarter): Box => [...b, ...b].slice(STARTS[q] * 2, STARTS[q] * 2 + 8) as Box;

/** The middle of the small box lies inside the long one. */
function covers(b: Box, o: Box): boolean {
  const cx = (o[0] + o[2] + o[4] + o[6]) / 4, cy = (o[1] + o[3] + o[5] + o[7]) / 4;
  for (let i = 0; i < 8; i += 2) {
    const j = (i + 2) % 8;
    if ((b[j] - b[i]) * (cy - b[i + 1]) - (b[j + 1] - b[i + 1]) * (cx - b[i]) < 0) return false;
  }
  return true;
}

const flat = (b: Box) => wide(b) / high(b);
const isCode = (text: string) => {
  const t = text.replace(/\s/g, "");
  return t.length >= 16 && !/[>a-z]{2}/.test(t) && (t.match(/[A-Z0-9<]/g)?.length ?? 0) > t.length * 0.9;
};

type Ends = { x: number; y: number; ux: number; uy: number; from: number; to: number; tall: number };
const mid = (b: Box) => ({ x: (b[0] + b[2] + b[4] + b[6]) / 4, y: (b[1] + b[3] + b[5] + b[7]) / 4 });
const boxOf = ({ x, y, ux, uy, from, to, tall }: Ends, room = 0): Box => {
  const at = (s: number, t: number) => [x + ux * s - uy * t, y + uy * s + ux * t], a = from - room * tall, b = to + room * tall, h = tall / 2;
  return [...at(a, -h), ...at(b, -h), ...at(b, h), ...at(a, h)] as Box;
};

/** The finder often gives the end of a long run of fillers a box of its own. Pieces that carry on along the same line join up. */
function joined(b: Box, others: Box[]): Ends {
  const tall = high(b), long = wide(b), { x, y } = mid(b);
  const ux = (b[2] + b[4] - b[0] - b[6]) / 2 / long, uy = (b[3] + b[5] - b[1] - b[7]) / 2 / long;
  const e = { x, y, ux, uy, from: -long / 2, to: long / 2, tall };
  for (const o of others) {
    const m = mid(o), dx = m.x - x, dy = m.y - y;
    const along = dx * ux + dy * uy, off = Math.abs(dy * ux - dx * uy), half = Math.max(wide(o), high(o)) / 2;
    if (o === b || off > tall * 0.45 || Math.min(wide(o), high(o)) > tall * 1.6) continue;
    if (along > 0 && along - half < e.to + tall * 5) e.to = Math.max(e.to, along + half);
    if (along < 0 && along + half > e.from - tall * 5) e.from = Math.min(e.from, along - half);
  }
  return e;
}

/** Both code lines have 44 places, so they start and end together. Where one box comes up a little short, the other shows how far to go. */
function evenOut(a: Ends, b: Ends) {
  const len = (e: Ends) => e.to - e.from;
  if (Math.min(len(a), len(b)) < Math.max(len(a), len(b)) * 0.6 || Math.hypot(a.x - b.x, a.y - b.y) > len(a)) return;
  for (const [s, l] of [[a, b], [b, a]]) {
    const start = (l.x + l.ux * l.from - s.x) * s.ux + (l.y + l.uy * l.from - s.y) * s.uy;
    const end = (l.x + l.ux * l.to - s.x) * s.ux + (l.y + l.uy * l.to - s.y) * s.uy;
    s.from = Math.min(s.from, start);
    s.to = Math.max(s.to, end);
  }
}

/**
 * The photo has said everything it can once the printed names, number and three dates back up the code lines. The
 * small print left over is only labels, and skipping it halves the wait.
 */
export function enough(lines: TextLine[]): boolean {
  const codes = lines.filter((l) => isCode(l.text)), print = lines.filter((l) => !isCode(l.text));
  const first = codes.map((l) => readLine1(l.text)).find(Boolean), second = codes.map((l) => readLine2(l.text)).find((l) => l?.ok.all);
  if (!first || !second || numberPrinted(second.number, print) !== "exact" || printedDates(print.map((l) => l.text)).length < 3) return false;
  return [first.surname, first.givenNames].every((n) => !n || confirmName(n, print).seen);
}

/** Where to look again while the phone stays put: only when both lines were read from end to end. */
export function codeBoxes(lines: TextLine[]): Box[] {
  const whole = lines.filter((l) => isCode(l.text) && l.text.replace(/\s/g, "").length >= 40);
  return whole.length === 2 ? whole.map((l) => l.box) : [];
}

/**
 * Reads what matters first. The code lines are by far the longest and thinnest ones on the page, and they also tell
 * which way up it is. Once live frames have both, the rest can wait for the photo.
 */
export async function readText(p: Pixels, models: Models, effort: Effort, known: Box[] = []): Promise<TextLine[]> {
  const { side, lines: most } = EFFORT[effort];
  // The phone hasn't moved since the last reading, so the lines are where they were. Finding them again would cost time.
  if (known.length) {
    const again: TextLine[] = [];
    for (const b of known) {
      const l = await readLine(p, boxOf(joined(b, []), 0.35), models);
      if (l) again.push({ ...l, box: b });
    }
    return again;
  }
  const boxes = await findLines(p, models.find, side);
  const long = boxes.filter((b) => Math.max(flat(b), 1 / flat(b)) > 9).sort((a, b) => Math.max(wide(b), high(b)) - Math.max(wide(a), high(a))).slice(0, 4);
  const lines: TextLine[] = [], done = new Set<Box>(), codes: Ends[] = [];
  let way: Quarter | null = null;
  for (const b of long) {
    if (done.has(b)) continue;
    const tries: readonly Quarter[] = way !== null ? [way] : flat(b) > 1 ? [0, 180] : [90, 270];
    for (const q of tries) {
      const l = await readLine(p, startingAt(b, q), models);
      if (!l) continue;
      const code = isCode(l.text);
      if (!code && q !== (way ?? 0)) continue;
      if (code) {
        way = q;
        const e = joined(startingAt(b, q), boxes.map((o) => startingAt(o, q)));
        codes.push(e);
        for (const o of boxes) if (covers(boxOf(e), o)) done.add(o);
      } else lines.push(l);
      done.add(b);
      break;
    }
  }
  if (codes.length === 2) evenOut(codes[0], codes[1]);
  for (const e of codes) {
    // A little room at both ends, so the first and last letters aren't clipped. The box handed on stays true to the page.
    const l = await readLine(p, boxOf(e, 0.35), models);
    if (l) lines.unshift({ ...l, box: boxOf(e).map(Math.round) as Box });
  }
  if (effort === "live" && codes.length >= 2) return lines;
  const facing: Quarter = way ?? 0;
  const rest = boxes.filter((b) => !done.has(b) && (facing === 0 || facing === 180 ? flat(b) > 0.8 : flat(b) < 1.25));
  // Bigger print first: titles and headings say what kind of document this is.
  for (const b of rest.sort((a, c) => high(c) * wide(c) - high(a) * wide(a)).slice(0, most)) {
    const l = await readLine(p, startingAt(b, facing), models);
    if (l) lines.push(l);
    if (effort === "photo" && enough(lines)) break;
  }
  return lines;
}
