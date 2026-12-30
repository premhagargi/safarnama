/**
 * POST /api/auth/otp/verify
 *
 * Verifies the 6-digit OTP code against the signed challenge token.
 * Creates or retrieves the User row, issues oxd_token session cookie,
 * and logs the customer in.
 */
import { NextRequest } from "next/server";
import crypto from "crypto";
import { verifyOtpChallenge, signToken, buildAuthCookie, otpFingerprint } from "@/lib/auth";
import { sharedOver, sharedSpend, sharedUnspend } from "@/lib/shared-limit";
import { isAppClient, startAppSession, wantsTripNews } from "@/lib/app-session";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";
import { normalizePhoneNumber } from "@/lib/phone";
import {
  checkRateLimit,
  consumeOtpChallenge,
  getClientIp,
  isOtpChallengeConsumed,
  recordOtpFailure,
  releaseOtpChallenge,
} from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  let consumedJti: string | null = null;
  try {
    const body = await req.json().catch(() => null);
    if (!body?.email || !body?.otp || !body?.challengeToken) {
      return err("Email, OTP code, and challenge token are required", 400);
    }

    const email = String(body.email).trim().toLowerCase();
    const inputOtp = String(body.otp).trim();
    const challengeToken = String(body.challengeToken);

    const ip = getClientIp(req);
    const rl = checkRateLimit(`otp-verify:${ip}:${email}`, 10, 10 * 60 * 1000);
    if (!rl.allowed) {
      return err(
        `Too many verification attempts. Please wait ${rl.retryAfterSeconds}s and request a new code.`,
        429,
        "RATE_LIMITED"
      );
    }

    // The same limit for the email across every server: 10 tries in 10 minutes.
    const shared = await sharedOver(`otp-verify:${email}`, 10, 10 * 60 * 1000);
    if (shared.over) {
      return err(`Too many verification attempts. Please wait ${shared.retryAfterSeconds}s and request a new code.`, 429, "RATE_LIMITED");
    }

    // Verify cryptographic challenge token
    const payload = verifyOtpChallenge(challengeToken);
    if (!payload || isOtpChallengeConsumed(payload.jti)) {
      return err("Verification session has expired. Please request a new code.", 401, "OTP_EXPIRED");
    }

    if (payload.email !== email) {
      return err("Email address mismatch", 400);
    }

    // Timing-safe OTP hash verification + max 5 attempts per challenge
    const inputHash = otpFingerprint(email, inputOtp);
    const hashesMatch =
      inputHash.length === payload.otpHash.length &&
      crypto.timingSafeEqual(Buffer.from(inputHash), Buffer.from(payload.otpHash));

    if (!hashesMatch) {
      const locked = recordOtpFailure(payload.jti, 5);
      return err(
        locked
          ? "Too many incorrect codes. Please request a new verification code."
          : "Incorrect verification code. Please check your email and try again.",
        401,
        locked ? "OTP_EXPIRED" : "OTP_INVALID"
      );
    }

    // Single-use: burn this challenge token immediately on success, on every server.
    if ((await sharedSpend(`otp:${payload.jti}`, 10 * 60 * 1000)) === false) {
      return err("Verification session has expired. Please request a new code.", 401, "OTP_EXPIRED");
    }
    consumeOtpChallenge(payload.jti);
    consumedJti = payload.jti;

    const prisma = getPrisma();
    if (!prisma) {
      releaseOtpChallenge(payload.jti);
      await sharedUnspend(`otp:${payload.jti}`);
      return serverError("Database not configured");
    }

    const name = payload.name || (typeof body.name === "string" ? body.name.trim() : null) || email.split("@")[0];
    const rawPhone = payload.phone || (typeof body.phone === "string" ? body.phone.trim() : null);

    let normalizedPhone: string | null = null;
    if (rawPhone) {
      const p = normalizePhoneNumber(rawPhone);
      if (p.isValid) normalizedPhone = p.normalized;
    }

    // Match strictly by verified email (never OR phone, preventing account takeover)
    let user = await prisma.user.findUnique({
      where: { email },
      include: { scout: { select: { id: true } } },
    });

    if (user) {
      if (user.role === "ADMIN" || user.role === "SUPER_ADMIN") {
        return err(
          "Administrative accounts must sign in with password.",
          403,
          "PASSWORD_REQUIRED"
        );
      }
      // Update phone or name if user didn't have it (and phone isn't already taken by another user)
      let safePhoneToSet: string | undefined;
      if (normalizedPhone && !user.phone) {
        const phoneOwner = await prisma.user.findFirst({
          where: { phone: normalizedPhone },
          select: { id: true },
        });
        if (!phoneOwner) safePhoneToSet = normalizedPhone;
      }
      if (safePhoneToSet || (name && !user.name)) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            ...(safePhoneToSet ? { phone: safePhoneToSet } : {}),
            ...(name && !user.name ? { name } : {}),
          },
          include: { scout: { select: { id: true } } },
        });
      }
    } else {
      let safePhone: string | null = normalizedPhone;
      if (safePhone) {
        const phoneOwner = await prisma.user.findFirst({
          where: { phone: safePhone },
          select: { id: true },
        });
        if (phoneOwner) safePhone = null;
      }
      user = await prisma.user.create({
        data: {
          email,
          name,
          phone: safePhone,
          role: "MEMBER",
        },
        include: { scout: { select: { id: true } } },
      });
    }

    // The phone app keeps its own session, in the phone's secure storage. It never gets a cookie.
    if (isAppClient(req)) {
      const session = await startAppSession(prisma, user, typeof body.device === "string" ? body.device : null);
      if (body.tripNews === true) await wantsTripNews(prisma, user);
      return ok({ id: user.id, email: user.email, name: user.name, phone: user.phone, role: user.role, session });
    }

    // Sign standard user session JWT
    const sessionToken = signToken({
      sub: user.id,
      role: user.role,
      ...(user.scout ? { scoutId: user.scout.id } : {}),
    });

    const response = ok({
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
    });

    // Set 7-day httpOnly auth cookie
    response.headers.set("Set-Cookie", buildAuthCookie(sessionToken));
    return response;
  } catch (e) {
    // The code was right but sign-in failed (database error, timeout): let the
    // same code be tried again rather than forcing a new one.
    if (consumedJti) {
      releaseOtpChallenge(consumedJti);
      await sharedUnspend(`otp:${consumedJti}`);
    }
    console.error("[otp/verify]", e);
    return serverError();
  }
}
