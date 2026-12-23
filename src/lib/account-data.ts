/**
 * A person's own data: hand it over, or remove it. Both are called only after
 * an emailed code proves the account's inbox is theirs, so matching enquiries
 * and messages by email is safe.
 */
import type { PrismaClient } from "@prisma/client";
import { tripDates } from "@/lib/reviews/eligibility";

const insensitive = (email: string) => ({ equals: email, mode: "insensitive" as const });

export async function exportAccount(prisma: PrismaClient, userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      email: true, phone: true, name: true, originCity: true, travelStyle: true, companyName: true, gstin: true, createdAt: true,
      savedTravellers: {
        select: { id: true, fullName: true, gender: true, dateOfBirth: true, relationship: true, phone: true, email: true, dietary: true, idType: true, isLead: true, createdAt: true },
      },
      savedTrips: true,
      userCoupons: true,
      bookings: {
        select: {
          id: true, bookingNumber: true, status: true, travellers: true, leadName: true, leadEmail: true, leadPhone: true, totalAmount: true, createdAt: true, confirmedAt: true, cancelledAt: true,
          package: { select: { name: true, slug: true } },
          payments: { select: { amount: true, status: true, createdAt: true } },
          refunds: { select: { amount: true, status: true, createdAt: true } },
        },
      },
    },
  });
  const email = insensitive(user.email);
  const bookingIds = user.bookings.map((b) => b.id);
  const [enquiries, applications, supportTickets, subscription, reviews, documents] = await Promise.all([
    prisma.inquiry.findMany({ where: { email }, select: { kind: true, name: true, email: true, phone: true, subject: true, payload: true, createdAt: true } }),
    prisma.explorerSubmission.findMany({ where: { OR: [{ userId }, { email }] } }),
    prisma.ticket.findMany({
      where: { OR: [{ userId }, { customerEmail: email }] },
      select: { ticketNumber: true, subject: true, status: true, createdAt: true, messages: { where: { isInternalNote: false }, select: { senderRole: true, message: true, createdAt: true } } },
    }),
    prisma.emailSubscriber.findFirst({ where: { OR: [{ userId }, { email }] }, select: { status: true, source: true, consentAt: true, unsubscribedAt: true } }),
    prisma.review.findMany({ where: { bookingId: { in: bookingIds } }, select: { tripSlug: true, rating: true, body: true, displayName: true, status: true, createdAt: true } }),
    prisma.travellerDocument.findMany({ where: { bookingId: { in: bookingIds } }, select: { bookingId: true, travellerIndex: true, docType: true, last4: true, expiresOn: true, status: true, deleteAfter: true } }),
  ]);
  const visas = await prisma.travellerVisa
    .findMany({ where: { bookingId: { in: bookingIds }, purgedAt: null }, select: { bookingId: true, travellerIndex: true, status: true, validUntil: true, deleteAfter: true } })
    .catch(() => []);
  // Its own query, so a database without the saved-passport table still exports the rest.
  const passports = await prisma.savedPassport
    .findMany({ where: { userId }, select: { travellerId: true, last4: true, expiresOn: true, consentAt: true, lastUsedAt: true } })
    .catch(() => []);
  // And the phone app's notification choices, with the trips it remembers for them.
  const notifications = await prisma.pushChoices.findUnique({ where: { userId }, omit: { userId: true } }).catch(() => null);
  const tripsLookedAt = await prisma.lookedTrip.findMany({ where: { userId }, select: { tripSlug: true, city: true, lookedAt: true, leftCheckoutAt: true, muted: true } }).catch(() => []);
  const { bookings, savedTravellers, ...profile } = user;
  return {
    exportedAt: new Date().toISOString(),
    profile: {
      ...profile,
      savedTravellers: savedTravellers.map((t) => {
        const p = passports.find((x) => x.travellerId === t.id);
        return { ...t, passport: p ? { numberEndsWith: p.last4, expiresOn: p.expiresOn, savedWithConsentOn: p.consentAt, lastUsedAt: p.lastUsedAt } : null };
      }),
    },
    bookings: bookings.map(({ id, ...b }) => ({
      ...b,
      documents: documents.filter((d) => d.bookingId === id).map(({ bookingId: _, ...d }) => d),
      visas: visas.filter((v) => v.bookingId === id).map(({ bookingId: _, ...v }) => v),
    })),
    enquiries,
    applications,
    supportTickets,
    emailSubscription: subscription,
    reviews,
    notifications,
    tripsLookedAt,
    note: "Passport and ID numbers are shown by their last four characters. Write to us if you need the full record.",
  };
}

