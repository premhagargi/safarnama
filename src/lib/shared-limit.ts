/**
 * Limits that hold across every server.
 *
 * Vercel runs many copies of the site, and each copy has its own memory, so the
 * limits in lib/rate-limit.ts reset whenever a request lands on another copy.
 * For sign-in, codes and the CRM login, these counters live in Postgres instead
 * (table "RateCounter", docs/db/2026-12-30-add-rate-counter.sql). Until that
 * table exists they answer null and callers fall back to the memory limits.
 */
import { getPrisma } from "@/lib/prisma";

type Row = { count: number; resetAt: Date };

/** Counts one hit on `key` inside a window; returns the hits so far, or null if the table isn't there. */
export async function sharedHit(key: string, windowMs: number): Promise<{ count: number; retryAfterSeconds: number } | null> {
  const prisma = getPrisma();
  if (!prisma) return null;
  try {
    const resetAt = new Date(Date.now() + windowMs);
    const rows = await prisma.$queryRaw<Row[]>`
      INSERT INTO "RateCounter" ("key", "count", "resetAt") VALUES (${key}, 1, ${resetAt})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateCounter"."resetAt" <= now() THEN 1 ELSE "RateCounter"."count" + 1 END,
        "resetAt" = CASE WHEN "RateCounter"."resetAt" <= now() THEN EXCLUDED."resetAt" ELSE "RateCounter"."resetAt" END
      RETURNING "count", "resetAt"`;
    const row = rows[0];
    if (!row) return null;
    return { count: Number(row.count), retryAfterSeconds: Math.max(1, Math.ceil((new Date(row.resetAt).getTime() - Date.now()) / 1000)) };
  } catch {
    return null;
  }
}

/** True when `key` was over `limit` in its window. Unknown (no table) counts as allowed. */
export async function sharedOver(key: string, limit: number, windowMs: number): Promise<{ over: boolean; retryAfterSeconds: number }> {
  const hit = await sharedHit(key, windowMs);
  return { over: !!hit && hit.count > limit, retryAfterSeconds: hit?.retryAfterSeconds ?? 0 };
}

/**
 * Marks a one-use key (a sign-in code) as spent. Answers true the first time, false if any
 * server already spent it, null if the table isn't there.
 */
export async function sharedSpend(key: string, ttlMs: number): Promise<boolean | null> {
  const hit = await sharedHit(`spent:${key}`, ttlMs);
  return hit ? hit.count === 1 : null;
}

/** Undo sharedSpend, when sign-in failed after the code matched. */
export async function sharedUnspend(key: string): Promise<void> {
  const prisma = getPrisma();
  if (!prisma) return;
  await prisma.$executeRaw`DELETE FROM "RateCounter" WHERE "key" = ${`spent:${key}`}`.catch(() => undefined);
}

/** A per-network limit for a public form, across every server. Answers the 429 to send, or null. */
export async function formLimit(req: { headers: Headers }, name: string, limit: number, windowMs: number): Promise<Response | null> {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip")?.trim();
  if (!fwd) return null;
  const { over, retryAfterSeconds } = await sharedOver(`form:${name}:${fwd}`, limit, windowMs);
  if (!over) return null;
  return new Response(JSON.stringify({ success: false, error: "Too many tries. Please wait a little and try again.", code: "RATE_LIMITED" }), {
    status: 429,
    headers: { "content-type": "application/json", "retry-after": String(retryAfterSeconds) },
  });
}
