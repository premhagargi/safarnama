/**
 * POST /api/auth/otp/send
 *
 * Generates and dispatches a 6-digit verification code to the customer's email.
 * Body: { email: string, name?: string, phone?: string, whatsappConsent?: boolean }
 */
import { NextRequest } from "next/server";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { signOtpChallenge } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";
import { normalizePhoneNumber } from "@/lib/phone";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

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
    if (!rl.allowed) {
      return err(
        `Too many code requests. Please wait ${rl.retryAfterSeconds}s before requesting another code.`,
        429,
        "RATE_LIMITED"
      );
    }

    // Generate cryptographically random 6-digit OTP
    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = crypto.createHash("sha256").update(otp).digest("hex");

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
    if (prisma) {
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

        await transporter.sendMail({
          from: `"ONE-X-DESTINY" <${SMTP_USER}>`,
          to: email,
          subject: `${otp} is your ONEX verification code`,
          text: `Your ONE-X-DESTINY verification code is: ${otp}\n\nThis code will expire in 10 minutes.\n\nIf you did not request this code, you can safely ignore this email.`,
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e0d2c0; background: #fff6ea;">
              <p style="font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #c42746; font-weight: 600; margin: 0 0 12px 0;">ONE-X-DESTINY · Expeditions</p>
              <h1 style="font-size: 22px; color: #27262d; margin: 0 0 16px 0; font-weight: 500;">Your verification code</h1>
              <p style="font-size: 14px; color: #3f3d45; margin: 0 0 20px 0; line-height: 1.5;">Use the single-use verification code below to confirm your email and proceed with your reservation:</p>
              <div style="background: #fffdf9; border: 1px solid #e0d2c0; padding: 16px; text-align: center; font-size: 32px; font-weight: 700; letter-spacing: 0.25em; color: #27262d; font-family: monospace; border-radius: 8px;">
                ${otp}
              </div>
              <p style="font-size: 12px; color: #65626e; margin: 20px 0 0 0;">This code is valid for 10 minutes. If you did not request this reservation code, you can safely ignore this email.</p>
            </div>
          `,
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
