/** Checks on each detail as the guest types or confirms it. Broad on purpose: it has to hold for every country. */
import type { Field, PassportDetails } from "./types";

const real = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

export type FieldProblem = "empty" | "letters" | "number" | "date" | "future" | "order" | "past";

export function fieldProblem(field: Field, value: string, d: PassportDetails, today: string): FieldProblem | null {
  const v = value.trim();
  switch (field) {
    case "surname":
      return v && !/^[\p{L}][\p{L} .'’-]*$/u.test(v) ? "letters" : null;
    case "givenNames":
      return !v ? "empty" : /^[\p{L}][\p{L} .'’-]*$/u.test(v) ? null : "letters";
    case "number":
      return !v ? "empty" : /^(?=.*\d)[A-Z0-9]{5,14}$/.test(v) && !/^\d{12}$/.test(v) ? null : "number";
    case "nationality":
      return v ? null : "empty";
    case "sex":
      return /^[FMX]$/.test(v) ? null : "empty";
    case "dob":
      return !v ? "empty" : !real(v) || v < "1900-01-01" ? "date" : v >= today ? "future" : null;
    case "issuedOn":
      return !v ? "empty" : !real(v) ? "date" : v > today ? "future" : (d.dob && v < d.dob) || (d.expiresOn && v >= d.expiresOn) ? "order" : null;
    case "expiresOn":
      return !v ? "empty" : !real(v) || v > "2100-01-01" ? "date" : d.issuedOn && v <= d.issuedOn ? "order" : null;
  }
}
