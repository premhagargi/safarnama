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

// ── Static package data mirrored from src/data/trips.ts ──────────────────────
// Update this list whenever trips change. No CRUD needed at runtime.
const PACKAGES = [
  // TOURS
  {
    slug: "hyderabad-old-city",
    name: "Hyderabad: The Old City",
    type: "TOUR" as const,
    destination: "hyderabad",
    durationDays: 3,
    durationNights: 2,
    priceFrom: 12500,
    seatsTotal: 30,
    seatsAvailable: 30,
    shortDesc: "Four centuries of the Old City, in two nights.",
    provisional: true,
  },
  {
    slug: "hampi-boulder-kingdom",
    name: "Hampi: The Boulder Kingdom",
    type: "TOUR" as const,
    destination: "hampi",
    durationDays: 3,
    durationNights: 2,
    priceFrom: 11000,
    seatsTotal: 24,
    seatsAvailable: 24,
    shortDesc: "Ruins, boulders and the Tungabhadra at golden hour.",
    provisional: true,
  },
  {
    slug: "gokarna-coast-and-karst",
    name: "Gokarna: Coast & Karst",
    type: "TOUR" as const,
    destination: "gokarna",
    durationDays: 3,
    durationNights: 2,
    priceFrom: 10500,
    seatsTotal: 20,
    seatsAvailable: 20,
    shortDesc: "Three beaches, one temple town, zero crowds.",
    provisional: true,
  },
  {
    slug: "pondicherry-french-quarter",
    name: "Pondicherry: The French Quarter",
    type: "TOUR" as const,
    destination: "pondicherry",
    durationDays: 3,
    durationNights: 2,
    priceFrom: 13500,
    seatsTotal: 20,
    seatsAvailable: 20,
    shortDesc: "Cafés, canals and colonial streets by the Bay of Bengal.",
    provisional: true,
  },
  // VACATIONS
  {
    slug: "coorg-estate-week",
    name: "Coorg: Estate Week",
    type: "VACATION" as const,
    destination: "coorg",
    durationDays: 4,
    durationNights: 3,
    priceFrom: 18000,
    seatsTotal: 12,
    seatsAvailable: 12,
    shortDesc: "A coffee estate, mist and complete stillness.",
    provisional: true,
  },
  {
    slug: "kabini-river-and-forest",
    name: "Kabini: River & Forest",
    type: "VACATION" as const,
    destination: "kabini",
    durationDays: 3,
    durationNights: 2,
    priceFrom: 22000,
    seatsTotal: 10,
    seatsAvailable: 10,
    shortDesc: "Backwater stay, jeep safaris and the leopard belt.",
    provisional: true,
  },
  {
    slug: "alleppey-backwater-stay",
    name: "Alleppey: Backwater Stay",
    type: "VACATION" as const,
    destination: "alleppey",
    durationDays: 3,
    durationNights: 2,
    priceFrom: 19500,
    seatsTotal: 14,
    seatsAvailable: 14,
    shortDesc: "Houseboat nights on Kerala's famous backwaters.",
    provisional: true,
  },
];

// ── Super Admin users ─────────────────────────────────────────────────────────
const SUPER_ADMINS = [
  {
    email: process.env.SEED_SUPERADMIN_EMAIL ?? "admin@onexdestiny.com",
    name: "ONE-X-DESTINY Admin",
    password: process.env.SEED_SUPERADMIN_PASSWORD ?? "changeme-in-production",
  },
];

async function main() {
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

  // ── 2. Super Admins ────────────────────────────────────────────────────────
  console.log("\n👑  Upserting super admins...");
  for (const sa of SUPER_ADMINS) {
    const hash = await bcrypt.hash(sa.password, 12);
    await prisma.user.upsert({
      where: { email: sa.email },
      update: { role: "SUPER_ADMIN", name: sa.name },
      create: {
        email: sa.email,
        name: sa.name,
        role: "SUPER_ADMIN",
        passwordHash: hash,
      },
    });
    console.log(`   ✓ ${sa.email} (SUPER_ADMIN)`);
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
