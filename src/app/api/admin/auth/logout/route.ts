/**
 * POST /api/admin/auth/logout: clears this device's CRM cookie.
 * Body { everywhere: true } also ends every other CRM session of this staff member, on any
 * device (once docs/db/2026-12-30-add-staff-log.sql has run): for a lost phone or laptop.
 */
import type { NextRequest } from "next/server";
import { buildAdminLogoutCookie, getAdminAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { ok } from "@/lib/api";
import { signOutEverywhere } from "@/lib/admin/staff-log";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = getAdminAuthFromRequest(req);
  const prisma = getPrisma();
  const body = (await req.json().catch(() => null)) as { everywhere?: unknown } | null;
  if (auth && prisma && body?.everywhere === true) await signOutEverywhere(prisma, auth.sub);
  const res = ok({ loggedOut: true });
  res.headers.set("Set-Cookie", buildAdminLogoutCookie());
  return res;
}
