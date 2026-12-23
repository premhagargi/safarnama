/**
 * Travel documents: who needs to send one, saving it encrypted, and deleting it
 * once the trip is well over. Plain values never reach the database or a log.
 */
import type { PrismaClient, TravellerDocument } from "@prisma/client";
import { allTrips } from "@/data/queries";
import { indiaDay } from "@/lib/attribution";
import { last4, open, seal, sealText, openText } from "@/lib/pii";
import { addDays, tripDates, tripNameOf, tripSlugOf } from "@/lib/reviews/eligibility";
import { KEEP_DAYS_AFTER_TRIP, type DocDetails } from "./rules";

const ABROAD = new Set(["thailand", "dubai", "malaysia", "singapore", "vietnam"]);
export const isAbroad = (packageSlug: string) => ABROAD.has(allTrips().find((t) => t.slug === tripSlugOf(packageSlug))?.destination ?? "");

export const docBookingSelect = {
  id: true,
  bookingNumber: true,
  status: true,
  userId: true,
  travellers: true,
  leadName: true,
  leadEmail: true,
  createdAt: true,
  package: { select: { slug: true, name: true, durationDays: true } },
  payments: { select: { status: true, gatewayOrderId: true } },
} as const;

export type DocBooking = {
  id: string;
  bookingNumber: string;
  status: string;
  userId: string;
  travellers: number;
  leadName: string;
  leadEmail: string;
  createdAt: Date;
  package: { slug: string; name: string; durationDays: number };
  payments: Array<{ status: string; gatewayOrderId: string | null }>;
};

export const findDocBooking = (prisma: PrismaClient, bookingNumber: string): Promise<DocBooking | null> =>
  prisma.booking.findUnique({ where: { bookingNumber }, select: docBookingSelect });

export function tripOf(b: DocBooking) {
  const dates = tripDates(b.package.slug, b.package.durationDays);
  return { name: tripNameOf(b.package.slug, b.package.name), dates, passportOnly: isAbroad(b.package.slug) };
}

/** Uploading is open for a confirmed booking until the day the trip leaves. */
export function canCollect(b: DocBooking, today = indiaDay()): boolean {
  const dates = tripOf(b).dates;
  return b.status === "CONFIRMED" && !!dates && dates.start >= today;
}

const context = (bookingId: string, index: number) => `doc:${bookingId}:${index}`;

export async function saveDocument(
  prisma: PrismaClient,
  booking: DocBooking,
  index: number,
  d: DocDetails,
  file: { bytes: Buffer; mime: string }
): Promise<"saved" | "locked"> {
  const ctx = context(booking.id, index);
  const end = tripOf(booking).dates!.end;
  const data = {
    docType: d.docType,
    secret: sealText(JSON.stringify(d), ctx),
    last4: last4(d.number),
    expiresOn: d.expiry || null,
    status: "SUBMITTED" as const,
    note: null,
    consentAt: new Date(),
    deleteAfter: new Date(`${addDays(end, KEEP_DAYS_AFTER_TRIP)}T23:59:59+05:30`),
    purgedAt: null,
  };
  const scan = { mime: file.mime, size: file.bytes.length, data: seal(file.bytes, ctx) };
  return prisma.$transaction(async (tx) => {
    const where = { bookingId_travellerIndex: { bookingId: booking.id, travellerIndex: index } };
    const existing = await tx.travellerDocument.findUnique({ where, select: { status: true } });
    // Once the team has checked it, it changes only if they ask for it again.
    if (existing?.status === "CHECKED") return "locked" as const;
    const doc = await tx.travellerDocument.upsert({ where, create: { bookingId: booking.id, travellerIndex: index, ...data }, update: data });
    await tx.documentFile.upsert({ where: { documentId: doc.id }, create: { documentId: doc.id, ...scan }, update: scan });
    return "saved" as const;
  });
}

export const readDetails = (doc: TravellerDocument): DocDetails => JSON.parse(openText(doc.secret, context(doc.bookingId, doc.travellerIndex))) as DocDetails;

export async function readFile(prisma: PrismaClient, doc: TravellerDocument) {
  const file = await prisma.documentFile.findUnique({ where: { documentId: doc.id } });
  return file && { mime: file.mime, bytes: open(file.data, context(doc.bookingId, doc.travellerIndex)) };
}

export type LogAction =
  | "REVEAL"
  | "FILE"
  | "CHECK"
  | "REJECT"
  | "REQUEST"
  | "PURGE"
  | "VISA_PHOTO"
  | "VISA_FILE"
  | "VISA_APPLIED"
  | "VISA_APPROVED"
  | "VISA_REJECTED"
  | "VISA_UPLOAD"
  | "VISA_PURGE";

export const logAccess = (
  prisma: PrismaClient,
  entry: { action: LogAction; bookingId: string; documentId?: string; adminId?: string; adminEmail?: string }
) => prisma.documentAccessLog.create({ data: entry });

/**
 * Removes numbers and scans whose time is up: 30 days after the trip, or as soon
 * as the booking is cancelled. A dated stub stays, to show it was deleted.
 */
export async function purgeDocuments(prisma: PrismaClient, now = new Date()): Promise<number> {
  const held = await prisma.travellerDocument.findMany({ where: { purgedAt: null }, select: { id: true, bookingId: true, deleteAfter: true } });
  if (!held.length) return 0;
  const gone = new Set(
    (
      await prisma.booking.findMany({
        where: { id: { in: held.map((d) => d.bookingId) }, status: { notIn: ["CANCELLED", "REFUNDED", "EXPIRED", "REFUND_PENDING"] } },
        select: { id: true },
      })
    ).map((b) => b.id)
  );
  const due = held.filter((d) => d.deleteAfter < now || !gone.has(d.bookingId));
  for (const d of due) {
    await prisma.$transaction([
      prisma.documentFile.deleteMany({ where: { documentId: d.id } }),
      prisma.travellerDocument.update({ where: { id: d.id }, data: { secret: "", last4: "", expiresOn: null, note: null, purgedAt: now } }),
      prisma.documentAccessLog.create({ data: { action: "PURGE", bookingId: d.bookingId, documentId: d.id } }),
    ]);
  }
  return due.length;
}

/**
 * Passports and visas open only for the account that made the booking. The emailed
 * link says which booking; signing in proves who is looking. A forwarded or leaked
 * link on its own shows nothing.
 */
export const isBookingOwner = (b: Pick<DocBooking, "userId">, auth: { sub: string } | null) => !!auth && auth.sub === b.userId;

/** "pr•••@gmail.com", so the right account can be recognised without showing it in full. */
export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!domain) return "your account";
  return `${name.slice(0, Math.min(2, name.length))}${"\u2022".repeat(3)}@${domain}`;
}
