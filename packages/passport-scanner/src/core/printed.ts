/**
 * Reads the printed part of the photo page, to back up what the code lines can't
 * prove (names), and to find the one date they don't hold (the date of issue).
 */
import type { TextLine } from "./types";

/** ICAO's Latin letter table: some letters may be written two ways in the code lines. */
const SPELL: Record<string, string[]> = {
  Ä: ["AE", "A"], Å: ["AA", "A"], Æ: ["AE"], Ö: ["OE", "O"], Ø: ["OE", "O"], Œ: ["OE"], Ü: ["UE", "U", "UXX"], ß: ["SS"],
  Ñ: ["N", "NXX"], Þ: ["TH"], Ð: ["D"], Đ: ["D"], Ł: ["L"], İ: ["I"], ı: ["I"], Ə: ["E"], Ĳ: ["IJ"], Ŋ: ["N"], Ħ: ["H"], ĸ: ["Q"],
};

/** Every way a printed name may appear in the code lines. */
export function codeSpellings(name: string): string[] {
  let out = [""];
  for (const ch of name.toLocaleUpperCase("en").normalize("NFC")) {
    const plain = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const options = SPELL[ch] ?? (/^[A-Z ]$/.test(plain) ? [plain] : ch === "-" || ch === "." || ch === "/" || ch === "," ? [" "] : ch === "'" || ch === "’" ? ["", " "] : [""]);
    out = out.flatMap((o) => options.map((x) => o + x)).slice(0, 64);
  }
  return [...new Set(out.map((o) => o.replace(/\s+/g, " ").trim()))];
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const pad = (n: number) => String(n).padStart(2, "0");
const real = (y: number, m: number, d: number) => {
  const s = `${y}-${pad(m)}-${pad(d)}`;
  const t = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === s ? s : null;
};

/** Dates as passports print them: 09/03/2023, 09.03.2023, 2023-03-09, 09 MAR 2023, 09 MAR/MARS 23. */
export function printedDates(lines: string[]): string[] {
  const found = new Set<string>();
  for (const raw of lines) {
    const s = raw.toUpperCase().replace(/[OQ](?=[\d/.])|(?<=[\d/.])[OQ]/g, "0");
    for (const m of s.matchAll(/\b(\d{1,2})\s?[/.\-]\s?(\d{1,2})\s?[/.\-]\s?(\d{4})\b/g)) add(+(m[3] ?? 0), +(m[2] ?? 0), +(m[1] ?? 0));
    for (const m of s.trim().matchAll(/\b(\d{2}) (\d{2}) (\d{4})\b|^(\d{2})(\d{2})(\d{4})$/g)) add(+(m[3] ?? m[6] ?? 0), +(m[2] ?? m[5] ?? 0), +(m[1] ?? m[4] ?? 0));
    for (const m of s.matchAll(/\b(\d{4})[/.\-](\d{2})[/.\-](\d{2})\b/g)) add(+(m[1] ?? 0), +(m[2] ?? 0), +(m[3] ?? 0));
    for (const m of s.matchAll(/\b(\d{1,2})\s?([A-Z]{3})[A-Z]*(?:\s?\/\s?[A-ZÀ-Ý]+)?\.?\s?(\d{4}|\d{2})\b/g)) {
      const [, day = "", name = "", year = ""] = m;
      const mm = MONTHS.indexOf(name) + 1;
      if (mm) add(year.length === 4 ? +year : 2000 + +year, mm, +day);
    }
  }
  return [...found];
  function add(y: number, m: number, d: number) {
    const r = y >= 1900 && y < 2100 ? real(y, m, d) : null;
    if (r) found.add(r);
  }
}

/** The date of issue is the printed date that is neither birth nor expiry, sits between them, and best fits a whole number of years. */
export function issueDate(dates: string[], dob: string, expiresOn: string, today: string): string {
  const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;
  const fit = (d: string) => {
    const years = days(d, expiresOn) / 365.2425;
    return Math.abs(years - Math.round(years)) * 365;
  };
  return dates.filter((d) => d !== dob && d !== expiresOn && d < expiresOn && d <= today && (!dob || d > dob) && days(d, expiresOn) < 366 * 11 + 1).sort((a, b) => fit(a) - fit(b))[0] ?? "";
}

export type NameCheck = { value: string; seen: boolean };

/**
 * Looks for a code-line name on the printed page. Also mends the one slip a check digit
 * can't catch: a filler read as a K, so "ASHAKMEERA" becomes "ASHA MEERA", but only when the
 * page prints both words.
 */
export function confirmName(name: string, printed: TextLine[]): NameCheck {
  if (!name) return { value: "", seen: false };
  const words = new Set(printed.flatMap((l) => codeSpellings(l.text)).flatMap((l) => l.split(" ")).filter(Boolean));
  // Readers often run printed words together, so "ASHAMEERA" on the page also backs up "ASHA MEERA".
  if (words.has(name.replace(/ /g, "")) && !words.has(name)) return { value: name, seen: true };
  // Some readers drop the dots: MÜLLER comes back as MULLER, which still backs up MUELLER.
  const plain = (w: string) => w.replace(/([AOU])E/g, "$1");
  const loose = new Set([...words].map(plain));
  const fixed: string[] = [];
  let seen = true;
  for (const w of name.split(" ")) {
    if (words.has(w) || (plain(w) !== w && loose.has(plain(w)))) {
      fixed.push(w);
      continue;
    }
    const split = [...w].map((c, i) => (/[KCE]/.test(c) ? [w.slice(0, i), w.slice(i + 1)] : null)).find((p) => p && (!p[0] || words.has(p[0])) && (!p[1] || words.has(p[1])) && (p[0] || p[1]));
    if (split) fixed.push(...split.filter(Boolean));
    else {
      fixed.push(w);
      seen = false;
    }
  }
  return { value: fixed.join(" "), seen };
}

/**
 * When the filler between surname and given names was missed, "SAMPLEASHA MEERA" can still be put right: the page
 * prints the two names on two lines, and together they spell the same letters.
 */
export function splitByPrint(all: string, printed: TextLine[]): { surname: string; givenNames: string } | null {
  const tight = (s: string) => s.replace(/[^A-Z]/g, "");
  const letters = tight(all);
  const names = [...new Set(printed.flatMap((l) => codeSpellings(l.text)))].filter((n) => tight(n).length > 1);
  for (const a of names) {
    if (!letters.startsWith(tight(a)) || tight(a) === letters) continue;
    const rest = letters.slice(tight(a).length);
    const b = names.filter((n) => tight(n) === rest).sort((x, y) => y.length - x.length)[0];
    if (b) return { surname: a, givenNames: b };
  }
  return null;
}

/** The page prints this whole name on one line. */
export const onOneLine = (name: string, printed: TextLine[]): boolean => {
  const tight = (s: string) => s.replace(/[^A-Z]/g, "");
  return !!name && printed.some((l) => codeSpellings(l.text).some((s) => tight(s) === tight(name)));
};

/** Letters and digits a recogniser swaps, folded together so a small slip in the printed number doesn't matter. */
const fold = (s: string) => s.replace(/[OQDU]/g, "0").replace(/[IL]/g, "1").replace(/S/g, "5").replace(/B/g, "8").replace(/Z/g, "2").replace(/G/g, "6");

/** Is the code line's number also printed on the page? "exact" and "close" both count, but only "exact" settles a look-alike. */
export function numberPrinted(number: string, printed: TextLine[]): "exact" | "close" | "longer" | "no" {
  const tokens = printed.flatMap((l) => {
    const t = l.text.toUpperCase();
    return [...t.split(/\s+/), t];
  }).map((t) => t.replace(/[^A-Z0-9]/g, ""));
  if (tokens.includes(number)) return "exact";
  if (number.length === 9 && tokens.some((t) => t.length > 9 && t.length <= 14 && t.startsWith(number))) return "longer";
  return tokens.some((t) => t.length === number.length && fold(t) === fold(number)) ? "close" : "no";
}
