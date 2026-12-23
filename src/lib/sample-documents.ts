/**
 * Sample passports and visas on one account, for checking the passport and
 * visa screens on the site and in the CRM without real documents.
 *
 * Five bookings, OXD-BK-DEMO-PV1 to PV5, one per trip abroad, covering every
 * state: checked, to check, sent back, missing, a visa to apply for, one
 * approved (that ends before the trip does), and names that don't match the
 * booking. Every scan is a drawing stamped SAMPLE, and every number is fake.
 *
 * They start with the sample prefix, so reminders, before-you-fly emails,
 * seat counts and reports already skip them. Safe to add twice.
 */
import type { PrismaClient } from "@prisma/client";
import { TRIPS } from "@/data/trips";
import { last4, seal, sealText } from "@/lib/pii";
import { addDays } from "@/lib/reviews/eligibility";
import { KEEP_DAYS_AFTER_TRIP, type DocDetails } from "@/lib/documents/rules";
import { SAMPLE_PREFIX } from "@/lib/sample-bookings";
import { SAMPLE_PASSPORT_JPG, SAMPLE_PHOTO_JPG, SAMPLE_VISA_JPG } from "@/lib/sample-documents-art";

export const SAMPLE_DOCS_PREFIX = `${SAMPLE_PREFIX}PV`;

type DocState = "CHECKED" | "SUBMITTED" | "REJECTED";
type VisaState = "SUBMITTED" | "APPLIED" | "APPROVED";
type Traveller = {
  /** Null for the account's own name. */
  booked: string | null;
  /** What the passport says; "lead+" adds a middle name to the account's name. */
  passport?: { name: string; state: DocState; note?: string };
  visa?: { state: VisaState; photo?: boolean; visa?: boolean; endsEarly?: boolean };
};
type Plan = { n: string; trip: string; what: string; emergency: boolean; travellers: Traveller[] };

const PLANS: Plan[] = [
  {
    n: "1",
    trip: "thailand-islands-and-krabi",
    what: "Everything sent; a second name in a different order",
    emergency: true,
    travellers: [
      { booked: null, passport: { name: "lead", state: "CHECKED" } },
      { booked: "Asha Menon", passport: { name: "MENON ASHA", state: "SUBMITTED" } },
    ],
  },
  {
    n: "2",
    trip: "dubai-skylines-and-desert-dunes",
    what: "We apply: one visa approved but ending early, one photo to act on",
    emergency: true,
    travellers: [
      { booked: null, passport: { name: "lead+", state: "CHECKED" }, visa: { state: "APPROVED", photo: true, visa: true, endsEarly: true } },
      { booked: "Rohan Kulkarni", passport: { name: "ROHAN KULKARNI", state: "SUBMITTED" }, visa: { state: "SUBMITTED", photo: true } },
    ],
  },
  {
    n: "3",
    trip: "vietnam-ha-long-bay-and-hanoi",
    what: "Passport sent back; e-visa not sent yet",
    emergency: true,
    travellers: [{ booked: null, passport: { name: "lead", state: "REJECTED", note: "The photo is blurred. Please send a sharper one." } }],
  },
  {
    n: "4",
    trip: "malaysia-towers-and-rainforest",
    what: "Guest's eVISA in, waiting for a check",
    emergency: true,
    travellers: [{ booked: null, passport: { name: "lead", state: "CHECKED" }, visa: { state: "SUBMITTED", visa: true } }],
  },
  {
    n: "5",
    trip: "singapore-futuristic-garden-city",
    what: "Nothing sent yet; no emergency contact",
    emergency: false,
    travellers: [{ booked: null }],
  },
];

export type SampleDocLine = { bookingNumber: string; trip: string | null; what: string; result: "added" | "already there" | "no departure to use" };

export async function countSampleDocuments(prisma: PrismaClient) {
  const rows = await prisma.booking.findMany({ where: { bookingNumber: { startsWith: SAMPLE_DOCS_PREFIX } }, select: { leadEmail: true } });
  return { count: rows.length, email: rows[0]?.leadEmail ?? null };
}

const jpg = (b64: string) => ({ mime: "image/jpeg", bytes: Buffer.from(b64, "base64") });

