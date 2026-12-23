/**
 * Works out where the passport's page is from its two code lines alone. Their
 * size and place are fixed by the ICAO standard for every country, so they do
 * the job of a ruler: distance, tilt and the page's edges all follow from them.
 */
import type { Point, Quad, TextLine } from "./types";
import { cleanLine } from "./mrz";

/** Millimetres, from ICAO Doc 9303 part 4: a page is 125 by 88, 44 letters to a line, ten letters to the inch. */
const PAGE = { width: 125, height: 88, left: 6, pitch: 2.54, spacing: 6.35, firstLineFromBottom: 16.5 };

export type Row = { text: string; pieces: TextLine[]; start: Point; end: Point; height: number; gap: number };

const corner = (l: TextLine, i: 0 | 1 | 2 | 3): Point => ({ x: l.box[i * 2] ?? 0, y: l.box[i * 2 + 1] ?? 0 });
const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

const toRow = (l: TextLine): Row => ({
  text: l.text,
  pieces: [l],
  start: mid(corner(l, 0), corner(l, 3)),
  end: mid(corner(l, 1), corner(l, 2)),
  height: (distance(corner(l, 0), corner(l, 3)) + distance(corner(l, 1), corner(l, 2))) / 2,
  gap: 0,
});

/** Recognisers often split a code line at a run of fillers. This puts pieces on one baseline back together. */
export function joinRows(lines: TextLine[]): Row[] {
  const rows = lines.map(toRow).sort((a, b) => distance(b.start, b.end) - distance(a.start, a.end));
  const out: Row[] = [];
  for (const r of rows) {
    const host = out.find((o) => sameBaseline(o, r));
    if (!host) {
      out.push(r);
      continue;
    }
    const before = along(host, r.start) < 0;
    const [a, b] = before ? [r, host] : [host, r];
    host.gap = Math.max(host.gap, r.gap, distance(a.end, b.start));
    host.text = `${a.text} ${b.text}`;
    host.pieces = [...a.pieces, ...b.pieces];
    [host.start, host.end] = [a.start, b.end];
  }
  return out;
}

const unit = (r: Row): Point => {
  const d = distance(r.start, r.end) || 1;
  return { x: (r.end.x - r.start.x) / d, y: (r.end.y - r.start.y) / d };
};
const along = (r: Row, p: Point) => {
  const u = unit(r);
  return (p.x - r.start.x) * u.x + (p.y - r.start.y) * u.y;
};
const across = (r: Row, p: Point) => {
  const u = unit(r);
  return (p.y - r.start.y) * u.x - (p.x - r.start.x) * u.y;
};

function sameBaseline(a: Row, b: Row): boolean {
  const tall = Math.max(a.height, b.height);
  if (Math.min(a.height, b.height) < tall * 0.5) return false;
  if (Math.abs(across(a, b.start)) > tall * 0.6 || Math.abs(across(a, b.end)) > tall * 0.6) return false;
  // Pieces of one line don't overlap.
  const len = distance(a.start, a.end), s = along(a, b.start), e = along(a, b.end);
  return e <= tall * 0.6 || s >= len - tall * 0.6;
}

export type CodeRows = { first: Row | null; second: Row | null };

const looksLikeCode = (r: Row) => {
  const c = cleanLine(r.text);
  return c.length >= 16 && (/<{3,}/.test(c) || /^[A-Z0-9<]{9}\d[A-Z<0]{3}\d{6}/.test(c) || /^P[A-Z<][A-Z<]{3}[A-Z<]{6,}</.test(c));
};

/** Finds the two code lines among everything else on the page. */
export function findCodeRows(rows: Row[]): CodeRows {
  const codes = rows.filter(looksLikeCode);
  const digits = (r: Row) => cleanLine(r.text).replace(/[^0-9]/g, "").length;
  const second = codes.filter((r) => digits(r) >= 10).sort((a, b) => distance(b.start, b.end) - distance(a.start, a.end))[0] ?? null;
  const firsts = codes.filter((r) => r !== second && digits(r) < 8);
  const first = firsts.filter((r) => !second || nextTo(r, second)).sort((a, b) => cleanLine(b.text).length - cleanLine(a.text).length)[0] ?? null;
  return { first, second };
}
const nextTo = (above: Row, below: Row) => {
  const d = across(above, below.start);
  return d > above.height * 0.8 && d < above.height * 5;
};

