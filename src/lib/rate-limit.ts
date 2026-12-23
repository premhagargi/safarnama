import type { NextRequest } from "next/server";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/**
 * Extract best-effort client IP from request headers.
 */
export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Simple fixed-window rate limiter.
 * Returns { allowed: true, remaining } or { allowed: false, retryAfterSeconds }.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: true; remaining: number } | { allowed: false; retryAfterSeconds: number } {
  const now = Date.now();

  // Periodic cleanup to avoid unbounded growth
  if (buckets.size > 5000) {
    for (const [k, b] of buckets.entries()) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, remaining: limit - existing.count };
}

/**
 * Track single-use OTP challenges and failed verification attempts.
 */
const otpUsed = new Map<string, number>(); // jti -> expiresAtMs
const otpFailures = new Map<string, { count: number; expiresAt: number }>();

export function isOtpChallengeConsumed(jti: string): boolean {
  const now = Date.now();
  const exp = otpUsed.get(jti);
  if (!exp) return false;
  if (exp <= now) {
    otpUsed.delete(jti);
    return false;
  }
  return true;
}

export function consumeOtpChallenge(jti: string, ttlMs = 10 * 60 * 1000): void {
  const now = Date.now();
  if (otpUsed.size > 5000) {
    for (const [k, exp] of otpUsed.entries()) {
      if (exp <= now) otpUsed.delete(k);
    }
  }
  otpUsed.set(jti, now + ttlMs);
}

/** Undo consumeOtpChallenge when sign-in fails after the code matched, so the guest can retry the same code. */
export function releaseOtpChallenge(jti: string): void {
  otpUsed.delete(jti);
}

export function recordOtpFailure(jti: string, maxAttempts = 5, ttlMs = 10 * 60 * 1000): boolean {
  const now = Date.now();
  const entry = otpFailures.get(jti);
  if (!entry || entry.expiresAt <= now) {
    otpFailures.set(jti, { count: 1, expiresAt: now + ttlMs });
    return false;
  }
  entry.count += 1;
  if (entry.count >= maxAttempts) {
    consumeOtpChallenge(jti, ttlMs);
    otpFailures.delete(jti);
    return true; // locked out
  }
  return false;
}
