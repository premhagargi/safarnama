/**
 * JWT authentication utilities for ONE-X-DESTINY backend.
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
  iat?: number;
  exp?: number;
};

export function signToken(payload: Omit<JwtPayload, "iat" | "exp">): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: TOKEN_EXPIRY });
}

export function verifyToken(token: string): JwtPayload | null {
  try {
    return jwt.verify(token, getJwtSecret()) as JwtPayload;
  } catch {
    return null;
  }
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
  return verifyToken(token);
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