/** Recognisers drop fillers, so a line can be all there and still count short. These endings say it is whole. */
export function isWhole(r: Row): boolean {
  const c = cleanLine(r.text);
  return (c.length >= 40 && c.length <= 47) || /^[A-Z0-9<]{9}[0-9OQDISBZG][A-Z<01]{3}.{4,}<[0-9OQDISBZG]{1,2}$/.test(c);
}

export type PageShape = {
  quad: Quad;
  /** Width of one code letter in frame pixels. Says how far away the phone is. */
  letter: number;
  /** Degrees the page is off square, -45 to 45. A page that is upside down or on its side still counts as square. */
  turn: number;
  /** Quarter turn needed to stand it upright. */
  quarter: 0 | 90 | 180 | 270;
  /** 0 when the phone looks straight down, 0.3 when one edge is clearly further away. */
  tilt: number;
  /** The strip that holds the two lines. */
  strip: Quad;
  center: Point;
  /** Both ends of a code line were seen, so the sides of the page are certain. */
  whole: boolean;
  /** Middle of each of the 44 letter places on both lines, whether or not anything was read there. */
  places: Point[][];
};

/** The whole page's place in the frame, worked out from whichever code lines are visible. */
export function pageShape(rows: CodeRows): PageShape | null {
  // Measure from the line that is certainly whole, if there is one.
  const ref = rows.second && (isWhole(rows.second) || !rows.first || !isWhole(rows.first)) ? rows.second : rows.first;
  if (!ref) return null;
  const count = cleanLine(ref.text).length;
  const span = distance(ref.start, ref.end);
  if (count < 16 || span < 40) return null;
  // The line's length is known, so it beats counting letters, which a recogniser gets wrong in long runs of fillers.
  // A gap in the middle throws counting off too, so then only the longest piece is measured.
  const piece = ref.pieces.map(toRow).sort((a, b) => distance(b.start, b.end) - distance(a.start, a.end))[0] ?? ref;
  const letter = isWhole(ref) ? span / 43.7 : distance(piece.start, piece.end) / Math.max(1, cleanLine(piece.text).length);
  const mm = letter / PAGE.pitch;
  const u = unit(ref);
  const down: Point = { x: -u.y, y: u.x };
  const at = (x: number, y: number): Point => ({ x: ref.start.x + (u.x * x + down.x * y) * mm, y: ref.start.y + (u.y * x + down.y * y) * mm });
  const fromBottom = PAGE.firstLineFromBottom - (ref === rows.second ? PAGE.spacing : 0);
  const bottom = fromBottom, top = fromBottom - PAGE.height;
  const l = -PAGE.left, r = PAGE.width - PAGE.left;
  let tilt = 0;
  if (rows.first && rows.second) {
    const left = Math.abs(across(rows.second, rows.first.start));
    // Leaning towards or away from the page squeezes the gap between the lines.
    tilt = Math.abs(1 - left / letter / (PAGE.spacing / PAGE.pitch)) * (isWhole(ref) ? 1 : 0.7);
    if (isWhole(rows.second) && distance(rows.first.start, rows.first.end) > distance(rows.second.start, rows.second.end) * 0.9) {
      const right = Math.abs(across(rows.second, rows.first.end));
      const wedge = Math.abs(left - right) / ((left + right) / 2 || 1);
      const taper = Math.abs(1 - distance(rows.first.start, rows.first.end) / distance(rows.second.start, rows.second.end)) * 4;
      tilt = Math.max(tilt, wedge, taper);
    }
  }
  const stripTop = ref === rows.second ? -PAGE.spacing - 2 : -2;
  const stripBottom = ref === rows.second ? 2 : PAGE.spacing + 2;
  return {
    quad: [at(l, top), at(r, top), at(r, bottom), at(l, bottom)],
    strip: [at(-1, stripTop), at(113, stripTop), at(113, stripBottom), at(-1, stripBottom)],
    letter,
    turn: offSquare((Math.atan2(u.y, u.x) * 180) / Math.PI),
    quarter: (((Math.round(((Math.atan2(u.y, u.x) * 180) / Math.PI) / 90) * 90) + 360) % 360) as 0 | 90 | 180 | 270,
    tilt,
    center: at((l + r) / 2, (top + bottom) / 2),
    whole: isWhole(ref),
    places: (ref === rows.second ? [-PAGE.spacing, 0] : [0, PAGE.spacing]).map((y) => Array.from({ length: 44 }, (_, i) => at((i + 0.5) * PAGE.pitch, y))),
  };
}

const offSquare = (deg: number) => deg - Math.round(deg / 90) * 90;

export const inside = (q: Quad, p: Point): boolean =>
  q.every((a, i) => {
    const b = q[(i + 1) % 4] as Point;
    return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= 0;
  });
