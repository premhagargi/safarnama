/**
 * Reads the two code lines at the foot of a passport's photo page (ICAO Doc 9303
 * part 4, "TD3": two lines of 44) out of text a phone has recognised, which is
 * never quite clean. Works for any country that follows the standard.
 *
 * Rule: a value is only called good when its own check digit proves it. Repairs
 * are tried only for letters that look alike, and never invented.
 */
import { isCountryCode } from "./countries";

const VALUE = (c: string) => (c === "<" ? 0 : c >= "0" && c <= "9" ? c.charCodeAt(0) - 48 : c.charCodeAt(0) - 55);

/** ICAO check digit: weights 7, 3, 1, remainder of 10. */
export function checkDigit(s: string): number {
  let sum = 0;
  for (let i = 0; i < s.length; i++) sum += VALUE(s.charAt(i)) * (i % 3 === 0 ? 7 : i % 3 === 1 ? 3 : 1);
  return sum % 10;
}

const DIGIT: Record<string, string> = { O: "0", Q: "0", D: "0", U: "0", I: "1", L: "1", Z: "2", S: "5", G: "6", T: "7", B: "8", A: "4" };
const LETTER: Record<string, string> = { "0": "O", "1": "I", "2": "Z", "5": "S", "6": "G", "8": "B", "4": "A", "7": "T" };
const asDigits = (s: string) => [...s].map((c) => DIGIT[c] ?? c).join("");
const asLetters = (s: string) => [...s].map((c) => LETTER[c] ?? c).join("");

/** Look-alikes that a check digit can't tell apart: their values differ by a multiple of 10. */
const BLIND = /[G6L1U0K]/;

/** Upper case, no spaces, and every arrow-like mark turned into the filler. */
export function cleanLine(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[«≪《]/g, "<<")
    .replace(/[‹〈くᐸ＜≤⟨ㄑ﹤(]/g, "<")
    .replace(/[|]/g, "I")
    .replace(/[^A-Z0-9<]/g, "");
}

export type Line2 = {
  number: string;
  nationality: string;
  /** YYMMDD, with "<" for any part the passport leaves unknown. */
  dob: string;
  sex: "F" | "M" | "X";
  expiry: string;
  optional: string;
  ok: { number: boolean; dob: boolean; expiry: boolean; optional: boolean; all: boolean };
  /** The number was repaired, or holds a letter a check digit can't vouch for. */
  numberDoubt: boolean;
};

const validYYMMDD = (s: string) => {
  if (!/^[0-9<]{6}$/.test(s)) return false;
  const mm = s.slice(2, 4), dd = s.slice(4);
  if (mm !== "<<" && !(+mm >= 1 && +mm <= 12)) return false;
  return dd === "<<" || (+dd >= 1 && +dd <= 31);
};

/**
 * Indian numbers: a letter and seven digits, or on newer passports two letters and six. The second shape is
 * tried only when a letter was really read there: bending a 1 into an I would let wrong digits through.
 */
const indianShapes = (raw: string) => (/[A-Z]/.test(raw.charAt(1)) ? ["LDDDDDDD<", "LLDDDDDD<"] : ["LDDDDDDD<"]);
const shape = (s: string, pattern: string) =>
  [...pattern].map((p, i) => (p === "L" ? LETTER[s.charAt(i)] ?? s.charAt(i) : p === "D" ? DIGIT[s.charAt(i)] ?? s.charAt(i) : "<")).join("");
const fits = (s: string, pattern: string) =>
  [...pattern].every((p, i) => (p === "L" ? /[A-Z]/ : p === "D" ? /[0-9]/ : /</).test(s.charAt(i)));

