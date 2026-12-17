/** Proof that someone can read an inbox: the six-digit code from /api/auth/otp/send. */
import crypto from "crypto";
import { otpFingerprint, verifyOtpChallenge } from "@/lib/auth";
import { consumeOtpChallenge, isOtpChallengeConsumed, recordOtpFailure } from "@/lib/rate-limit";

/** Null when the code is right (and now spent), otherwise what to tell the person. */
export function checkEmailCode(email: string, code: unknown, challengeToken: unknown): string | null {
  if (typeof code !== "string" || typeof challengeToken !== "string" || !code || !challengeToken) return "Enter the code we emailed you.";
  const payload = verifyOtpChallenge(challengeToken);
  if (!payload || isOtpChallengeConsumed(payload.jti) || payload.email !== email.trim().toLowerCase()) return "That code has expired. Ask for a new one.";
  const given = otpFingerprint(payload.email, code.trim());
  if (given.length !== payload.otpHash.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(payload.otpHash))) {
    return recordOtpFailure(payload.jti, 5) ? "Too many wrong codes. Ask for a new one." : "That code isn't right. Check your email and try again.";
  }
  consumeOtpChallenge(payload.jti);
  return null;
}
