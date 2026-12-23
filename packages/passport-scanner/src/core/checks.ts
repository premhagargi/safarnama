/** Checks on what was read. The app decides what to do with each one: nothing here blocks the guest. */
import type { PassportDetails } from "./types";
import { codeSpellings } from "./printed";

export type NameMatch = "SAME" | "ORDER" | "PARTIAL" | "DIFFERENT";
export type Check =
  | { kind: "expired"; on: string }
  | { kind: "expires-soon"; on: string; needed: string }
  | { kind: "name"; match: Exclude<NameMatch, "SAME">; booked: string }
  | { kind: "other-nationality"; code: string };

const TITLES = new Set(["MR", "MRS", "MS", "MISS", "MX", "DR", "PROF", "SHRI", "SRI", "SMT", "KUMARI", "KUM", "MASTER"]);
const tokens = (name: string) => name.toUpperCase().replace(/[^A-Z\s]/g, " ").split(/\s+/).filter((t) => t && !TITLES.has(t));
const covers = (passport: string, booked: string) => passport === booked || (booked.length === 1 && passport.startsWith(booked));

function compareWords(b: string[], p: string[]): NameMatch {
  if (b.join(" ") === p.join(" ")) return "SAME";
  if ([...b].sort().join(" ") === [...p].sort().join(" ")) return "ORDER";
  const left = [...p];
  const found = b.every((w) => {
    const i = left.findIndex((x) => covers(x, w));
    if (i >= 0) left.splice(i, 1);
    return i >= 0;
  });
  return found ? "PARTIAL" : "DIFFERENT";
}

/** Same four answers as the site's own check, but MÜLLER on a booking also matches MUELLER on a passport. */
export function compareNames(booked: string, passport: string): NameMatch | null {
  const p = tokens(codeSpellings(passport)[0] ?? "");
  const tries = codeSpellings(booked).map(tokens).filter((b) => b.length);
  if (!p.length || !tries.length) return null;
  const rank: NameMatch[] = ["SAME", "ORDER", "PARTIAL", "DIFFERENT"];
  return tries.map((b) => compareWords(b, p)).sort((a, b) => rank.indexOf(a) - rank.indexOf(b))[0] ?? null;
}

export function sixMonthsAfter(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 6);
  return d.toISOString().slice(0, 10);
}

export function checkPassport(d: PassportDetails, ctx: { today: string; tripEnds?: string; bookedName?: string }): Check[] {
  const out: Check[] = [];
  if (d.expiresOn && d.expiresOn < ctx.today) out.push({ kind: "expired", on: d.expiresOn });
  else if (d.expiresOn && ctx.tripEnds && d.expiresOn < sixMonthsAfter(ctx.tripEnds)) out.push({ kind: "expires-soon", on: d.expiresOn, needed: sixMonthsAfter(ctx.tripEnds) });
  if (ctx.bookedName) {
    // Order is judged the way passports print it on tickets: given names, then surname.
    const match = compareNames(ctx.bookedName, `${d.givenNames} ${d.surname}`);
    if (match && match !== "SAME") out.push({ kind: "name", match, booked: ctx.bookedName });
  }
  if (d.nationality && d.nationality !== "IND") out.push({ kind: "other-nationality", code: d.nationality });
  return out;
}
