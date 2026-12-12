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

const UNREACHABLE = { ok: false, reason: "The health check could not be reached." };

async function readHealth(url: string): Promise<{ ok: boolean } & Record<string, unknown>> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ...body, ok: res.ok };
  } catch {
    return UNREACHABLE;
  }
}

export const fetchDbHealth = async (): Promise<DbHealth> => (await readHealth("/api/health/db/")) as DbHealth;
export const fetchPaymentHealth = async (): Promise<PaymentHealth> => (await readHealth("/api/health/payment/")) as PaymentHealth;
