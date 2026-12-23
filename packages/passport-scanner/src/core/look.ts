/** Looks at one frame: what is in it, what can be read, and what is wrong with it. */
import type { Frame, Problem, Quad, TextLine } from "./types";
import { findCodeRows, inside, joinRows, pageShape, type PageShape } from "./page";
import { cleanLine, otherDocument, readLine1, readLine2, type Line1, type Line2 } from "./mrz";

/** The part of the frame the guest can see, as shares of its width and height. */
export type View = { left: number; top: number; right: number; bottom: number };
export type Side = "left" | "right" | "top" | "bottom";

export type Look = {
  at: number;
  page: PageShape | null;
  first: Line1 | null;
  second: Line2 | null;
  problems: Partial<Record<Problem, true>>;
  /** Edges of the page that fall outside what the guest can see. */
  outside: Side[];
  /** Glare or a finger sits on the code lines rather than elsewhere on the page. */
  onCode: boolean;
  /** Everything printed above the code lines. */
  printed: TextLine[];
  /** There is writing in view, though maybe not a passport. */
  text: boolean;
};

/** Limits, in one place so a round of tests on real phones can tune them. */
export const LIMITS = {
  /** Brightness of the scene in camera stops. About 3 is a room lit by one far lamp. */
  darkStops: 3,
  darkMean: 48,
  /** Pixels per code letter. Below this, recognisers start to guess. */
  letter: 13,
  /** A burnt-out share of the code strip, and of the page. */
  hotCode: 0.02,
  hotPage: 0.03,
  tilt: 0.24,
  tiltAfterGlare: 0.36,
  turn: 12,
  /** Edge sharpness. 0.25 is a perfect edge, 0.06 is spread over four pixels or more. */
  sharp: 0.085,
  /** How far an edge of the page may pass the view, as a share of its width. */
  edge: 0.02,
};

const words = (lines: TextLine[]) => lines.map((l) => l.text.toUpperCase()).join("\n");
const PASSPORT_WORDS = [/PASSPORT|PASSEPORT|PASAPORTE|REISEPASS|PASSAPORTO|PASPOR/, /SURNAME|\bNOM\b|APELLIDOS/, /GIVEN NAME|PR[EÉ]NOMS?|NOMBRES/, /NATIONALITY|NATIONALIT[EÉ]|NACIONALIDAD/, /DATE OF (BIRTH|EXPIRY|ISSUE)|DATE DE/, /PLACE OF (BIRTH|ISSUE)|LIEU DE/];
const BACK_WORDS = [/FATHER|LEGAL GUARDIAN/, /NAME OF MOTHER|MOTHER/, /NAME OF SPOUSE|SPOUSE/, /\bADDRESS\b/, /OLD PASSPORT/, /FILE NO/, /OBSERVATIONS?|ENDORSEMENTS?/];
const count = (text: string, list: RegExp[]) => list.filter((r) => r.test(text)).length;

/** Verhoeff check, which every Aadhaar number passes. Used only to say "not this card". */
const D = ["0123456789", "1234067895", "2340178956", "3401289567", "4012395678", "5987604321", "6598710432", "7659821043", "8765932104", "9876543210"];
const P = ["0123456789", "1576283094", "5803796142", "8916043527", "9453126870", "4286573901", "2793806415", "7046913258"];
const verhoeff = (n: string) => [...n].reverse().reduce((c, d, i) => +(D[c]?.[+(P[i % 8]?.[+d] ?? 0)] ?? 0), 0) === 0;

function wrongThing(lines: TextLine[], hasCode: boolean): Problem | null {
  const text = words(lines);
  if (otherDocument(lines.map((l) => l.text))) return "not-passport";
  const aadhaar = text.match(/\b[2-9]\d{3}\s\d{4}\s\d{4}\b/)?.[0].replace(/\s/g, "");
  if (/AADHAAR|UNIQUE IDENTIFICATION|आधार/.test(text) || (aadhaar && verhoeff(aadhaar) && !hasCode)) return "aadhaar";
  if (hasCode) return null;
  if (/INCOME TAX DEPARTMENT|PERMANENT ACCOUNT NUMBER|DRIVING LICEN[CS]E|ELECTION COMMISSION|BOARDING PASS/.test(text)) return "not-passport";
  if (count(text, BACK_WORDS) >= 2 && count(text, PASSPORT_WORDS.slice(1)) < 3) return "wrong-page";
  return null;
}

type Light = { mean: number; hot: number; hotCode: number; sharp: number };

