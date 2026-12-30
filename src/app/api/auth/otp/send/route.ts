/**
 * POST /api/auth/otp/send
 *
 * Generates and dispatches a 6-digit verification code to the customer's email.
 * Body: { email: string, name?: string, phone?: string, whatsappConsent?: boolean }
 */
import { sharedOver } from "@/lib/shared-limit";
import { NextRequest } from "next/server";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { otpFingerprint, signOtpChallenge } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";
import { normalizePhoneNumber } from "@/lib/phone";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { renderOtpEmail } from "@/lib/email";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const SMTP_USER = process.env.SMTP_USER || "";
const SMTP_PASS = process.env.SMTP_PASS || "";
const SMTP_HOST = process.env.SMTP_HOST || "smtp.gmail.com";
const SMTP_PORT = Number(process.env.SMTP_PORT || 465);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body?.email || typeof body.email !== "string") {
      return err("A valid email address is required", 400);
    }

    const email = body.email.trim().toLowerCase();
    const name = typeof body.name === "string" ? body.name.trim() : undefined;
    const rawPhone = typeof body.phone === "string" ? body.phone.trim() : undefined;
    const whatsappConsent = Boolean(body.whatsappConsent);

    let phone: string | undefined = undefined;
    if (rawPhone) {
      const p = normalizePhoneNumber(rawPhone);
      if (p.isValid) phone = p.normalized;
    }

    // Email format validation
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return err("Please enter a valid email address", 400);
    }

    const ip = getClientIp(req);
    const rl = checkRateLimit(`otp-send:${ip}:${email}`, 5, 10 * 60 * 1000);
    const shared = await sharedOver(`otp-send:${email}`, 8, 10 * 60 * 1000);
    if (!rl.allowed || shared.over) {
      return err(
        `Too many code requests. Please wait ${rl.allowed ? shared.retryAfterSeconds : rl.retryAfterSeconds}s before requesting another code.`,
        429,
        "RATE_LIMITED"
      );
    }

    // Generate cryptographically random 6-digit OTP
    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = otpFingerprint(email, otp);

    // Sign stateless challenge token (valid for 10 minutes)
    const challengeToken = signOtpChallenge({
      email,
      otpHash,
      name,
      phone,
      whatsappConsent,
    }, 600);

    // Record lead inquiry for CRM tracking
    const prisma = getPrisma();
    // One lead per email a day, so asking for codes again (or a script) doesn't fill the CRM.
    const recentLead =
      prisma && body.purpose !== "account"
        ? await prisma.inquiry
            .findFirst({ where: { kind: "LEAD", email, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }, select: { id: true } })
            .catch(() => null)
        : null;
    if (prisma && body.purpose !== "account" && !recentLead) {
      await prisma.inquiry.create({
        data: {
          kind: "LEAD",
          status: "NEW",
          email,
          name: name || email.split("@")[0],
          phone: phone || null,
          subject: "Email OTP Reservation Verification",
          payload: {
            source: "email_otp",
            whatsappConsent,
            requestedAt: new Date().toISOString(),
          },
        },
      }).catch((e) => console.warn("[otp/send] lead logging warning:", e));
    }

    if (process.env.NODE_ENV !== "production") {
      console.log(`[OTP] Generated verification code for ${email}: ${otp}`);
    }

    // Dispatch email if SMTP is configured
    if (SMTP_USER && SMTP_PASS) {
      try {
        const transporter = nodemailer.createTransport({
          host: SMTP_HOST,
          port: SMTP_PORT,
          secure: SMTP_PORT === 465,
          auth: { user: SMTP_USER, pass: SMTP_PASS },
          connectionTimeout: 4000,
          socketTimeout: 5000,
        });

        const { html, text } = renderOtpEmail(otp);

        await transporter.sendMail({
          from: `"One X Destiny" <${SMTP_USER}>`,
          to: email,
          subject: `${otp} is your verification code`,
          text,
          html,
        });
      } catch (mailErr) {
        console.warn("[otp/send] SMTP warning:", mailErr);
      }
    }

    const isDev = process.env.NODE_ENV !== "production";

    return ok({
      success: true,
      message: `Verification code sent to ${email}`,
      challengeToken,
      ...(isDev ? { debugOtp: otp } : {}),
    });
  } catch (e) {
    console.error("[otp/send]", e);
    return serverError();
  }
}
