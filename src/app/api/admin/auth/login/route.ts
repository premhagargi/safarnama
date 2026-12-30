/**
 * POST /api/admin/auth/login
 *
 * Body: { email: string; password: string; code?: string }
 * code is the six digits from the authenticator app, for staff who turned on
 * two-step sign-in. Without it they get CODE_REQUIRED and the form asks for it.
 * CRM sign-in. Succeeds only for ADMIN and SUPER_ADMIN accounts and sets the
 * CRM cookie (oxd_admin) alone. It never touches the customer session.
 *
 * A plain form post (no JavaScript, some password managers and autofill tools)
 * works too: it gets a redirect back to /admin/, signed in or with ?signin=failed.
 */
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getPrisma } from "@/lib/prisma";
import { buildAdminCookie, isTeamRole, signAdminToken } from "@/lib/auth";
import { ok, err, serverError } from "@/lib/api";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sharedOver } from "@/lib/shared-limit";
import { activeTotp, openSecret, spendCode } from "@/lib/admin/totp";

export const dynamic = "force-dynamic";

// Same work for unknown emails as for wrong passwords, so timing doesn't reveal accounts.
const DUMMY_HASH = "$2b$12$3L77oYgunF6oMF5iqNPkueDhoPMULxjqbSuEJcZo6LNU1YZcQrPMi";

function backToAdmin(req: NextRequest, outcome?: "failed" | "missing" | "busy" | "code" | "badcode") {
  const url = new URL("/admin/", req.url);
  if (outcome) url.searchParams.set("signin", outcome);
  return NextResponse.redirect(url, 303);
}

async function readCredentials(req: NextRequest): Promise<{ email: string; password: string; code: string; isForm: boolean }> {
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    const email = form?.get("email");
    const password = form?.get("password");
    const code = form?.get("code");
    return {
      email: typeof email === "string" ? email.trim().toLowerCase() : "",
      password: typeof password === "string" ? password : "",
      code: typeof code === "string" ? code.trim() : "",
      isForm: true,
    };
  }
  const body = await req.json().catch(() => null);
  return {
    email: typeof body?.email === "string" ? body.email.trim().toLowerCase() : "",
    password: typeof body?.password === "string" ? body.password : "",
    code: typeof body?.code === "string" ? body.code.trim() : "",
    isForm: false,
  };
}

export async function POST(req: NextRequest) {
  try {
    const { email, password, code, isForm } = await readCredentials(req);
    if (!email || !password) return isForm ? backToAdmin(req, "missing") : err("Enter your email and password.", 400);

    const rl = checkRateLimit(`admin-login:${getClientIp(req)}:${email}`, 8, 10 * 60 * 1000);
    if (!rl.allowed) {
      if (isForm) return backToAdmin(req, "busy");
      return err(`Too many sign-in attempts. Try again in ${rl.retryAfterSeconds}s.`, 429, "RATE_LIMITED");
    }

    // Across every server: 10 tries an email and 30 a network in 15 minutes, so one password
    // can't be tried on many staff emails either.
    const window = 15 * 60 * 1000;
    const byEmail = await sharedOver(`admin-login:email:${email}`, 10, window);
    const byNetwork = await sharedOver(`admin-login:ip:${getClientIp(req)}`, 30, window);
    if (byEmail.over || byNetwork.over) {
      if (isForm) return backToAdmin(req, "busy");
      return err(`Too many sign-in attempts. Try again in ${Math.max(byEmail.retryAfterSeconds, byNetwork.retryAfterSeconds)}s.`, 429, "RATE_LIMITED");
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
      return isForm ? backToAdmin(req, "failed") : err("Invalid credentials", 401, "INVALID_CREDENTIALS");
    }

    // Two-step sign-in, for staff who turned it on. Checked after the password, so a code is never
    // a way to learn whether an account exists; each code works once.
    const totp = await activeTotp(prisma, user.id);
    if (totp) {
      if (!code) return isForm ? backToAdmin(req, "code") : err("Enter the 6-digit code from your authenticator app.", 401, "CODE_REQUIRED");
      if (!(await spendCode(prisma, user.id, openSecret(totp.secret), code))) {
        return isForm ? backToAdmin(req, "badcode") : err("That code didn't match. Use the newest code in your app.", 401, "BAD_CODE");
      }
    }

    const res = isForm ? backToAdmin(req) : ok({ id: user.id, email: user.email, name: user.name, role: user.role });
    res.headers.set("Set-Cookie", buildAdminCookie(signAdminToken({ sub: user.id, role: user.role })));
    return res;
  } catch (e) {
    console.error("[admin/auth/login]", e);
    return serverError();
  }
}
