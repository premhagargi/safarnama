/**
 * POST /api/auth/register
 *
 * Traveller self-service registration.
 * Body: { name, email, phone, password, code, challengeToken }
 *
 * The emailed code is required: without it anyone could claim the account that
 * a guest booking made for someone else's email, and read their bookings.
 *
 * Creates or activates a MEMBER user account and sets the oxd_token cookie.
 */
import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { getPrisma } from "@/lib/prisma";
import { signToken, buildAuthCookie } from "@/lib/auth";
import { ok, err, serverError } from "@/lib/api";
import { checkEmailCode } from "@/lib/email-code";
import { normalizePhoneNumber } from "@/lib/phone";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body?.email || !body?.password || !body?.name) {
      return err("Name, email, and password are required", 400);
    }

    const ip = getClientIp(req);
    const rl = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return err(`Too many registration attempts. Please try again in ${rl.retryAfterSeconds}s.`, 429, "RATE_LIMITED");
    }

    const email = String(body.email).trim().toLowerCase();
    const name = body.name.trim();
    const rawPhone = body.phone ? String(body.phone).trim() : "";

    let normalizedPhone: string | null = null;
    if (rawPhone) {
      const p = normalizePhoneNumber(rawPhone);
      if (p.isValid) {
        normalizedPhone = p.normalized;
      }
    }

    if (body.password.length < 6) {
      return err("Password must be at least 6 characters", 400);
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const codeProblem = checkEmailCode(email, body.code, body.challengeToken);
    if (codeProblem) return err(codeProblem, 401, "CODE_REQUIRED");

    // Match strictly by email to prevent phone-collision account takeover
    const existingByEmail = await prisma.user.findUnique({
      where: { email },
    });

    if (normalizedPhone) {
      const phoneOwner = await prisma.user.findFirst({
        where: { phone: normalizedPhone },
        select: { id: true },
      });
      if (phoneOwner && phoneOwner.id !== existingByEmail?.id) {
        return err("An account with this phone number already exists. Please sign in.", 409);
      }
    }

    const passwordHash = await bcrypt.hash(body.password, 10);

    let user;
    if (existingByEmail) {
      // Team accounts are only ever set up from inside the CRM.
      if (existingByEmail.passwordHash || existingByEmail.role === "ADMIN" || existingByEmail.role === "SUPER_ADMIN") {
        return err("An account with this email already exists. Please sign in.", 409);
      }
      // Upgrade existing guest user (from previous guest booking with same email) to registered member
      user = await prisma.user.update({
        where: { id: existingByEmail.id },
        data: {
          name: name || existingByEmail.name,
          phone: normalizedPhone || existingByEmail.phone,
          passwordHash,
        },
      });
    } else {
      user = await prisma.user.create({
        data: {
          email,
          name,
          phone: normalizedPhone,
          passwordHash,
          role: "MEMBER",
        },
      });
    }

    const token = signToken({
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

    response.headers.set("Set-Cookie", buildAuthCookie(token));
    return response;
  } catch (e) {
    console.error("[auth/register]", e);
    return serverError();
  }
}