export async function addSampleDocuments(prisma: PrismaClient, email: string): Promise<SampleDocLine[]> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw Object.assign(new Error("No account uses that email."), { code: "NO_ACCOUNT" });
  const lead = (user.name || email.split("@")[0]).trim();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const lines: SampleDocLine[] = [];

  for (const plan of PLANS) {
    const bookingNumber = `${SAMPLE_DOCS_PREFIX}${plan.n}`;
    if (await prisma.booking.findUnique({ where: { bookingNumber }, select: { id: true } })) {
      lines.push({ bookingNumber, trip: null, what: plan.what, result: "already there" });
      continue;
    }
    // The first departure still ahead, more than a week out, so the page is open.
    const trip = TRIPS.find((t) => t.slug === plan.trip);
    const dep = trip?.departures.find((d) => d.start > addDays(today, 7) && d.origins[0]);
    const pkg = dep ? await prisma.package.findUnique({ where: { slug: `${trip!.slug}--${dep.id}--${dep.origins[0].city}` } }) : null;
    if (!trip || !dep || !pkg) {
      lines.push({ bookingNumber, trip: trip?.name ?? null, what: plan.what, result: "no departure to use" });
      continue;
    }
    const names = plan.travellers.map((t) => t.booked ?? lead);
    const deleteAfter = new Date(`${addDays(dep.end, KEEP_DAYS_AFTER_TRIP)}T23:59:59+05:30`);
    const total = Number(pkg.priceFrom) * names.length;

    await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.create({
        data: {
          bookingNumber,
          userId: user.id,
          packageId: pkg.id,
          travellers: names.length,
          leadName: lead,
          leadEmail: email,
          leadPhone: user.phone ?? "",
          status: "CONFIRMED",
          totalAmount: total,
          confirmedAt: new Date(),
        },
      });
      await tx.payment.create({
        data: { bookingId: booking.id, amount: total, status: "CAPTURED", paymentMethod: "upi", gatewayPaymentId: `pay_DEMOPV${plan.n}_${booking.id}` },
      });
      await tx.inquiry.create({
        data: {
          kind: "TRIP",
          status: "NEW",
          name: lead,
          email,
          phone: user.phone ?? null,
          subject: bookingNumber,
          payload: {
            packageSlug: pkg.slug,
            packageName: pkg.name,
            travellers: names.length,
            manifest: names.map((fullName, i) => ({ fullName, isLead: i === 0 })),
            emergencyContact: plan.emergency ? { name: "Sample Contact", phone: "+919000000000", relation: "Sample" } : null,
            roomPreference: "twin",
            paymentChoice: "full",
            payableAmount: total,
            sample: true,
          },
        },
      });

      for (const [i, t] of plan.travellers.entries()) {
        if (t.passport) {
          const ctx = `doc:${booking.id}:${i}`;
          const fullName = t.passport.name === "lead" ? lead.toUpperCase() : t.passport.name === "lead+" ? addMiddle(lead) : t.passport.name;
          const number = `S00000${plan.n}${i}`;
          const details: DocDetails = { docType: "PASSPORT", fullName, number, nationality: "Indian", dob: "1990-01-01", expiry: "2032-01-01" };
          const file = jpg(SAMPLE_PASSPORT_JPG);
          const doc = await tx.travellerDocument.create({
            data: {
              bookingId: booking.id,
              travellerIndex: i,
              docType: "PASSPORT",
              secret: sealText(JSON.stringify(details), ctx),
              last4: last4(number),
              expiresOn: details.expiry,
              status: t.passport.state,
              note: t.passport.note ?? null,
              consentAt: new Date(),
              deleteAfter,
            },
          });
          await tx.documentFile.create({ data: { documentId: doc.id, mime: file.mime, size: file.bytes.length, data: seal(file.bytes, ctx) } });
        }
        if (t.visa) {
          const visa = await tx.travellerVisa.create({
            data: {
              bookingId: booking.id,
              travellerIndex: i,
              status: t.visa.state,
              validUntil: t.visa.endsEarly ? addDays(dep.start, 2) : t.visa.state === "APPROVED" ? addDays(dep.end, 30) : null,
              deleteAfter,
            },
          });
          for (const [kind, art] of [
            ["PHOTO", t.visa.photo ? SAMPLE_PHOTO_JPG : null],
            ["VISA", t.visa.visa ? SAMPLE_VISA_JPG : null],
          ] as const) {
            if (!art) continue;
            const f = jpg(art);
            await tx.visaFile.create({ data: { visaId: visa.id, kind, mime: f.mime, size: f.bytes.length, data: seal(f.bytes, `visa:${booking.id}:${i}:${kind}`) } });
          }
        }
      }
    });
    lines.push({ bookingNumber, trip: trip.name, what: plan.what, result: "added" });
  }
  return lines;
}

/** "Prem Hagaragi" → "PREM SAMPLE HAGARAGI": the passport has a middle name the booking doesn't. */
function addMiddle(name: string) {
  const w = name.toUpperCase().split(/\s+/);
  return w.length > 1 ? [w[0], "SAMPLE", ...w.slice(1)].join(" ") : `${w[0]} SAMPLE`;
}

export async function removeSampleDocuments(prisma: PrismaClient) {
  const bookings = await prisma.booking.findMany({ where: { bookingNumber: { startsWith: SAMPLE_DOCS_PREFIX } }, select: { id: true } });
  const ids = bookings.map((b) => b.id);
  const visas = await prisma.travellerVisa.findMany({ where: { bookingId: { in: ids } }, select: { id: true } }).catch(() => []);
  await prisma.visaFile.deleteMany({ where: { visaId: { in: visas.map((v) => v.id) } } }).catch(() => undefined);
  await prisma.travellerVisa.deleteMany({ where: { bookingId: { in: ids } } }).catch(() => undefined);
  const docs = await prisma.travellerDocument.findMany({ where: { bookingId: { in: ids } }, select: { id: true } });
  await prisma.documentFile.deleteMany({ where: { documentId: { in: docs.map((d) => d.id) } } });
  await prisma.travellerDocument.deleteMany({ where: { bookingId: { in: ids } } });
  await prisma.documentRequest.deleteMany({ where: { bookingId: { in: ids } } });
  await prisma.documentAccessLog.deleteMany({ where: { bookingId: { in: ids } } });
  await prisma.emailMessage.deleteMany({ where: { bookingId: { in: ids } } }).catch(() => undefined);
  await prisma.payment.deleteMany({ where: { bookingId: { in: ids } } });
  await prisma.inquiry.deleteMany({ where: { kind: "TRIP", subject: { startsWith: SAMPLE_DOCS_PREFIX } } });
  const done = await prisma.booking.deleteMany({ where: { id: { in: ids } } });
  return { bookings: done.count };
}
