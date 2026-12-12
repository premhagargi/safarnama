/**
 * WhatsApp settings, read from the environment only (never from a request),
 * mirroring the newsletter modes:
 *
 *   sandbox  WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID missing:
 *            nothing leaves the server; messages are recorded as skipped.
 *   test     both are set: we message only numbers listed in
 *            WHATSAPP_TEST_NUMBERS (Meta's test setup allows the same few).
 *   live     WHATSAPP_SEND_MODE=live as well: real guests who opted in.
 *
 * Going live is a deliberate deployment change, so nothing in the CRM can
 * start messaging customers by accident.
 */
import { normalizePhoneNumber } from "@/lib/phone";

export type WhatsAppMode = "sandbox" | "test" | "live";

const DEFAULT_API_VERSION = "v21.0";

export function whatsappMode(): WhatsAppMode {
  if (!process.env.WHATSAPP_ACCESS_TOKEN || !process.env.WHATSAPP_PHONE_NUMBER_ID) return "sandbox";
  return process.env.WHATSAPP_SEND_MODE === "live" ? "live" : "test";
}

export function whatsappCredentials(): { token: string; phoneNumberId: string; version: string } | null {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) return null;
  const version = /^v\d+\.\d+$/.test(process.env.WHATSAPP_API_VERSION ?? "")
    ? (process.env.WHATSAPP_API_VERSION as string)
    : DEFAULT_API_VERSION;
  return { token, phoneNumberId, version };
}

/** E.164, or null when the input isn't a usable number. */
export function toE164(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const r = normalizePhoneNumber(raw);
  return r.isValid ? r.normalized : null;
}

/** Numbers allowed to receive messages in test mode, as E.164. */
export function testNumbers(): string[] {
  const out = new Set<string>();
  for (const part of (process.env.WHATSAPP_TEST_NUMBERS ?? "").split(",")) {
    const n = toE164(part.trim());
    if (n) out.add(n);
  }
  return [...out];
}

export function canReach(phone: string, mode: WhatsAppMode = whatsappMode()): boolean {
  if (mode === "live") return true;
  if (mode === "test") return testNumbers().includes(phone);
  return false;
}

/** "+91 •••• ••3210": enough to recognise a number without showing all of it. */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6) return phone;
  const cc = phone.startsWith("+91") ? "+91" : `+${digits.slice(0, Math.max(1, digits.length - 10))}`;
  return `${cc} •••• ••${digits.slice(-4)}`;
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://onexdestiny.com").replace(/\/+$/, "");
}
