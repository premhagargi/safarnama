/**
 * Admin route guard.
 *
 * The JWT proves who the caller is, but its role claim can be up to 7 days
 * stale. For the CRM (refunds, cancellations, exports) the database is the
 * source of truth: a demoted or deleted admin loses access on their next request.
 */
import type { NextRequest, NextResponse } from "next/server";
import type { PrismaClient, UserRole } from "@prisma/client";
import { getAdminAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { forbidden, serverError, unauthorized, type ApiError } from "@/lib/api";
import { logStaffAction, signedOutSince } from "@/lib/admin/staff-log";

export const ADMIN_ROLES: readonly UserRole[] = ["ADMIN", "SUPER_ADMIN"];

export type AdminContext = {
  prisma: PrismaClient;
  admin: { id: string; role: UserRole; name: string | null; email: string };
};

export type GuardResult =
  | ({ ok: true } & AdminContext)
  | { ok: false; response: NextResponse<ApiError> };

/**
 * - `sensitive`: money out, bulk exports and mail to everyone. Super admins only, once the
 *   CRM has at least one super admin, so an owner who has none is never locked out.
 * - `logAs`: write a staff-log line for a read that matters (an export). Every write
 *   (POST, PATCH, PUT, DELETE) that passes the guard is logged anyway.
 */
export async function requireAdmin(
  req: NextRequest,
  opts: { superAdminOnly?: boolean; sensitive?: boolean; logAs?: string } = {}
): Promise<GuardResult> {
  const auth = getAdminAuthFromRequest(req);
  if (!auth) return { ok: false, response: unauthorized() };
  // Cheap reject before touching the database.
  if (!ADMIN_ROLES.includes(auth.role as UserRole)) return { ok: false, response: forbidden() };

  const prisma = getPrisma();
  if (!prisma) return { ok: false, response: serverError("Database not configured") };

  const user = await prisma.user.findUnique({
    where: { id: auth.sub },
    select: { id: true, role: true, name: true, email: true },
  });
  if (!user) return { ok: false, response: unauthorized("Session is no longer valid") };
  if (!ADMIN_ROLES.includes(user.role)) return { ok: false, response: forbidden() };
  if (opts.superAdminOnly && user.role !== "SUPER_ADMIN") return { ok: false, response: forbidden() };
  if (opts.sensitive && user.role !== "SUPER_ADMIN" && (await prisma.user.count({ where: { role: "SUPER_ADMIN" } })) > 0) {
    return { ok: false, response: forbidden("Only a super admin can do this. Ask the owner.") };
  }
  // A staff member who signed out (or was signed out) loses every session started before it.
  if (await signedOutSince(prisma, user.id, auth.iat)) return { ok: false, response: unauthorized("Session is no longer valid") };

  if (req.method !== "GET" || opts.logAs) {
    await logStaffAction(prisma, user, opts.logAs ?? `${req.method} ${new URL(req.url).pathname}`);
  }
  return { ok: true, prisma, admin: user };
}

/** Whether this staff member may see or handle money (the `sensitive` rule above), without a second log line. */
export async function mayHandleMoney(prisma: PrismaClient, admin: { role: UserRole }): Promise<boolean> {
  return admin.role === "SUPER_ADMIN" || (await prisma.user.count({ where: { role: "SUPER_ADMIN" } })) === 0;
}

/** Parse page/limit query params with sane bounds. */
export function parsePagination(
  sp: URLSearchParams,
  defaults: { limit?: number; maxLimit?: number } = {}
): { page: number; limit: number; skip: number } {
  const maxLimit = defaults.maxLimit ?? 100;
  const rawPage = Number.parseInt(sp.get("page") ?? "1", 10);
  const rawLimit = Number.parseInt(sp.get("limit") ?? String(defaults.limit ?? 25), 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(maxLimit, rawLimit) : defaults.limit ?? 25;
  return { page, limit, skip: (page - 1) * limit };
}

/** Standard pagination envelope fields, identical on every admin list. */
export function pageMeta(total: number, page: number, limit: number) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return { total, page, limit, totalPages, hasNextPage: page < totalPages, hasPrevPage: page > 1 };
}

/** Return `value` if it is one of `allowed`, else undefined (never pass raw enums to Prisma). */
export function pickEnum<T extends string>(value: string | null | undefined, allowed: readonly T[]): T | undefined {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

/** Hide internal error text from clients in production. */
export function publicErrorMessage(e: unknown, fallback: string): string {
  // P2021: a table this screen needs isn't in the database yet.
  if (typeof e === "object" && e !== null && (e as { code?: unknown }).code === "P2021") {
    return "This part of the CRM needs a one-time database update (prisma db push) before it can be used.";
  }
  if (process.env.NODE_ENV !== "production" && e instanceof Error && e.message) return e.message;
  return fallback;
}
