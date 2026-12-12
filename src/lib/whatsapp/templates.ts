/**
 * The message templates we send. WhatsApp only lets a business start a
 * conversation with a template Meta has approved, so each one below must be
 * created in WhatsApp Manager with exactly this name, language "en",
 * category Utility, and this body. {{n}} are filled in, in order.
 *
 * Kept free of anything that promises a reply: we don't read inbound
 * messages yet, except STOP, which opts the number out.
 */
import type { WhatsAppKind } from "@prisma/client";

export type TemplateSpec = {
  name: string;
  /** Shown in the CRM. */
  label: string;
  body: string;
  params: string[];
};

export const TEMPLATES: Record<Exclude<WhatsAppKind, "TEST">, TemplateSpec> = {
  BOOKING_CONFIRMED: {
    name: "booking_confirmed",
    label: "Booking confirmed",
    body:
      "Hi {{1}}, your booking {{2}} is confirmed. Trip: {{3}}, departing {{4}}, for {{5}}. We'll send pickup details closer to the date. Reply STOP to stop these messages.",
    params: ["Guest's first name", "Booking number", "Trip name", "Departure date", "Travellers"],
  },
  PAYMENT_REMINDER: {
    name: "payment_reminder",
    label: "Payment reminder",
    body:
      "Hi {{1}}, we're holding {{2}} on {{3}} until {{4}} IST, but the payment hasn't come through yet. You can finish booking here: {{5}} . After that time the seats go back on sale. Reply STOP to stop these messages.",
    params: ["Guest's first name", "Seats", "Trip name", "Hold ends at", "Link to the trip"],
  },
  TICKET_REPLY: {
    name: "ticket_reply",
    label: "Support reply",
    body:
      "Hi {{1}}, our team has replied to your request {{2}}. You can read it and answer here: {{3}} . The same reply is in your email. Reply STOP to stop these messages.",
    params: ["Guest's first name", "Ticket number", "Link to the ticket"],
  },
  TICKET_CLOSED: {
    name: "ticket_closed",
    label: "Support request resolved",
    body:
      "Hi {{1}}, we've marked your request {{2}} as resolved. You can still read the whole conversation here: {{3}} . Reply STOP to stop these messages.",
    params: ["Guest's first name", "Ticket number", "Link to the ticket"],
  },
};

/** Meta's built-in template, present in every account: used for the test button. */
export const HELLO_WORLD = { name: "hello_world", language: "en_US" } as const;

export const KIND_LABELS: Record<WhatsAppKind, string> = {
  BOOKING_CONFIRMED: TEMPLATES.BOOKING_CONFIRMED.label,
  PAYMENT_REMINDER: TEMPLATES.PAYMENT_REMINDER.label,
  TICKET_REPLY: TEMPLATES.TICKET_REPLY.label,
  TICKET_CLOSED: TEMPLATES.TICKET_CLOSED.label,
  TEST: "Test message",
};

/** Meta rejects parameters with new lines, tabs or runs of spaces. */
export function cleanParam(value: string, max = 300): string {
  const v = value.replace(/\s+/g, " ").trim();
  return v.length > max ? `${v.slice(0, max - 1)}…` : v || "-";
}

export function firstName(name: string): string {
  return cleanParam(name.trim().split(/\s+/)[0] || "there", 60);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "17 Jul 2027" from a departure slug like "spi-2027-07-17--bengaluru". */
export function departureFromSlug(slug: string): string {
  const m = /(\d{4})-(\d{2})-(\d{2})/.exec(slug);
  if (!m) return "on the date in your booking";
  const month = MONTHS[Number(m[2]) - 1];
  return month ? `${Number(m[3])} ${month} ${m[1]}` : "on the date in your booking";
}

export function seatsLabel(n: number): string {
  return n === 1 ? "1 traveller" : `${n} travellers`;
}

/** "14:32" in IST. */
export function istClock(d: Date): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
}
