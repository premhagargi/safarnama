/**
 * Prisma seed script — ONE-X-DESTINY
 *
 * Seed:
 *  1. SUPER_ADMIN users (from env or defaults for local dev)
 *  2. Packages from static trip data
 *
 * Run: npx prisma db seed
 * Or:  npx ts-node --compiler-options '{"module":"CommonJS"}' prisma/seed.ts
 */

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// ── Packages: generated from src/data/trips.ts ───────────────────────────────
// One bookable Package per trip × departure × origin city. The booking API
// takes a single package slug, so encoding the date and city into the slug
// lets a customer's choice travel through the existing API unchanged, with
// its own price and its own seat count.
//
//   slug = "<trip-slug>--<departure-id>--<origin>"
//
// Edit trips in src/data/trips.ts, then re-run `npm run db:seed`.
import { TRIPS } from "../src/data/trips";

const ORIGIN_NAMES: Record<string, string> = {
  delhi: "Delhi",
  mumbai: "Mumbai",
  bengaluru: "Bengaluru",
  hyderabad: "Hyderabad",
  kolkata: "Kolkata",
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmt = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

export const packageSlug = (trip: string, dep: string, origin: string) => `${trip}--${dep}--${origin}`;

const PACKAGES = TRIPS.flatMap((trip) =>
  trip.departures.flatMap((dep) =>
    dep.origins.map((o) => ({
      slug: packageSlug(trip.slug, dep.id, o.city),
      name: `${trip.name} · ${fmt(dep.start)}${trip.transit === null ? "" : ` · from ${ORIGIN_NAMES[o.city] ?? o.city}`}`,
      type: (trip.type === "tour" ? "TOUR" : "VACATION") as "TOUR" | "VACATION",
      destination: trip.destination,
      durationDays: trip.days,
      durationNights: trip.nights,
      priceFrom: o.pricePerPerson,
      seatsTotal: o.seatsTotal,
      seatsAvailable: o.seatsAvailable,
      shortDesc: trip.subline,
      provisional: trip.provisional,
    }))
  )
);

// ── Super Admin users ─────────────────────────────────────────────────────────
const SUPER_ADMINS = [
  {
    email: process.env.SEED_SUPERADMIN_EMAIL ?? "admin@onexdestiny.com",
    name: "ONE-X-DESTINY Admin",
    password: process.env.SEED_SUPERADMIN_PASSWORD ?? "changeme-in-production",
  },
];

// ── Test Member users ─────────────────────────────────────────────────────────
const TEST_MEMBERS = [
  {
    email: "vikram@onexdestiny.com",
    name: "Vikramaditya Sharma",
    phone: "+919876543210",
    role: "MEMBER" as const,
    password: "password123",
  },
];

/** True for a database on this computer. The seed makes test logins, so it never runs anywhere else by accident. */
function isLocalDatabase(url: string | undefined): boolean {
  try {
    const host = new URL(url ?? "").hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "db" || host === "postgres";
  } catch {
    return false;
  }
}

async function main() {
  if (!isLocalDatabase(process.env.DATABASE_URL) && process.env.SEED_ALLOW_REMOTE !== "yes-i-mean-it") {
    throw new Error("Refusing to seed: DATABASE_URL isn't a local database. The seed adds test logins with known passwords. Set SEED_ALLOW_REMOTE=yes-i-mean-it only if you truly want that.");
  }
  if (!process.env.SEED_SUPERADMIN_PASSWORD && process.env.SEED_ALLOW_REMOTE === "yes-i-mean-it") {
    throw new Error("Refusing to seed a remote database with the built-in default password. Set SEED_SUPERADMIN_PASSWORD.");
  }
  if (process.env.NODE_ENV === "production" && !process.env.SEED_SUPERADMIN_PASSWORD) {
    throw new Error("Refusing to seed a SUPER_ADMIN with the built-in default password in production. Set SEED_SUPERADMIN_PASSWORD.");
  }

  console.log("🌱  Seeding ONE-X-DESTINY database...\n");

  // ── 1. Packages ────────────────────────────────────────────────────────────
  console.log("📦  Upserting packages...");
  for (const pkg of PACKAGES) {
    await prisma.package.upsert({
      where: { slug: pkg.slug },
      update: {
        name: pkg.name,
        type: pkg.type,
        destination: pkg.destination,
        durationDays: pkg.durationDays,
        durationNights: pkg.durationNights,
        priceFrom: pkg.priceFrom,
        shortDesc: pkg.shortDesc,
        provisional: pkg.provisional,
        isActive: true,
        // NOTE: do NOT reset seatsAvailable on re-seed — would override real bookings
        // Only set seatsTotal for reference; seatsAvailable managed by booking logic
      },
      create: {
        ...pkg,
        isActive: true,
      },
    });
    console.log(`   ✓ ${pkg.slug}`);
  }

  // Retire packages that are no longer in the catalogue. Never deleted:
  // existing bookings reference them.
  const live = PACKAGES.map((p) => p.slug);
  const retired = await prisma.package.updateMany({
    where: { slug: { notIn: live }, isActive: true },
    data: { isActive: false },
  });
  if (retired.count) console.log(`   ↳ retired ${retired.count} package(s) no longer in the catalogue`);

  // ── 2. Super Admins ────────────────────────────────────────────────────────
  console.log("\n👑  Upserting super admins...");
  for (const sa of SUPER_ADMINS) {
    const hash = await bcrypt.hash(sa.password, 12);
    await prisma.user.upsert({
      where: { email: sa.email },
      update: { role: "SUPER_ADMIN", name: sa.name, passwordHash: hash },
      create: {
        email: sa.email,
        name: sa.name,
        role: "SUPER_ADMIN",
        passwordHash: hash,
      },
    });
    console.log(`   ✓ ${sa.email} (SUPER_ADMIN)`);
  }

  // ── 3. Test Members ─────────────────────────────────────────────────────────
  console.log("\n👤  Upserting test members...");
  for (const tm of TEST_MEMBERS) {
    const hash = await bcrypt.hash(tm.password, 12);
    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: tm.email }, { phone: tm.phone }] },
    });
    if (existing) {
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          email: tm.email,
          name: tm.name,
          phone: tm.phone,
          role: tm.role,
          passwordHash: hash,
        },
      });
    } else {
      await prisma.user.create({
        data: {
          email: tm.email,
          name: tm.name,
          phone: tm.phone,
          role: tm.role,
          passwordHash: hash,
        },
      });
    }
    console.log(`   ✓ ${tm.email} (${tm.role}) [password: ${tm.password}]`);
  }

  console.log("\n✅  Seed complete.");
}

main()
  .catch((e) => {
    console.error("❌  Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