function readNumber(raw: string, digit: string, nationality: string): { value: string; ok: boolean; doubt: boolean } {
  if (!/^\d$/.test(digit)) return { value: raw, ok: false, doubt: true };
  const want = +digit;
  if (nationality === "IND") {
    const good = [...new Set(indianShapes(raw).map((p) => [shape(raw, p), p] as const).filter(([s, p]) => fits(s, p) && checkDigit(s) === want).map(([s]) => s))];
    if (good.length === 1) return { value: good[0] ?? raw, ok: true, doubt: false };
    if (good.length > 1) return { value: good.includes(raw) ? raw : good[0] ?? raw, ok: true, doubt: true };
    return { value: raw, ok: false, doubt: true };
  }
  if (checkDigit(raw) === want) return { value: raw, ok: true, doubt: BLIND.test(raw) };
  // One look-alike swapped is worth trying; two is guessing.
  const fixes = new Set<string>();
  for (let i = 0; i < raw.length; i++) {
    for (const alt of [DIGIT[raw.charAt(i)], LETTER[raw.charAt(i)]]) {
      if (!alt) continue;
      const s = raw.slice(0, i) + alt + raw.slice(i + 1);
      if (checkDigit(s) === want) fixes.add(s);
    }
  }
  return fixes.size === 1 ? { value: [...fixes][0] ?? raw, ok: true, doubt: true } : { value: raw, ok: false, doubt: true };
}

/** Fillers often come back as a K, C or E, or one short or long. An all-filler stretch can be rebuilt safely, because it adds nothing to the sum. */
const FILLER_NOISE = /^[<KCESLX]*$/;

function readTail(tail: string): { optional: string; optionalDigit: string; last: string } | null {
  if (tail.length === 16) {
    const optional = tail.slice(0, 14);
    const noisy = optional.replace(/</g, "").length;
    if (noisy && noisy <= 3 && FILLER_NOISE.test(optional)) return { optional: "<".repeat(14), optionalDigit: "0", last: asDigits(tail.charAt(15)) };
    return { optional, optionalDigit: asDigits(tail.charAt(14)), last: asDigits(tail.charAt(15)) };
  }
  if (tail.length < 8 || tail.length > 20) return null;
  const middle = tail.slice(0, -1).replace(/0$|O$/, "");
  if (FILLER_NOISE.test(middle) && middle.replace(/</g, "").length <= 3) return { optional: "<".repeat(14), optionalDigit: "0", last: asDigits(tail.slice(-1)) };
  return null;
}

/** With an optional field in use, a filler the reader skipped is put back only where that makes both remaining check digits right. */
function mendTail(tail: string, right: (optional: string, digit: string, last: string) => boolean): ReturnType<typeof readTail> {
  const short = 16 - tail.length;
  if (short < 1 || short > 3) return null;
  for (let i = 0; i < tail.length; i++) {
    if (tail.charAt(i) !== "<" || tail.charAt(i - 1) === "<") continue;
    const whole = tail.slice(0, i) + "<".repeat(short) + tail.slice(i);
    const t = { optional: whole.slice(0, 14), optionalDigit: asDigits(whole.charAt(14)), last: asDigits(whole.charAt(15)) };
    if (right(t.optional, t.optionalDigit, t.last)) return t;
  }
  return null;
}

/** Reads the second line. Returns the best reading found, or null when the text isn't one. */
export function readLine2(text: string): Line2 | null {
  const s = cleanLine(text);
  let best: Line2 | null = null;
  let bestScore = 0;
  for (let at = 0; at <= Math.min(4, s.length - 20); at++) {
    const g = s.slice(at);
    const country = asLetters(g.slice(10, 13)).replace(/K</, "<<");
    const nationality = country.replace(/</g, "");
    if (!isCountryCode(nationality)) continue;
    const dob = asDigits(g.slice(13, 19));
    const expiry = asDigits(g.slice(21, 27));
    const n = readNumber(g.slice(0, 9), asDigits(g.charAt(9)), nationality);
    const dobDigit = asDigits(g.charAt(19)), expiryDigit = asDigits(g.charAt(27));
    const dobOk = validYYMMDD(dob) && String(checkDigit(dob)) === dobDigit.replace("<", "0");
    const expiryOk = validYYMMDD(expiry) && String(checkDigit(expiry)) === expiryDigit;
    const core = `${n.value}${asDigits(g.charAt(9))}${dob}${dobDigit}${expiry}${expiryDigit}`;
    const tail = readTail(g.slice(28)) ?? mendTail(g.slice(28), (o, d, last) => /^\d$/.test(d) && checkDigit(o) === +d && String(checkDigit(core + o + d)) === last);
    const optional = tail?.optional ?? "";
    // An unused field may carry 0 or the filler as its digit: both count as zero.
    const optionalOk = !!tail && /^[0-9<]$/.test(tail.optionalDigit) && checkDigit(tail.optional) === VALUE(tail.optionalDigit);
    const all = n.ok && dobOk && expiryOk && optionalOk && String(checkDigit(core + optional + tail!.optionalDigit)) === tail!.last;
    const ok = { number: n.ok, dob: dobOk, expiry: expiryOk, optional: optionalOk, all };
    const score = +n.ok + +dobOk + +expiryOk + +optionalOk + (all ? 2 : 0) - at * 0.1;
    if (score > bestScore) {
      bestScore = score;
      const x = g.charAt(20);
      best = { number: n.value.replace(/<+$/, ""), nationality, dob, sex: x === "F" || x === "M" ? x : "X", expiry, optional, ok, numberDoubt: n.doubt };
    }
  }
  return best;
}

