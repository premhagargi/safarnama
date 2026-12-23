/** Which notifications exist, who controls them, and when they may arrive. Pure, so the app and the tests share it. */

export const KINDS = ["bookings", "refunds", "documents", "travel", "help", "looked"] as const;
export type Kind = (typeof KINDS)[number];
export const isKind = (k: unknown): k is Kind => KINDS.includes(k as Kind);

/** Trips they looked at is marketing: off until they say yes to it, in so many words. */
export const DEFAULTS: Record<Kind, boolean> = { bookings: true, refunds: true, documents: true, travel: true, help: true, looked: false };

/** What they agree to for trips they looked at. Kept with their yes. Change the words, and new guests agree to the new ones. */
export const LOOKED_CONSENT =
  "One X Destiny may remember trips I save or start booking, and notify me when the price drops, seats run low or a new date opens. At most one a week. I can turn this off in Account.";

/** Quiet from 9 at night to 9 in the morning, India time. */
const QUIET_FROM = 21;
const QUIET_TO = 9;
const HOUR = 3_600_000;
const india = (at: Date) => new Date(at.getTime() + 5.5 * HOUR);

export function isNight(at: Date): boolean {
  const h = india(at).getUTCHours();
  return h >= QUIET_FROM || h < QUIET_TO;
}

/** Nine in the morning, India time, next after `at`. */
export function morningAfter(at: Date): Date {
  const local = india(at);
  const day = local.getUTCHours() >= QUIET_TO ? 1 : 0;
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + day, QUIET_TO) - 5.5 * HOUR);
}

/**
 * At night: "wait" holds it until morning, "drop" lets it go because the
 * email already has it and by morning it's old, and "hush" delivers it with no
 * sound, for a guest who wrote to us and is waiting for the answer.
 */
export type AtNight = "wait" | "drop" | "hush";

export const LOW_SEATS = 4;
/** A few rupees off isn't news. */
export const REAL_DROP = 500;
export const LOOKED_EVERY_DAYS = 7;
/** How long we remember a trip someone looked at. */
export const FORGET_AFTER_DAYS = 60;

/** A version of a line, always the same one for the same message. */
export function pick<T>(versions: readonly [T, ...T[]], key: string): T {
  let n = 0;
  for (let i = 0; i < key.length; i++) n = (n * 31 + key.charCodeAt(i)) >>> 0;
  return versions[n % versions.length] ?? versions[0];
}

/** Only screens of the app. The phone checks the same thing before it opens one. */
export const isAppPath = (path: string) => /^\/(booked|documents|help|trip|checkout)\/[A-Za-z0-9-]+(\?dep=[a-z0-9-]+)?$/.test(path);
