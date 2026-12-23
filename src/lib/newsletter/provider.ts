/**
 * Email delivery for newsletters: over Resend's REST API (no SDK) when
 * RESEND_API_KEY is set, otherwise through the site's SMTP mailbox (the one
 * that sends sign-in codes). SMTP has no bounce or complaint webhooks and a
 * daily limit (Gmail allows about 500 a day), so it's capped per day.
 *
 * Three modes, decided by environment, never by a request:
 *   sandbox  no provider at all: nothing leaves the server; sends are recorded only.
 *   test     a provider is set: every recipient is rewritten to a test inbox
 *            (Resend's, or the SMTP mailbox itself) unless listed in NEWSLETTER_TEST_INBOXES.
 *   live     only when NEWSLETTER_SEND_MODE=live is set as well. Real readers.
 * Going live is a deliberate deployment change, so a stray click can't email customers.
 */

import { deliver, mailReady } from "@/lib/mail/transport";

export type SendMode = "sandbox" | "test" | "live";

export const RESEND_TEST_INBOX = "delivered@resend.dev";
const RESEND_URL = "https://api.resend.com";

export type Provider = "resend" | "smtp" | "none";
export function provider(): Provider {
  if (process.env.RESEND_API_KEY) return "resend";
  return mailReady() ? "smtp" : "none";
}

/** SMTP only: at most this many newsletter emails a day, leaving room for bookings and sign-in codes. */
export const smtpDailyCap = () => Math.max(0, Number(process.env.NEWSLETTER_DAILY_CAP ?? 300) || 0);

export function sendMode(): SendMode {
  if (provider() === "none") return "sandbox";
  return process.env.NEWSLETTER_SEND_MODE === "live" ? "live" : "test";
}

export function fromAddress(): string {
  return process.env.NEWSLETTER_FROM || "One X Destiny <onboarding@resend.dev>";
}

/** Where test sends land: Resend's test inbox, or the SMTP mailbox itself. */
export const testInbox = () => (provider() === "smtp" ? process.env.SMTP_USER || RESEND_TEST_INBOX : RESEND_TEST_INBOX);

function testInboxes(): Set<string> {
  return new Set(
    (process.env.NEWSLETTER_TEST_INBOXES ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

/** Where an email is actually delivered in the current mode. */
export function deliveryAddress(email: string, mode: SendMode = sendMode()): string {
  if (mode === "live") return email;
  return testInboxes().has(email.toLowerCase()) ? email : testInbox();
}

export type OutboundEmail = {
  /** Our NewsletterSend id, echoed back as a tag so webhooks can be traced. */
  sendId: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
};

export type SendOutcome =
  | { sendId: string; ok: true; providerId: string; deliveredTo: string }
  | { sendId: string; ok: false; retryable: boolean; error: string };

/**
 * Send up to 100 emails in one request. `idempotencyKey` makes a retried
 * batch a no-op at Resend, so a timeout never doubles a send.
 */
export async function sendBatch(emails: OutboundEmail[], idempotencyKey: string): Promise<SendOutcome[]> {
  const mode = sendMode();
  if (emails.length === 0) return [];
  if (emails.length > 100) throw new Error("A batch holds at most 100 emails");

  if (mode === "sandbox") {
    return emails.map((e) => ({ sendId: e.sendId, ok: true, providerId: `sandbox_${e.sendId}`, deliveredTo: "nowhere (sandbox)" }));
  }

  if (provider() === "smtp") {
    // One message each, so one bad address doesn't stop the rest.
    const out: SendOutcome[] = [];
    for (const e of emails) {
      const to = deliveryAddress(e.to, mode);
      try {
        await deliver({ to, subject: mode === "live" ? e.subject : `${e.subject} [to ${e.to}]`, html: e.html, text: e.text, headers: e.headers });
        out.push({ sendId: e.sendId, ok: true, providerId: `smtp_${e.sendId}`, deliveredTo: to });
      } catch (err) {
        out.push({ sendId: e.sendId, ok: false, retryable: true, error: `SMTP: ${err instanceof Error ? err.message : "send failed"}`.slice(0, 300) });
      }
    }
    return out;
  }

  const payload = emails.map((e) => ({
    from: fromAddress(),
    to: [deliveryAddress(e.to, mode)],
    subject: mode === "live" ? e.subject : `${e.subject} [to ${e.to}]`,
    html: e.html,
    text: e.text,
    headers: e.headers,
    tags: [{ name: "newsletter_send", value: e.sendId }],
  }));

  let res: Response;
  try {
    res = await fetch(`${RESEND_URL}/emails/batch`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey.slice(0, 256),
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    const error = e instanceof Error && e.name === "TimeoutError" ? "Resend did not answer in time" : "Couldn't reach Resend";
    return emails.map((m) => ({ sendId: m.sendId, ok: false, retryable: true, error }));
  }

  const body = (await res.json().catch(() => null)) as { data?: Array<{ id: string }>; message?: string } | null;
  if (!res.ok || !body?.data || body.data.length !== emails.length) {
    const retryable = res.status === 429 || res.status >= 500;
    const error = `Resend ${res.status}: ${body?.message ?? "unexpected answer"}`.slice(0, 300);
    return emails.map((m) => ({ sendId: m.sendId, ok: false, retryable, error }));
  }
  return emails.map((m, i) => ({ sendId: m.sendId, ok: true, providerId: body.data![i].id, deliveredTo: payload[i].to[0] }));
}
