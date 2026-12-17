/** What a travel document must contain. Safe to import in the browser. */
export const DOC_TYPES = [
  { value: "PASSPORT", label: "Passport" },
  { value: "VOTER_ID", label: "Voter ID" },
  { value: "DRIVING_LICENSE", label: "Driving licence" },
] as const;
export type DocType = (typeof DOC_TYPES)[number]["value"];
export const docLabel = (v: string) => DOC_TYPES.find((d) => d.value === v)?.label ?? v;

/** Vercel accepts request bodies up to 4.5 MB, so a file must fit under that with the form. */
export const MAX_FILE_BYTES = 3.5 * 1024 * 1024;
export const FILE_ACCEPT = "image/jpeg,image/png,application/pdf";
export const KEEP_DAYS_AFTER_TRIP = 30;

/** The file's real type, from its first bytes. The name and browser's claim are ignored. */
export function sniffFile(b: Uint8Array): "image/jpeg" | "image/png" | "application/pdf" | null {
  const has = (...sig: number[]) => sig.every((x, i) => b[i] === x);
  if (has(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (has(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (has(0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  return null;
}

export type DocDetails = { docType: DocType; fullName: string; number: string; nationality: string; dob: string; expiry: string };
export type DocProblem = { field: keyof DocDetails | "file" | "consent"; message: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const realDay = (s: string) => DAY.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

export function sixMonthsAfter(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 6);
  return d.toISOString().slice(0, 10);
}

export function checkDetails(
  input: Record<string, unknown>,
  trip: { passportOnly: boolean; end: string; today: string }
): { ok: true; details: DocDetails } | ({ ok: false } & DocProblem) {
  const text = (k: string) => String(input[k] ?? "").trim();
  const d: DocDetails = {
    docType: text("docType") as DocType,
    fullName: text("fullName").replace(/\s+/g, " "),
    number: text("number").replace(/[\s-]+/g, "").toUpperCase(),
    nationality: text("nationality"),
    dob: text("dob"),
    expiry: text("expiry"),
  };
  const no = (field: DocProblem["field"], message: string) => ({ ok: false as const, field, message });
  if (!DOC_TYPES.some((t) => t.value === d.docType)) return no("docType", "Choose a document.");
  if (trip.passportOnly && d.docType !== "PASSPORT") return no("docType", "This trip leaves India, so we need a passport.");
  if (d.fullName.length < 2 || d.fullName.length > 120) return no("fullName", "Enter the name exactly as on the document.");
  if (/^\d{12}$/.test(d.number)) return no("number", "That looks like an Aadhaar number. Please use another ID; we don't keep Aadhaar.");
  if (!/^[A-Z0-9/]{5,20}$/.test(d.number)) return no("number", "Enter the document number.");
  if (!realDay(d.dob) || d.dob >= trip.today || d.dob < "1900-01-01") return no("dob", "Enter the date of birth.");
  if (d.expiry && !realDay(d.expiry)) return no("expiry", "Enter a valid expiry date.");
  if (d.docType === "PASSPORT") {
    if (d.nationality.length < 2 || d.nationality.length > 60) return no("nationality", "Enter the nationality on the passport.");
    if (!d.expiry) return no("expiry", "Enter the passport's expiry date.");
    if (d.expiry < sixMonthsAfter(trip.end)) return no("expiry", "The passport must be valid for 6 months after the trip ends. Please renew it first.");
  } else if (d.expiry && d.expiry < trip.end) {
    return no("expiry", "This document expires before the trip ends.");
  }
  return { ok: true, details: d };
}
