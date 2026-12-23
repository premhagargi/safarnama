/** Writes code lines the way a passport office would, to test the reader against. Every person here is invented. */
import { checkDigit } from "../../src/core/mrz";

const pad = (s: string, n: number) => (s + "<".repeat(n)).slice(0, n);
export type Made = { type?: string; issuer: string; nationality?: string; surname: string; given: string; number: string; dob: string; sex?: string; expiry: string; optional?: string; emptyDigit?: "<" | "0" };

export function writeLines(p: Made): [string, string] {
  const names = `${p.surname.replace(/ /g, "<")}<<${p.given.replace(/ /g, "<")}`;
  const first = `${pad(p.type ?? "P", 2)}${pad(p.issuer, 3)}${pad(names, 39)}`;
  const num = pad(p.number, 9), opt = pad(p.optional ?? "", 14);
  const a = num + checkDigit(num), b = p.dob + checkDigit(p.dob), c = p.expiry + checkDigit(p.expiry);
  const d = opt + (p.optional ? checkDigit(opt) : p.emptyDigit ?? "0");
  return [first, `${a}${pad(p.nationality ?? p.issuer, 3)}${b}${p.sex ?? "F"}${c}${d}${checkDigit(a + b + c + d)}`];
}
