/**
 * Admin routes check the caller's role in the database (src/lib/admin/guard.ts),
 * so the admin ids the tests sign tokens for must exist as real users.
 */
import { beforeAll } from "vitest";
import { getPrisma } from "@/lib/prisma";

const FIXTURE_ADMINS = [
  { id: "admin_1", email: "fixture-admin-1@test.local", role: "SUPER_ADMIN" as const },
  { id: "admin_override", email: "fixture-admin-override@test.local", role: "ADMIN" as const },
  { id: "a", email: "fixture-admin-a@test.local", role: "ADMIN" as const },
];

beforeAll(async () => {
  const prisma = getPrisma();
  if (!prisma) return;
  // Sign-in limits live in the database; start each run with none, so earlier runs don't count.
  await prisma.$executeRaw`DELETE FROM "RateCounter" WHERE "key" NOT LIKE 'test:%'`.catch(() => 0);
  for (const u of FIXTURE_ADMINS) {
    await prisma.user.upsert({
      where: { id: u.id },
      update: { role: u.role },
      create: { id: u.id, email: u.email, name: "Test admin", role: u.role },
    });
  }
});
