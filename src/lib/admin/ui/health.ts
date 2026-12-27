import { plainText } from "@/lib/admin/ui/errors";

/**
 * Health endpoints (/api/health/*) answer plain JSON, not the `{ success, data }` envelope,
 * and use a 503 status to mean "down" — so they are read with fetch, never thrown on.
 */
export type DbHealth = {
  ok: boolean;
  latencyMs?: number;
  counts?: { submissions: number; users: number; packages: number; bookings: number };
  reason?: string;
};

export type PaymentHealth = {
  ok: boolean;
  mode?: "live" | "test" | "unknown" | "unconfigured";
  webhookSecretConfigured?: boolean;
  reason?: string;
};

const UNREACHABLE = { ok: false, reason: "The health check couldn't be reached. Check your connection and press Check again." };
const TOO_SLOW = { ok: false, reason: "The health check didn't answer within 10 seconds. Press Check again." };

async function readHealth(url: string, downReason: string): Promise<{ ok: boolean } & Record<string, unknown>> {
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    // A driver error can be long and technical; the team gets one plain line instead.
    const reason = typeof body.reason === "string" ? plainText(body.reason, downReason) : undefined;
    return { ...body, ...(reason ? { reason } : {}), ok: res.ok };
  } catch (e) {
    return e instanceof DOMException && e.name === "TimeoutError" ? TOO_SLOW : UNREACHABLE;
  }
}

export const fetchDbHealth = async (): Promise<DbHealth> =>
  (await readHealth("/api/health/db/", "The database didn't answer. Check its connection settings and the provider's status page.")) as DbHealth;
export const fetchPaymentHealth = async (): Promise<PaymentHealth> =>
  (await readHealth("/api/health/payment/", "The payment gateway check failed. Check the Razorpay keys in the server settings.")) as PaymentHealth;
