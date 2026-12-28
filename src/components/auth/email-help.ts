/** Small helpers for signing in by email, kept apart from how it looks so they can be tested. */

export const cleanEmail = (raw: string) => raw.replace(/\s+/g, "").toLowerCase();
export const isEmail = (raw: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail(raw));

/** Six digits from whatever was copied: "482 913", or the whole line around it. */
export function codeIn(text: string): string | null {
  const alone = /(?<!\d)(?<!\d[ -])(\d{3})[ -]?(\d{3})(?![ -]?\d)/.exec(text);
  if (alone) return `${alone[1]}${alone[2]}`;
  return /code|otp/i.test(text) ? (/(?<!\d)\d{6}(?!\d)/.exec(text)?.[0] ?? null) : null;
}

/** Where this address's mail opens on the web, when we know. Phones hand these to the mail app if it's there. */
export function inboxFor(email: string): { name: string; href: string } | null {
  const domain = cleanEmail(email).split("@")[1] ?? "";
  if (/^(gmail|googlemail)\.com$/.test(domain)) return { name: "Gmail", href: "https://mail.google.com/mail/" };
  if (/^(outlook|hotmail|live|msn)\./.test(domain)) return { name: "Outlook", href: "https://outlook.live.com/mail/" };
  if (/^(yahoo|ymail)\./.test(domain)) return { name: "Yahoo Mail", href: "https://mail.yahoo.com/" };
  if (/^(icloud|me)\.com$/.test(domain)) return { name: "iCloud Mail", href: "https://www.icloud.com/mail" };
  if (domain === "rediffmail.com") return { name: "Rediffmail", href: "https://mail.rediff.com/" };
  return null;
}

/** 0:24 */
export function countdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** The server says "wait 432s". People don't count in seconds past a minute or so. */
export function inMinutes(message: string): string {
  const seconds = Number(/(\d+)\s*s\b/.exec(message)?.[1]);
  if (!seconds) return message;
  return seconds <= 90 ? `Too many tries. Wait ${seconds} seconds, then try again.` : `Too many tries. Wait ${Math.ceil(seconds / 60)} minutes, then try again.`;
}
