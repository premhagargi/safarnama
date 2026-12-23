/**
 * JWT authentication utilities for One X Destiny backend.
 *
 * - Tokens are issued as httpOnly cookies (name: "oxd_token")
 * - Signed with JWT_SECRET env var
 * - Payload includes userId, role, scoutId (if applicable)
 */

import crypto from "crypto";
import jwt from "jsonwebtoken";
import { NextRequest } from "next/server";

const DEV_FALLBACK_SECRET = "dev-secret-change-in-production";

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production" && (!secret || secret === DEV_FALLBACK_SECRET)) {
    throw new Error("JWT_SECRET must be configured in production");
  }
  return secret || DEV_FALLBACK_SECRET;
}

const TOKEN_EXPIRY = "7d";
export const COOKIE_NAME = "oxd_token";

export type JwtPayload = {
  sub: string;       // userId
  role: string;      // UserRole
  scoutId?: string;  // present if role === SCOUT
  scope?: string;    // "admin" on CRM tokens only
  iat?: number;
  exp?: number;
};

export function signToken(payload: Omit<JwtPayload, "iat" | "exp">, seconds?: number): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: seconds ?? TOKEN_EXPIRY });
}

/**
 * A session token, and nothing else. The same secret also signs private links
 * and sign-in challenges; those have no user id, and a query filtered by a
 * missing id returns everyone's rows. So a user id is required.
 */
export function verifyToken(token: string): JwtPayload | null {
  try {
    const p = jwt.verify(token, getJwtSecret()) as JwtPayload & { typ?: unknown; jti?: unknown };
    const isSession = typeof p.sub === "string" && p.sub !== "" && typeof p.role === "string" && p.typ === undefined && p.jti === undefined;
    return isSession ? p : null;
  } catch {
    return null;
  }
}

/**
 * How a sign-in code is carried inside its challenge token. The token is
 * readable by whoever asked for it, so the fingerprint is keyed with the server
 * secret: without it, six digits can't be guessed offline.
 */
export function otpFingerprint(email: string, otp: string): string {
  return crypto.createHmac("sha256", getJwtSecret()).update(`otp:${email}:${otp}`).digest("hex");
}

/**
 * Extract and verify the JWT from the incoming request cookie.
 * Returns null if missing or invalid.
 */
export function getAuthFromRequest(req: NextRequest): JwtPayload | null {
  let token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) {
    const authHeader = req.headers.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.slice(7).trim();
    }
  }
  if (!token) return null;
  const payload = verifyToken(token);
  // The customer session never carries a team role. Team sign-ins live in their own cookie.
  if (!payload || payload.scope === ADMIN_SCOPE || isTeamRole(payload.role)) return null;
  return payload;
}

/** The customer session from a cookie value, for server components. Same rules as getAuthFromRequest. */
export function customerFromCookie(token: string | undefined | null): JwtPayload | null {
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload || payload.scope === ADMIN_SCOPE || isTeamRole(payload.role)) return null;
  return payload;
}

/* ─── CRM (team) session ───────────────────────────────────────────────────
 * The CRM has its own cookie and its own token scope, so a customer sign-in can
 * never open it and a team sign-in never shows up as a customer on the site.
 */
export const ADMIN_COOKIE_NAME = "oxd_admin";
export const ADMIN_SCOPE = "admin";

export function isTeamRole(role: string | undefined | null): boolean {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

export function signAdminToken(payload: { sub: string; role: string }): string {
  return jwt.sign({ ...payload, scope: ADMIN_SCOPE }, getJwtSecret(), { expiresIn: TOKEN_EXPIRY });
}

/** A team token: valid signature, admin scope and a team role. Anything else is null. */
export function verifyAdminToken(token: string | undefined | null): JwtPayload | null {
  if (!token) return null;
  const payload = verifyToken(token);
  return payload && payload.scope === ADMIN_SCOPE && isTeamRole(payload.role) ? payload : null;
}

/** The CRM session, from the admin cookie or (for scripts) an admin-scoped Bearer token. */
export function getAdminAuthFromRequest(req: NextRequest): JwtPayload | null {
  const cookie = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (cookie) return verifyAdminToken(cookie);
  const authHeader = req.headers.get("authorization");
  return authHeader?.startsWith("Bearer ") ? verifyAdminToken(authHeader.slice(7).trim()) : null;
}

function adminCookie(value: string, maxAge: number): string {
  return [
    `${ADMIN_COOKIE_NAME}=${value}`,
    `Max-Age=${maxAge}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    process.env.NODE_ENV === "production" ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

export function buildAdminCookie(token: string): string {
  return adminCookie(token, 7 * 24 * 60 * 60);
}

export function buildAdminLogoutCookie(): string {
  return adminCookie("", 0);
}

/** Build the Set-Cookie header string for issuing the auth token */
export function buildAuthCookie(token: string): string {
  const isProduction = process.env.NODE_ENV === "production";
  const maxAge = 7 * 24 * 60 * 60; // 7 days in seconds
  return [
    `${COOKIE_NAME}=${token}`,
    `Max-Age=${maxAge}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    isProduction ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

/** Build the Set-Cookie header string to clear the auth token */
export function buildLogoutCookie(): string {
  const isProduction = process.env.NODE_ENV === "production";
  return [
    `${COOKIE_NAME}=`,
    "Max-Age=0",
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    isProduction ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

export type OtpChallengePayload = {
  jti: string;
  email: string;
  otpHash: string;
  name?: string;
  phone?: string;
  whatsappConsent?: boolean;
  exp: number;
};

export function signOtpChallenge(
  data: Omit<OtpChallengePayload, "exp" | "jti">,
  expiresInSeconds = 600
): string {
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const jti = crypto.randomUUID();
  return jwt.sign({ ...data, jti, exp }, getJwtSecret());
}

export function verifyOtpChallenge(token: string): OtpChallengePayload | null {
  try {
    const payload = jwt.verify(token, getJwtSecret()) as OtpChallengePayload;
    if (!payload?.jti || !payload?.email || !payload?.otpHash) return null;
    return payload;
  } catch {
    return null;
  }
}

