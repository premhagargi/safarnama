/**
 * POST /api/auth/login
 *
 * Body: { email: string; password: string }
 * Issues a signed JWT httpOnly cookie (oxd_token) on success.
 * Used by members and scouts. Team accounts use /api/admin/auth/login.
 */
import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { getPrisma } from "@/lib/prisma";
import { signToken, buildAuthCookie, isTeamRole } from "@/lib/auth";
import { ok, err, serverError } from "@/lib/api";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sharedOver } from "@/lib/shared-limit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body?.email || !body?.password) {
      return err("email and password are required", 400);
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const identifier = String(body.email).trim().toLowerCase();
    const ip = getClientIp(req);
    const rl = checkRateLimit(`login:${ip}:${identifier}`, 10, 10 * 60 * 1000);
    const shared = await sharedOver(`login:${identifier}`, 10, 10 * 60 * 1000);
    if (!rl.allowed || shared.over) {
      return err(
        `Too many sign-in attempts. Please try again in ${rl.allowed ? shared.retryAfterSeconds : rl.retryAfterSeconds}s.`,
        429,
        "RATE_LIMITED"
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { phone: identifier },
        ],
      },
      include: { scout: { select: { id: true } } },
    });

    if (!user || !user.passwordHash) {
      return err("Invalid credentials", 401, "INVALID_CREDENTIALS");
    }

    const passwordOk = await bcrypt.compare(body.password, user.passwordHash);
    if (!passwordOk) {
      return err("Invalid credentials", 401, "INVALID_CREDENTIALS");
    }

    // Team accounts sign in to the CRM only. The site's sign-in never hands out a team role.
    if (isTeamRole(user.role)) {
      return err("This is a team account. Sign in to the CRM at /admin instead.", 403, "TEAM_ACCOUNT");
    }

    const token = signToken({
      sub: user.id,
      role: user.role,
      ...(user.scout ? { scoutId: user.scout.id } : {}),
    });

    const response = ok({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      ...(user.scout ? { scoutId: user.scout.id } : {}),
    });

    response.headers.set("Set-Cookie", buildAuthCookie(token));
    return response;
  } catch (e) {
    console.error("[auth/login]", e);
    return serverError();
  }
}
