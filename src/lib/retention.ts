/** The privacy policy's "3 years after our last contact", carried out. */
import type { PrismaClient } from "@prisma/client";

export async function purgeOldContacts(prisma: PrismaClient, now = new Date()) {
  const cutoff = new Date(now);
  cutoff.setFullYear(cutoff.getFullYear() - 3);
  const [enquiries, tickets] = await Promise.all([
    prisma.inquiry.deleteMany({ where: { updatedAt: { lt: cutoff } } }),
    prisma.ticket.deleteMany({ where: { updatedAt: { lt: cutoff }, messages: { none: { createdAt: { gte: cutoff } } } } }),
  ]);
  return enquiries.count + tickets.count;
}
