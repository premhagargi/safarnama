/**
 * JWT authentication utilities for ONE-X-DESTINY backend.
 *
 * - Tokens are issued as httpOnly cookies (name: "oxd_token")
 * - Signed with JWT_SECRET env var
 * - Payload includes userId, role, scoutId (if applicable)
 */

import jwt from "jsonwebtoken";
import { NextRequest } from "next/server";

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-in-production";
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
  return jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
}

export function verifyToken(token: string): JwtPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JwtPayload;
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
  return `${COOKIE_NAME}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax`;
}

export type OtpChallengePayload = {
  email: string;
  otpHash: string;
  name?: string;
  phone?: string;
  whatsappConsent?: boolean;
  exp: number;
};

export function signOtpChallenge(data: Omit<OtpChallengePayload, "exp">, expiresInSeconds = 600): string {
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  return jwt.sign({ ...data, exp }, JWT_SECRET);
}

export function verifyOtpChallenge(token: string): OtpChallengePayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as OtpChallengePayload;
  } catch {
    return null;
  }
}

