/**
 * Idempotency keys for write endpoints.
 *
 * The client generates one key per user intent (one click on "Send refund",
 * one reply) and sends it in the `Idempotency-Key` header, re-using the same key
 * on retries. The server:
 *  - claims (scope, key) with a unique insert before doing any work;
 *  - replays the stored response if the same key comes back after completion;
 *  - answers 409 while the first request is still running;
 *  - refuses a reused key whose body differs (422);
 *  - forgets the key when the handler fails with 5xx, so a retry can act again.
 */
import crypto from "crypto";
import { NextResponse } from "next/server";
import { Prisma, type PrismaClient } from "@prisma/client";
import { err } from "@/lib/api";

export const IDEMPOTENCY_HEADER = "idempotency-key";
const KEY_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;
const TTL_MS = 24 * 60 * 60 * 1000;

export type IdempotencyOptions = {
  prisma: PrismaClient;
  scope: string;
  key: string | null;
  userId?: string | null;
  body: unknown;
  /** When true, a missing key is rejected with 400. */
  required?: boolean;
};

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
    .join(",")}}`;
}

export function hashRequest(body: unknown): string {
  return crypto.createHash("sha256").update(stableStringify(body)).digest("hex");
}

export function readIdempotencyKey(headers: Headers): string | null {
  const raw = headers.get(IDEMPOTENCY_HEADER);
  return raw ? raw.trim() : null;
}

function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

/** P2021: the table isn't in this database yet (schema not pushed). */
export function isMissingTable(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2021";
}

let warnedMissingTable = false;

/**
 * Run `handler` at most once per (scope, key). The handler must return a
 * NextResponse whose body is JSON.
 */
export async function withIdempotency(
  opts: IdempotencyOptions,
  handler: () => Promise<NextResponse>
): Promise<NextResponse> {
  const { prisma, scope, key, userId = null, body, required = false } = opts;

  if (!key) {
    if (required) return err("Idempotency-Key header is required for this action", 400);
    return handler();
  }
  if (!KEY_PATTERN.test(key)) return err("Idempotency-Key must be 8-128 letters, digits, - or _", 400);

  const requestHash = hashRequest(body);
  const now = new Date();

  try {
    await prisma.idempotencyKey.create({
      data: { scope, key, userId, requestHash, expiresAt: new Date(now.getTime() + TTL_MS) },
    });
  } catch (e) {
    if (isMissingTable(e)) {
      // The database hasn't had the IdempotencyKey table added yet. Bookings
      // and payments must keep working, so run unguarded (the client still
      // blocks double clicks) and say so loudly in the logs.
      if (!warnedMissingTable) {
        warnedMissingTable = true;
        console.error("[idempotency] IdempotencyKey table is missing; run `prisma db push`. Requests run without replay protection until then.");
      }
      return handler();
    }
    if (!isUniqueViolation(e)) throw e;
    const existing = await prisma.idempotencyKey.findUnique({ where: { scope_key: { scope, key } } });
    if (!existing) return err("Please retry the request", 409);
    if (existing.expiresAt < now) {
      // An expired key is treated as new: claim it again.
      await prisma.idempotencyKey.delete({ where: { id: existing.id } }).catch(() => undefined);
      return withIdempotency(opts, handler);
    }
    if (existing.userId && userId && existing.userId !== userId) {
      return err("This Idempotency-Key belongs to another user", 422);
    }
    if (existing.requestHash !== requestHash) {
      return err("This Idempotency-Key was already used for a different request", 422);
    }
    if (existing.status !== "COMPLETED" || existing.responseStatus == null) {
      return err("The same request is still being processed. Try again in a moment.", 409);
    }
    const replay = NextResponse.json(existing.responseBody ?? null, { status: existing.responseStatus });
    replay.headers.set("Idempotent-Replayed", "true");
    return replay;
  }

  let response: NextResponse;
  try {
    response = await handler();
  } catch (e) {
    await prisma.idempotencyKey.delete({ where: { scope_key: { scope, key } } }).catch(() => undefined);
    throw e;
  }

  if (response.status >= 500) {
    // Nothing durable happened (or it is unknown): let the client retry with the same key.
    await prisma.idempotencyKey.delete({ where: { scope_key: { scope, key } } }).catch(() => undefined);
    return response;
  }

  const responseBody = await response.clone().json().catch(() => null);
  await prisma.idempotencyKey.update({
    where: { scope_key: { scope, key } },
    data: {
      status: "COMPLETED",
      responseStatus: response.status,
      responseBody: (responseBody ?? Prisma.JsonNull) as Prisma.InputJsonValue,
    },
  });
  return response;
}

/** Housekeeping: delete expired keys. Safe to call opportunistically. */
export async function purgeExpiredIdempotencyKeys(prisma: PrismaClient, now = new Date()): Promise<number> {
  const res = await prisma.idempotencyKey.deleteMany({ where: { expiresAt: { lt: now } } });
  return res.count;
}
