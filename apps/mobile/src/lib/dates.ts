/** Dates people type, and today where they are. */

/** Adds the slashes while someone types 24121995. */
export function typeDate(raw: string, before: string): string {
  const d = raw.replace(/\D/g, "").slice(0, 8);
  const text = [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join("/");
  // The next slash comes by itself, but deleting must still get past it.
  const grew = raw.length > before.length;
  return grew && (d.length === 2 || d.length === 4) ? `${text}/` : text;
}

/** "24/12/1995" as "1995-12-24". Empty while it isn't a real date. */
export function toIso(typed: string): string {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(typed);
  if (!m) return "";
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const at = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === iso ? iso : "";
}

export const fromIso = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");

/** The day it is in India, as the site counts it. */
export const indiaToday = (now = Date.now()) => new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-12-24" as "24 Dec 2026". */
export const dayText = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1] ?? ""} ${iso.slice(0, 4)}`;
