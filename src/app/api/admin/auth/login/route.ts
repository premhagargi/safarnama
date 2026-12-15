/**
 * POST /api/admin/auth/login
 *
 * Body: { email: string; password: string }
 * CRM sign-in. Succeeds only for ADMIN and SUPER_ADMIN accounts and sets the
 * CRM cookie (oxd_admin) alone. It never touches the customer session.
 */
import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { getPrisma } from "@/lib/prisma";
import { buildAdminCookie, isTeamRole, signAdminToken } from "@/lib/auth";
import { ok, err, serverError } from "@/lib/api";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// Same work for unknown emails as for wrong passwords, so timing doesn't reveal accounts.
const DUMMY_HASH = "$2b$12$3L77oYgunF6oMF5iqNPkueDhoPMULxjqbSuEJcZo6LNU1YZcQrPMi";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    if (!email || !password) return err("Enter your email and password.", 400);

    const rl = checkRateLimit(`admin-login:${getClientIp(req)}:${email}`, 8, 10 * 60 * 1000);
    if (!rl.allowed) {
      return err(`Too many sign-in attempts. Try again in ${rl.retryAfterSeconds}s.`, 429, "RATE_LIMITED");
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true, role: true, passwordHash: true },
    });
    const passwordOk = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    // Customers get the same answer as a wrong password: the CRM doesn't confirm who has an account.
    if (!user || !user.passwordHash || !passwordOk || !isTeamRole(user.role)) {
      return err("Invalid credentials", 401, "INVALID_CREDENTIALS");
    }

    const res = ok({ id: user.id, email: user.email, name: user.name, role: user.role });
    res.headers.set("Set-Cookie", buildAdminCookie(signAdminToken({ sub: user.id, role: user.role })));
    return res;
  } catch (e) {
    console.error("[admin/auth/login]", e);
    return serverError();
  }
}
