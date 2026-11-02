/**
 * POST /api/auth/otp/verify
 *
 * Verifies the 6-digit OTP code against the signed challenge token.
 * Creates or retrieves the User row, issues oxd_token session cookie,
 * and logs the customer in.
 */
import { NextRequest } from "next/server";
import crypto from "crypto";
import { verifyOtpChallenge, signToken, buildAuthCookie } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";
import { normalizePhoneNumber } from "@/lib/phone";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body?.email || !body?.otp || !body?.challengeToken) {
      return err("Email, OTP code, and challenge token are required", 400);
    }

    const email = body.email.trim().toLowerCase();
    const inputOtp = String(body.otp).trim();
    const challengeToken = String(body.challengeToken);

    // Verify cryptographic challenge token
    const payload = verifyOtpChallenge(challengeToken);
    if (!payload) {
      return err("Verification session has expired. Please request a new code.", 401, "OTP_EXPIRED");
    }

    if (payload.email !== email) {
      return err("Email address mismatch", 400);
    }

    // Verify OTP hash
    const inputHash = crypto.createHash("sha256").update(inputOtp).digest("hex");
    if (inputHash !== payload.otpHash) {
      return err("Incorrect verification code. Please check your email and try again.", 401, "OTP_INVALID");
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const name = payload.name || (typeof body.name === "string" ? body.name.trim() : null) || email.split("@")[0];
    const rawPhone = payload.phone || (typeof body.phone === "string" ? body.phone.trim() : null);

    let normalizedPhone: string | null = null;
    if (rawPhone) {
      const p = normalizePhoneNumber(rawPhone);
      if (p.isValid) normalizedPhone = p.normalized;
    }

    // Find or create User
    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          ...(normalizedPhone ? [{ phone: normalizedPhone }] : []),
        ],
      },
    });

    if (user) {
      // Update phone or name if user didn't have it
      if ((normalizedPhone && !user.phone) || (name && !user.name)) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            ...(normalizedPhone && !user.phone ? { phone: normalizedPhone } : {}),
            ...(name && !user.name ? { name } : {}),
          },
        });
      }
    } else {
      user = await prisma.user.create({
        data: {
          email,
          name,
          phone: normalizedPhone,
          role: "MEMBER",
        },
      });
    }

    // Sign standard user session JWT
    const sessionToken = signToken({
      sub: user.id,
      role: user.role,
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
    console.error("[otp/verify]", e);
    return serverError();
  }
}
