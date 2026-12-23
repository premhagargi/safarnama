/** The thinking behind the sign-in drawer, kept apart from how it looks so it can be tested. */
import { ApiError, explain } from "~/lib/api";

/** What people in India mostly use, most common first. */
export const COMMON = ["gmail.com", "yahoo.com", "outlook.com", "icloud.com"] as const;
const KNOWN = [...COMMON, "hotmail.com", "live.com", "yahoo.co.in", "yahoo.in", "rediffmail.com", "protonmail.com", "proton.me", "me.com", "msn.com", "zoho.com", "zohomail.in"];

export const cleanEmail = (raw: string) => raw.replace(/\s+/g, "").toLowerCase();
export const isEmail = (raw: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail(raw));

/** How many letters to change, add, drop or swap to get from one word to the other. */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  const at = (i: number, j: number) => d[i]?.[j] ?? Infinity;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) best = Math.min(best, at(i - 2, j - 2) + 1);
      d[i]![j] = best;
    }
  return at(a.length, b.length);
}

/** "prem@gmail.com" for "prem@gmial.com"; null when the address looks right or like nothing we know. */
export function betterEmail(raw: string): string | null {
  const email = cleanEmail(raw);
  const [name, domain, more] = email.split("@");
  if (!name || !domain || more !== undefined || KNOWN.includes(domain)) return null;
  // Someone may still be typing "gmail.co" on the way to "gmail.com", so wait for a full ending.
  if (!/\.[a-z]{2,}$/.test(domain) && !/^(gmail|yahoo|outlook|icloud)(com|\.c|\.co)?$/.test(domain)) return null;
  const near = KNOWN.map((k) => ({ k, far: distance(domain, k) })).sort((a, b) => a.far - b.far)[0];
  // A short domain one letter away from another is probably its own, like "ymail.com".
  return near && near.far > 0 && near.far <= 2 && domain !== "ymail.com" && domain !== "mail.com" && domain !== "email.com" ? `${name}@${near.k}` : null;
}

/** Endings to offer once there is something before the @. */
export function endings(raw: string): string[] {
  const email = cleanEmail(raw);
  if (!email) return [];
  const [name, typed] = email.split("@");
  if (!name || (typed !== undefined && typed.includes("."))) return [];
  return COMMON.filter((d) => typed === undefined || d.startsWith(typed));
}
export const withEnding = (raw: string, ending: string) => `${cleanEmail(raw).split("@")[0]}@${ending}`;

/** Six digits from whatever was copied: "482 913", or the whole line around it. */
export function codeIn(text: string): string | null {
  const joined = text.replace(/(\d)[\s-](?=\d)/g, "$1");
  return /(?<!\d)(\d{6})(?!\d)/.exec(joined)?.[1] ?? null;
}

export const RESEND_AFTER = 30_000;
export const LOOK_IN_SPAM_AFTER = 20_000;
export const GOOD_FOR = 10 * 60_000;

/** 0:24 */
export function countdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** What went wrong with a code, and what the guest can do next. */
export interface CodeTrouble {
  text: string;
  /** again: the same code may still work. retype: that code is wrong. renew: only a new code will do. email: this address can't be used. */
  next: "again" | "retype" | "renew" | "email";
}

export function troubleWith(error: unknown): CodeTrouble {
  const code = error instanceof ApiError ? error.code : undefined;
  if (code === "OTP_INVALID") return { text: "That code isn’t right. Check the mail and type it again.", next: "retype" };
  if (code === "OTP_EXPIRED") return { text: "That code no longer works. Get a new one and use that.", next: "renew" };
  if (code === "PASSWORD_REQUIRED") return { text: "This email belongs to our team, so it can’t sign in here. Use another one.", next: "email" };
  if (code === "RATE_LIMITED") return { text: waitWords(error), next: "again" };
  return { text: explain(error), next: "again" };
}

/** The site says "wait 432s". People don't count in seconds past a minute or so. */
export function waitWords(error: unknown): string {
  const seconds = Number(/(\d+)\s*s\b/.exec(error instanceof Error ? error.message : "")?.[1]);
  if (!seconds) return explain(error);
  return seconds <= 90 ? `Too many tries. Wait ${seconds} seconds, then try again.` : `Too many tries. Wait ${Math.ceil(seconds / 60)} minutes, then try again.`;
}
