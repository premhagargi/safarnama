/**
 * Turn off two-step sign-in for one CRM login, for someone who lost their phone.
 * They sign in with their password alone and can turn it on again in Settings.
 *
 *   DATABASE_URL="postgres://…" ADMIN_EMAIL="them@example.com" node scripts/turn-off-two-step.mjs
 */
import { PrismaClient } from "@prisma/client";

const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
if (!process.env.DATABASE_URL) fail("Set DATABASE_URL to the database you want to change.");
if (!email) fail("Set ADMIN_EMAIL to the login to change.");

const prisma = new PrismaClient();
try {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) fail(`No login for ${email}.`);
  const { count } = await prisma.staffTotp.deleteMany({ where: { userId: user.id } });
  console.log(count ? `Done: ${email} signs in with the password alone now.` : `${email} didn't have two-step sign-in on.`);
} finally {
  await prisma.$disconnect();
}

function fail(msg) {
  console.error(msg);
  process.exit(1);
}
