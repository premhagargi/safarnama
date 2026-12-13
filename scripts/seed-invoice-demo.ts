/**
 * Sample bookings for one account, to preview invoices and the trips list.
 * The same thing is a button on the CRM's Settings page.
 *
 *   Add:     npx ts-node --compiler-options '{"module":"CommonJS"}' scripts/seed-invoice-demo.ts --email you@example.com --name "Your Name"
 *   Remove:  npx ts-node --compiler-options '{"module":"CommonJS"}' scripts/seed-invoice-demo.ts --remove
 *
 * See src/lib/sample-bookings.ts for what is added.
 */
import { PrismaClient } from "@prisma/client";
import { addSampleBookings, removeSampleBookings } from "../src/lib/sample-bookings";

const prisma = new PrismaClient();

function arg(name: string): string | null {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : null;
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL first.");
  if (process.argv.includes("--remove")) {
    const r = await removeSampleBookings(prisma);
    console.log(`Removed ${r.bookings} sample bookings and ${r.invoices} sample invoices.`);
    return;
  }
  const email = arg("email")?.trim().toLowerCase();
  if (!email || !email.includes("@")) throw new Error("Pass --email you@example.com");
  for (const l of await addSampleBookings(prisma, email, arg("name")?.trim() || null)) {
    console.log(`${l.bookingNumber}: ${l.result}${l.trip ? `, ${l.trip}, ${l.status.toLowerCase()}, paid ${l.paid} of ${l.total}` : ""}`);
  }
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
