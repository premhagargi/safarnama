/**
 * Create or update one CRM login, without touching any other data.
 *
 *   DATABASE_URL="postgres://…" ADMIN_EMAIL="you@example.com" ADMIN_PASSWORD="…" node scripts/create-admin.mjs
 *
 * ADMIN_ROLE is ADMIN by default (every CRM page except Settings > Sample bookings);
 * set ADMIN_ROLE=SUPER_ADMIN for full access. Running it again for the same email
 * resets that login's password and role.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? "";
const role = process.env.ADMIN_ROLE === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN";
const name = process.env.ADMIN_NAME?.trim() || "Operations";

if (!process.env.DATABASE_URL) fail("Set DATABASE_URL to the database you want to change.");
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("Set ADMIN_EMAIL to a valid email address.");
if (password.length < 8) fail("Set ADMIN_PASSWORD to at least 8 characters.");

const prisma = new PrismaClient();
try {
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.upsert({
    where: { email },
    update: { role, passwordHash },
    create: { email, name, role, passwordHash },
    select: { email: true, role: true },
  });
  console.log(`Done: ${user.email} can sign in to the CRM as ${user.role}.`);
} catch (e) {
  fail(`Couldn't save the login: ${e instanceof Error ? e.message : e}`);
} finally {
  await prisma.$disconnect();
}

function fail(msg) {
  console.error(msg);
  process.exit(1);
}