/** Light and sharpness over the page, or over the middle of the view while no page is found. */
function measure(f: Frame, view: View, page: PageShape | null): Light {
  const { cols, rows, mean, hot, near, wide } = f.grid;
  const area: Quad = page?.quad ?? [
    { x: f.width * (view.left + 0.05), y: f.height * (view.top + 0.2) },
    { x: f.width * (view.right - 0.05), y: f.height * (view.top + 0.2) },
    { x: f.width * (view.right - 0.05), y: f.height * (view.bottom - 0.2) },
    { x: f.width * (view.left + 0.05), y: f.height * (view.bottom - 0.2) },
  ];
  let n = 0, m = 0, h = 0, cn = 0, ch = 0, a = 0, b = 0;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const p = { x: ((c + 0.5) * f.width) / cols, y: ((r + 0.5) * f.height) / rows };
      if (!inside(area, p)) continue;
      const i = r * cols + c;
      n++;
      m += mean[i] ?? 0;
      h += hot[i] ?? 0;
      const code = !!page && inside(page.strip, p);
      if (code) {
        cn++;
        ch += hot[i] ?? 0;
      }
      if (!page || code) {
        a += near[i] ?? 0;
        b += wide[i] ?? 0;
      }
    }
  return { mean: n ? m / n : 0, hot: n ? h / n : 0, hotCode: cn ? ch / cn : 0, sharp: b > 0 ? a / b : 0 };
}

function edges(f: Frame, view: View, page: PageShape): Side[] {
  const slack = LIMITS.edge * f.width;
  const x = page.quad.map((p) => p.x), y = page.quad.map((p) => p.y);
  const out: Side[] = [];
  if (Math.min(...x) < view.left * f.width - slack) out.push("left");
  if (Math.max(...x) > view.right * f.width + slack) out.push("right");
  if (Math.min(...y) < view.top * f.height - slack * 2) out.push("top");
  if (Math.max(...y) > view.bottom * f.height + slack) out.push("bottom");
  return out;
}

export function look(f: Frame, view: View): Look {
  const rows = joinRows(f.lines);
  const code = findCodeRows(rows);
  const page = pageShape(code);
  const used = new Set([...(code.first?.pieces ?? []), ...(code.second?.pieces ?? [])]);
  const printed = f.lines.filter((l) => !used.has(l));
  const first = code.first && readLine1(code.first.text);
  const second = code.second && readLine2(code.second.text);
  const light = measure(f, view, page);
  const problems: Partial<Record<Problem, true>> = {};
  const outside = page ? edges(f, view, page) : [];
  let onCode = false;

  const wrong = wrongThing(f.lines, !!second);
  if (wrong) problems[wrong] = true;
  const stops = f.stops;
  if (light.mean < LIMITS.darkMean || (stops !== undefined && stops < LIMITS.darkStops && !second?.ok.all)) problems.dark = true;
  if (outside.length) problems["cut-off"] = true;

  if (page) {
    if (page.letter < LIMITS.letter) problems.far = true;
    if (light.hotCode > LIMITS.hotCode) onCode = problems.glare = true;
    else if (light.hot > LIMITS.hotPage) problems.glare = true;
    if (page.tilt > LIMITS.tilt || Math.abs(page.turn) > LIMITS.turn) problems.tilted = true;
    if (light.sharp < LIMITS.sharp && !second?.ok.all) problems.blurry = true;
    if (!problems.glare && !problems["cut-off"] && hidden(code, page)) onCode = problems.covered = true;
  } else {
    guessWithoutCode(f, view, light, printed, problems, outside);
  }
  return { at: f.at, page, first, second, problems, outside, onCode, printed, text: f.lines.length >= 3 };
}

/** One line runs much shorter than the other, or has a hole in it, while its light is fine: something lies on it. */
function hidden(code: ReturnType<typeof findCodeRows>, page: PageShape): boolean {
  const rows = [code.first, code.second];
  if (rows.some((r) => r && r.gap > page.letter * 4)) return true;
  const spans = rows.map((r) => (r ? Math.hypot(r.end.x - r.start.x, r.end.y - r.start.y) : 0));
  return Math.min(...spans) < Math.max(...spans) * 0.85;
}

/** Before the code lines are found, other clues say why. */
function guessWithoutCode(f: Frame, view: View, light: Light, printed: TextLine[], problems: Look["problems"], outside: Side[]) {
  if (light.hot > 0.05) problems.glare = true;
  const text = words(printed);
  const passport = count(text, PASSPORT_WORDS) >= 2;
  if (!passport) {
    if (printed.length >= 3 && light.sharp < LIMITS.sharp) problems.blurry = true;
    return;
  }
  const bottom = Math.max(...printed.flatMap((l) => [l.box[5], l.box[7]]));
  const part = joinRows(printed).some((r) => /<{3,}|<<[A-Z]/.test(cleanLine(r.text)));
  const heights = printed.map((l) => Math.hypot(l.box[6] - l.box[0], l.box[7] - l.box[1])).sort((a, b) => a - b);
  if ((heights[heights.length >> 1] ?? 99) < 9) problems.far = true;
  else if (!problems.glare && !part && bottom > view.top * f.height + (view.bottom - view.top) * f.height * 0.82) {
    problems["cut-off"] = true;
    outside.push("bottom");
  } else if (!problems.glare && light.sharp < LIMITS.sharp) problems.blurry = true;
  else if (!problems.glare && !part) problems.covered = true;
}

/** Good enough to photograph: nothing is wrong and the code lines prove themselves. */
export const ready = (l: Look): boolean => !!l.second?.ok.all && !!l.first && !Object.keys(l.problems).length;
