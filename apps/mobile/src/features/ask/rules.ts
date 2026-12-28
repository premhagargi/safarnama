/** The site's public forms: what each must hold, and how it is sent. */
import { isPhone } from "../book/rules";

export const isEmail = (raw: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw.trim());

export interface Contact {
  name: string;
  phone: string;
  email: string;
}

export interface Wrong {
  field: string;
  text: string;
}

/** The first thing to put right, from the top down. */
export function contactProblem(c: Contact, emailNeeded = false): Wrong | null {
  if (c.name.trim().length < 2) return { field: "name", text: "Tell us your name, so we know who to ask for." };
  if (!c.phone.trim()) return { field: "phone", text: "Add a number we can call or message you on." };
  if (!isPhone(c.phone)) return { field: "phone", text: "That number doesn’t look right. Check it once." };
  if (emailNeeded && !c.email.trim()) return { field: "email", text: "Add your email, so we can write back." };
  if (c.email.trim() && !isEmail(c.email)) return { field: "email", text: "That email doesn’t look complete." };
  return null;
}

/**
 * The line the team sees first. A general enquiry's message goes here too,
 * because the site's inbox keeps the message only for questions about a trip.
 */
export function enquirySubject(place: string, message: string): string | undefined {
  const text = [place, message.trim().replace(/\s+/g, " ")].filter(Boolean).join(": ");
  return text ? text.slice(0, 160) : undefined;
}

/** The same words make the same key, so a double tap or a retry lands once. Any change makes a new one. */
export function fingerprint(body: unknown): string {
  const text = JSON.stringify(body);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return `${text.length.toString(36)}${h.toString(36)}`;
}
