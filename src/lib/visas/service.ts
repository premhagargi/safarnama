/**
 * Visas, server side: which rule a booking falls under, each traveller's visa,
 * its files (sealed with PII_KEY like passports) and clean-up with the rest of
 * the booking's documents.
 */
import type { PrismaClient, TravellerVisa } from "@prisma/client";
import { open, seal } from "@/lib/pii";
import { allTrips } from "@/data/queries";
import { addDays, tripSlugOf } from "@/lib/reviews/eligibility";
import { KEEP_DAYS_AFTER_TRIP } from "@/lib/documents/rules";
import { tripOf, type DocBooking } from "@/lib/documents/service";
import { visaRuleFor, type VisaRule } from "./rules";

export type VisaKind = "PHOTO" | "VISA";

export function visaRuleOf(b: DocBooking): VisaRule | null {
  const dates = tripOf(b).dates;
  const destination = allTrips().find((t) => t.slug === tripSlugOf(b.package.slug))?.destination ?? "";
  return dates ? visaRuleFor(destination, dates.start) : null;
}

const context = (bookingId: string, index: number, kind: VisaKind) => `visa:${bookingId}:${index}:${kind}`;

/** The traveller's visa row, made on first use. */
export async function visaFor(prisma: PrismaClient, b: DocBooking, index: number): Promise<TravellerVisa> {
  const end = tripOf(b).dates!.end;
  return prisma.travellerVisa.upsert({
    where: { bookingId_travellerIndex: { bookingId: b.id, travellerIndex: index } },
    create: { bookingId: b.id, travellerIndex: index, deleteAfter: new Date(`${addDays(end, KEEP_DAYS_AFTER_TRIP)}T23:59:59+05:30`) },
    update: {},
  });
}

export async function saveVisaFile(prisma: PrismaClient, visa: TravellerVisa, kind: VisaKind, file: { bytes: Buffer; mime: string }) {
  const data = { mime: file.mime, size: file.bytes.length, data: seal(file.bytes, context(visa.bookingId, visa.travellerIndex, kind)) };
  await prisma.visaFile.upsert({ where: { visaId_kind: { visaId: visa.id, kind } }, create: { visaId: visa.id, kind, ...data }, update: data });
}

export async function readVisaFile(prisma: PrismaClient, visa: TravellerVisa, kind: VisaKind) {
  const f = await prisma.visaFile.findUnique({ where: { visaId_kind: { visaId: visa.id, kind } } });
  return f && { mime: f.mime, bytes: open(f.data, context(visa.bookingId, visa.travellerIndex, kind)) };
}

export const hasVisaFile = async (prisma: PrismaClient, visaId: string, kind: VisaKind) =>
  (await prisma.visaFile.count({ where: { visaId, kind } })) > 0;

/** Same timing as passports: 30 days after the trip, or as soon as the booking is cancelled. */
export async function purgeVisas(prisma: PrismaClient, now = new Date()): Promise<number> {
  const held = await prisma.travellerVisa.findMany({ where: { purgedAt: null }, select: { id: true, bookingId: true, deleteAfter: true } });
  if (!held.length) return 0;
  const live = new Set(
    (
      await prisma.booking.findMany({
        where: { id: { in: held.map((v) => v.bookingId) }, status: { notIn: ["CANCELLED", "REFUNDED", "EXPIRED", "REFUND_PENDING"] } },
        select: { id: true },
      })
    ).map((b) => b.id)
  );
  const due = held.filter((v) => v.deleteAfter < now || !live.has(v.bookingId));
  for (const v of due) {
    await prisma.$transaction([
      prisma.visaFile.deleteMany({ where: { visaId: v.id } }),
      prisma.travellerVisa.update({ where: { id: v.id }, data: { note: null, validUntil: null, purgedAt: now } }),
      prisma.documentAccessLog.create({ data: { action: "VISA_PURGE", bookingId: v.bookingId, documentId: v.id } }),
    ]);
  }
  return due.length;
}

/** Ready means nothing more is needed from the guest or the team for this traveller. */
export const visaReady = (rule: VisaRule | null, v: Pick<TravellerVisa, "status"> | undefined) =>
  !rule || rule.route === "NONE" || v?.status === "APPROVED";
