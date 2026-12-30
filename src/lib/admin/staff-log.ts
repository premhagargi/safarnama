/**
 * Who in the team did what, and staff sign-outs that really end a session.
 *
 * Tables "StaffAction" and "StaffSignOut" (docs/db/2026-12-30-add-staff-log.sql). Both are
 * new tables, so until the SQL runs nothing breaks: the log is skipped and sign-out only
 * clears the cookie, as before.
 */
import type { PrismaClient } from "@prisma/client";

/** One line per staff write: who, when and what (method and path, never the request's data). */
export async function logStaffAction(
  prisma: PrismaClient,
  staff: { id: string; email: string },
  action: string,
  target?: string
): Promise<void> {
  await prisma.$executeRaw`
    INSERT INTO "StaffAction" ("id", "at", "staffId", "staffEmail", "action", "target")
    VALUES (gen_random_uuid()::text, now(), ${staff.id}, ${staff.email}, ${action.slice(0, 200)}, ${target ?? null})`.catch(() => undefined);
}

/** True when this staff member signed out after the session (issued at `iat`, in seconds) began. */
export async function signedOutSince(prisma: PrismaClient, userId: string, iat: number | undefined): Promise<boolean> {
  if (!iat) return false;
  const rows = await prisma.$queryRaw<{ at: Date }[]>`SELECT "at" FROM "StaffSignOut" WHERE "userId" = ${userId}`.catch(() => []);
  const at = rows[0]?.at;
  // A second's slack: a token carries whole seconds, so one issued in the same second as the sign-out still counts.
  return !!at && new Date(at).getTime() > (iat + 1) * 1000;
}

/** Ends every CRM session of this staff member started before now. */
export async function signOutEverywhere(prisma: PrismaClient, userId: string): Promise<void> {
  await prisma.$executeRaw`
    INSERT INTO "StaffSignOut" ("userId", "at") VALUES (${userId}, now())
    ON CONFLICT ("userId") DO UPDATE SET "at" = now()`.catch(() => undefined);
}

export type StaffActionRow = { id: string; at: Date; staffEmail: string; action: string; target: string | null };

export async function recentStaffActions(prisma: PrismaClient, limit = 50): Promise<StaffActionRow[] | null> {
  return prisma.$queryRaw<StaffActionRow[]>`
    SELECT "id", "at", "staffEmail", "action", "target" FROM "StaffAction" ORDER BY "at" DESC LIMIT ${limit}`.catch(() => null);
}