/** Why this account can't be deleted yet, or null. */
export async function deletionBlocker(prisma: PrismaClient, userId: string): Promise<string | null> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      role: true,
      scout: { select: { id: true } },
      bookings: {
        select: { status: true, package: { select: { slug: true, durationDays: true } }, refunds: { where: { status: "PENDING" }, select: { id: true } } },
      },
    },
  });
  if (user.role === "ADMIN" || user.role === "SUPER_ADMIN") return "Team accounts are removed from the CRM.";
  if (user.scout) return "You're a Scout. Send us a message so we can settle your points first.";
  const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
  const open = user.bookings.some((b) => {
    if (!["PENDING", "PAYMENT_INITIATED", "CONFIRMED"].includes(b.status)) return false;
    const end = tripDates(b.package.slug, b.package.durationDays)?.end;
    return !end || end >= today;
  });
  if (open) return "You have a trip coming up. Cancel it, or delete your account after you're back.";
  if (user.bookings.some((b) => b.refunds.length)) return "A refund is still on its way. Delete your account once it arrives.";
  return null;
}

/**
 * Removes everything we aren't required to keep. Bookings, payments and
 * invoices stay for tax law, on an account nobody can sign in to.
 */
export async function deleteAccount(prisma: PrismaClient, userId: string): Promise<{ keptBookings: number }> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, bookings: { select: { id: true } } } });
  const email = insensitive(user.email);
  const bookingIds = user.bookings.map((b) => b.id);

  // Visas first, on their own: a database without the visa tables yet must still delete the rest.
  const visas = await prisma.travellerVisa.findMany({ where: { bookingId: { in: bookingIds } }, select: { id: true } }).catch(() => []);
  if (visas.length) {
    await prisma.$transaction([
      prisma.visaFile.deleteMany({ where: { visaId: { in: visas.map((v) => v.id) } } }),
      prisma.travellerVisa.deleteMany({ where: { id: { in: visas.map((v) => v.id) } } }),
    ]);
  }

  // The same for the phone app's: every phone signed out, and nothing left to notify.
  for (const forget of [
    () => prisma.appSession.deleteMany({ where: { userId } }),
    () => prisma.pushMessage.deleteMany({ where: { userId } }),
    () => prisma.pushChoices.deleteMany({ where: { userId } }),
    () => prisma.lookedTrip.deleteMany({ where: { userId } }),
  ]) {
    await forget().catch((e: { code?: string }) => (e?.code === "P2021" ? null : Promise.reject(e)));
  }

  await prisma.$transaction(
    async (tx) => {
      const docs = await tx.travellerDocument.findMany({ where: { bookingId: { in: bookingIds } }, select: { id: true } });
      await tx.documentFile.deleteMany({ where: { documentId: { in: docs.map((d) => d.id) } } });
      await tx.travellerDocument.deleteMany({ where: { bookingId: { in: bookingIds } } });
      await tx.review.deleteMany({ where: { bookingId: { in: bookingIds } } });
      await tx.inquiry.deleteMany({ where: { email } });
      await tx.explorerSubmission.deleteMany({ where: { OR: [{ userId }, { email }] } });
      await tx.ticket.deleteMany({ where: { OR: [{ userId }, { customerEmail: email }] } });
      await tx.emailSubscriber.deleteMany({ where: { OR: [{ userId }, { email }] } });
      await tx.savedTraveller.deleteMany({ where: { userId } });
      await tx.savedTrip.deleteMany({ where: { userId } });
      await tx.userCoupon.deleteMany({ where: { userId } });
      if (bookingIds.length === 0) {
        await tx.user.delete({ where: { id: userId } });
      } else {
        await tx.user.update({
          where: { id: userId },
          data: { email: `deleted-${userId}@deleted.invalid`, phone: null, name: "Deleted account", passwordHash: null, originCity: null, travelStyle: null, companyName: null, gstin: null },
        });
      }
    },
    { timeout: 20_000 }
  );
  return { keptBookings: bookingIds.length };
}
