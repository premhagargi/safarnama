/** Looking up a booking by its number, for someone who isn't signed in. The site's own names for where it stands. */
import { isPhone } from "../book/rules";
import { isEmail, type Wrong } from "../ask/rules";

export interface Found {
  bookingNumber: string;
  status: string;
  travellers: number;
  leadName: string;
  package: { name: string; duration: string };
  financials: { totalAmount: number };
  refund: { refundNumber: string; status: string; amount: number; deductionAmount: number; speed: string; arn: string | null; bankGuidance: string | null } | null;
}

type Mood = "ok" | "wait" | "over";

const STATUS: Record<string, { text: string; mood: Mood }> = {
  PENDING: { text: "Awaiting payment", mood: "wait" },
  PAYMENT_INITIATED: { text: "Awaiting payment", mood: "wait" },
  CONFIRMED: { text: "Confirmed", mood: "ok" },
  COMPLETED: { text: "Trip completed", mood: "ok" },
  CANCELLED: { text: "Cancelled", mood: "over" },
  EXPIRED: { text: "Hold expired", mood: "over" },
  REFUND_PENDING: { text: "Refund on its way", mood: "wait" },
  REFUNDED: { text: "Refunded", mood: "over" },
};
const REFUND: Record<string, string> = { PENDING: "Being sent", PROCESSED: "Sent", FAILED: "Bank returned it, resending" };

export const statusOf = (s: string) => STATUS[s] ?? { text: "Being updated", mood: "wait" as const };
export const refundOf = (s: string) => REFUND[s] ?? "Being updated";

/** Typed on a phone, a number picks up spaces and small letters. */
export const tidyNumber = (raw: string) => raw.replace(/\s+/g, "").toUpperCase();

export function lookupProblem(number: string, who: string): Wrong | null {
  if (!tidyNumber(number)) return { field: "number", text: "Add your booking number. It’s in your confirmation email." };
  if (!/^OXD-BK-\d{4}-\d{3,}$/.test(tidyNumber(number))) return { field: "number", text: "It should look like OXD-BK-2026-104823." };
  if (!who.trim()) return { field: "who", text: "Add the email or phone you booked with." };
  if (!isEmail(who) && !isPhone(who)) return { field: "who", text: "That doesn’t look like a full email or phone number." };
  return null;
}
