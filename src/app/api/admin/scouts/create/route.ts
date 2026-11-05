/**
 * POST /api/admin/scouts
 *
 * Direct admin creation of a new Scout (college intern).
 * Body: {
 *   name: string;
 *   email: string;
 *   phone?: string;
 *   cohort?: string;      // e.g. "2026-autumn-bangalore"
 *   unlockPayload?: object; // What their link unlocks for travelers
 * }
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, err, unauthorized, forbidden, serverError, generateReferralCode } from "@/lib/api";
import { normalizePhoneNumber } from "@/lib/phone";
import bcrypt from "bcryptjs";
import crypto from "crypto";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const body = await req.json().catch(() => null);
    if (!body?.email || !body?.name) {
      return err("name and email are required");
    }

    const email = body.email.trim().toLowerCase();
    const name = body.name.trim();
    const cohort = body.cohort?.trim() || "2026-cohort-1";
    const unlockPayload = body.unlockPayload || {
      type: "exclusive_perk",
      description: "Priority waitlist spot + Founding badge unlocked by Scout invitation",
    };

    let normalizedPhone: string | null = null;
    if (body.phone) {
      const p = normalizePhoneNumber(body.phone);
      if (p.isValid) normalizedPhone = p.normalized;
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    // Check if user already exists
    const existing = await prisma.user.findUnique({
      where: { email },
      include: { scout: true },
    });

    if (existing?.scout) {
      return err("This email is already registered as a Scout", 409, "SCOUT_EXISTS");
    }
    // This endpoint upserts by email and resets the password. Never let it
    // demote or take over a team account (admin / curator / super admin).
    if (existing && existing.role !== "MEMBER" && existing.role !== "SCOUT") {
      return err("That email belongs to a team account and can't be made a Scout", 409, "TEAM_ACCOUNT");
    }

    // Temporary password (they can log in or change it)
    const tempPassword = crypto.randomBytes(6).toString("base64url");
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    // Generate unique referral code
    let referralCode = generateReferralCode(name);
    // Double check code uniqueness
    const codeCollision = await prisma.referralLink.findUnique({ where: { code: referralCode } });
    if (codeCollision) {
      referralCode = `${referralCode}-${Math.floor(100 + Math.random() * 900)}`;
    }

    const result = await prisma.$transaction(async (tx) => {
      // Upsert user
      const user = await tx.user.upsert({
        where: { email },
        update: {
          name,
          role: "SCOUT",
          phone: normalizedPhone,
          passwordHash,
        },
        create: {
          email,
          name,
          role: "SCOUT",
          phone: normalizedPhone,
          passwordHash,
        },
      });

      // Create scout profile
      const scout = await tx.scout.create({
        data: {
          userId: user.id,
          cohort,
        },
      });

      // Create unique referral link
      const link = await tx.referralLink.create({
        data: {
          scoutId: scout.id,
          code: referralCode,
          unlockPayload,
        },
      });

      return { user, scout, link };
    }, {
      maxWait: 10000,
      timeout: 25000,
    });

    return ok(
      {
        scoutId: result.scout.id,
        name: result.user.name,
        email: result.user.email,
        cohort: result.scout.cohort,
        referralCode: result.link.code,
        referralUrl: `${process.env.NEXT_PUBLIC_SITE_URL || ""}/r/${result.link.code}`,
        temporaryPassword: tempPassword,
        note: "Provide this temporary password to the intern for initial login.",
      },
      201
    );
  } catch (e: any) {
    if (e?.code === "P2002") {
      const target = e.meta?.target;
      const field = Array.isArray(target) ? target.join(", ") : "field";
      return err(`A user with this ${field} already exists`, 409, "DUPLICATE_ENTRY");
    }
    console.error("[admin/scouts POST]", e);
    return serverError();
  }
}
