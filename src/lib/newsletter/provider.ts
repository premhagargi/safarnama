/**
 * Email delivery for newsletters, over Resend's REST API (no SDK).
 *
 * Three modes, decided by environment, never by a request:
 *   sandbox  no RESEND_API_KEY: nothing leaves the server; sends are recorded only.
 *   test     a key is set: every recipient is rewritten to Resend's test inbox
 *            (delivered@resend.dev) unless listed in NEWSLETTER_TEST_INBOXES.
 *   live     only when NEWSLETTER_SEND_MODE=live is set as well. Real readers.
 * Going live is a deliberate deployment change, so a stray click can't email customers.
 */

export type SendMode = "sandbox" | "test" | "live";

export const RESEND_TEST_INBOX = "delivered@resend.dev";
const RESEND_URL = "https://api.resend.com";

export function sendMode(): SendMode {
  if (!process.env.RESEND_API_KEY) return "sandbox";
  return process.env.NEWSLETTER_SEND_MODE === "live" ? "live" : "test";
}

export function fromAddress(): string {
  return process.env.NEWSLETTER_FROM || "ONE X DESTINY <onboarding@resend.dev>";
}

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
  return testInboxes().has(email.toLowerCase()) ? email : RESEND_TEST_INBOX;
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