export type Line1 = { type: string; issuer: string; surname: string; givenNames: string; cut: boolean };

/** Reads the first line. Names have no check digit, so nothing here counts as proven. */
export function readLine1(text: string): Line1 | null {
  const s = cleanLine(text);
  for (let at = 0; at <= 2; at++) {
    if (s.charAt(at) !== "P") continue;
    // The filler after P is sometimes dropped, so try with and without it.
    for (const skip of [2, 1]) {
      const code = asLetters(s.slice(at + skip, at + skip + 3)).replace(/^([A-Z])[<KC][<KC]$/, "$1<<");
      const issuer = code.replace(/</g, "");
      if (code.length < 3 || !isCountryCode(issuer)) continue;
      const names = s.slice(at + skip + 3, at + skip + 42);
      if (names.length < 5) continue;
      const second = s.charAt(at + 1);
      return { type: skip === 2 && /[A-JL-Z]/.test(second) && second !== "C" ? `P${second}` : "P", issuer, ...splitNames(names) };
    }
  }
  return null;
}

function splitNames(field: string): { surname: string; givenNames: string; cut: boolean } {
  const f = asLetters(field);
  const words = (x: string) => x.replace(/<+/g, " ").trim();
  const cut = field.length === 39 && f.charAt(38) !== "<" && !/<<.*<<[^<]$/.test(f);
  // Only one double filler belongs between the two names. Whatever follows a second one is noise.
  if (f.startsWith("<<")) return { surname: "", givenNames: words(f.slice(2).split("<<")[0] ?? ""), cut };
  const [surname = "", given = ""] = f.split("<<");
  return { surname: words(surname), givenNames: words(given), cut };
}

/** Other code lines a guest might show us: ID cards (three lines of 30), older cards (two of 36) and visas. */
export function otherDocument(lines: string[]): boolean {
  const codes = lines.map(cleanLine).filter((l) => l.length >= 14 && /<</.test(l));
  if (codes.some((l) => l.startsWith("P") && readLine1(l))) return false;
  // An O often comes back as a 0, so zeros don't rule out a line of letters.
  const country = (l: string, at: number) => isCountryCode(asLetters(l.slice(at, at + 3)).replace(/</g, ""));
  // A visa's first line, an ID card's first line with its number, or a card's line that starts with the birth date.
  return codes.some((l) => (/^V[A-Z<]/.test(l) && country(l, 2) && !/[1-9]/.test(l)) || (/^[ACI]/.test(l) && l.length <= 38 && /^.{4,5}[A-Z0-9]*\d{4}/.test(l) && (country(l, 2) || country(l, 1))) || /^\d{7}[MFX<]\d{7}[A-Z0]{3}<{3}/.test(l));
}

/** YYMMDD to YYYY-MM-DD. Unknown parts give "". Birth years after today's belong to the last century. */
export function birthDate(yymmdd: string, today: string): string {
  if (!/^\d{6}$/.test(yymmdd)) return "";
  const md = `-${yymmdd.slice(2, 4)}-${yymmdd.slice(4)}`;
  const recent = `20${yymmdd.slice(0, 2)}${md}`;
  return recent <= today ? recent : `19${yymmdd.slice(0, 2)}${md}`;
}
export const expiryDate = (yymmdd: string) => (/^\d{6}$/.test(yymmdd) ? `20${yymmdd.slice(0, 2)}-${yymmdd.slice(2, 4)}-${yymmdd.slice(4)}` : "");
