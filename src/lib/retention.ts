/**
 * The privacy policy's retention, carried out:
 * - enquiries and support messages: 3 years after our last contact;
 * - a booking's own record (the TRIP enquiry with its traveller list, GSTIN and company,
 *   which stands behind each invoice): 8 years, as tax and company law require.
 */
import type { PrismaClient } from "@prisma/client";

const yearsBefore = (now: Date, years: number) => {
  const d = new Date(now);
  d.setFullYear(d.getFullYear() - years);
  return d;
};

export async function purgeOldContacts(prisma: PrismaClient, now = new Date()) {
  const contactCutoff = yearsBefore(now, 3);
  const bookingCutoff = yearsBefore(now, 8);
  const [enquiries, bookingRecords, tickets] = await Promise.all([
    prisma.inquiry.deleteMany({ where: { kind: { not: "TRIP" }, updatedAt: { lt: contactCutoff } } }),
    prisma.inquiry.deleteMany({ where: { kind: "TRIP", updatedAt: { lt: bookingCutoff } } }),
    prisma.ticket.deleteMany({ where: { updatedAt: { lt: contactCutoff }, messages: { none: { createdAt: { gte: contactCutoff } } } } }),
  ]);
  // Spent sign-in codes and old limit counters (lib/shared-limit.ts). No table yet: nothing to do.
  await prisma.$executeRaw`DELETE FROM "RateCounter" WHERE "resetAt" < ${new Date(now.getTime() - 24 * 60 * 60 * 1000)}`.catch(() => 0);
  return enquiries.count + bookingRecords.count + tickets.count;
}
