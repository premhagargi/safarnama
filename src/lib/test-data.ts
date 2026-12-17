/**
 * Demo clean-up: removes the bookings and tickets that test runs and seed
 * scripts left behind, keeping everything on the addresses the team picks.
 *
 * Every booking (by lead email) and ticket (by customer email) is grouped by
 * address. The team ticks the addresses to keep; the rest go, with their
 * payments, refunds, invoices, reviews and messages. Addresses only a test run would use
 * (…@test.com, …@example.com, the reserved .test/.invalid/.example/.localhost/.local
 * domains) start unticked; every other address starts ticked.
 *
 * Sample bookings (OXD-BK-DEMO-) have their own card and are left alone here.
 */
import type { PrismaClient } from "@prisma/client";
import { SAMPLE_PREFIX } from "./sample-bookings";
import { fixSeatDrift } from "./seat-recount";

const TEST_DOMAINS = ["@test.com", "@example.com", "@example.org", "@example.net"];
const TEST_TLDS = [".test", ".invalid", ".example", ".localhost", ".local"];

/** True for an address that only a test run would use. */
export function isTestEmail(email: string | null | undefined): boolean {
  const e = norm(email);
  if (!e.includes("@")) return false;
  return TEST_DOMAINS.some((d) => e.endsWith(d)) || TEST_TLDS.some((t) => e.endsWith(t));
}

function norm(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

export type AddressLine = {
  email: string;
  name: string;
  bookings: number;
  tickets: number;
  /** Looks like a made-up test address. */
  test: boolean;
};

export type TestDataPreview = { addresses: AddressLine[]; totals: { bookings: number; tickets: number } };

async function loadRows(prisma: PrismaClient) {
  const [bookings, tickets] = await Promise.all([
    prisma.booking.findMany({
      where: { bookingNumber: { not: { startsWith: SAMPLE_PREFIX } } },
      select: { id: true, userId: true, leadEmail: true, leadName: true },
    }),
    prisma.ticket.findMany({ select: { id: true, bookingId: true, customerEmail: true, customerName: true } }),
  ]);
  return { bookings, tickets };
}

export async function previewTestData(prisma: PrismaClient): Promise<TestDataPreview> {
  const { bookings, tickets } = await loadRows(prisma);
  const map = new Map<string, AddressLine>();
  const line = (email: string, name: string) => {
    const key = norm(email);
    let l = map.get(key);
    if (!l) {
      l = { email: key, name: name.trim(), bookings: 0, tickets: 0, test: isTestEmail(key) };
      map.set(key, l);
    }
    return l;
  };
  for (const b of bookings) line(b.leadEmail, b.leadName).bookings++;
  for (const t of tickets) line(t.customerEmail, t.customerName).tickets++;

  const addresses = [...map.values()].sort(
    (a, b) => Number(a.test) - Number(b.test) || b.bookings + b.tickets - (a.bookings + a.tickets) || a.email.localeCompare(b.email),
  );
  return { addresses, totals: { bookings: bookings.length, tickets: tickets.length } };
}

/**
 * Deletes every booking and ticket not on a kept address, with their payments,
 * refunds, invoices and WhatsApp messages; then the customer accounts those
 * bookings belonged to, when nothing else is left on them; then fixes seat counts.
 */
export async function removeTestData(prisma: PrismaClient, keepEmails: string[]) {
  const keep = new Set(keepEmails.map(norm).filter(Boolean));
  const { bookings, tickets } = await loadRows(prisma);

  const goBookings = bookings.filter((b) => !keep.has(norm(b.leadEmail)));
  const ids = goBookings.map((b) => b.id);
  const idSet = new Set(ids);
  const ticketIds = tickets.filter((t) => !keep.has(norm(t.customerEmail)) || (t.bookingId && idSet.has(t.bookingId))).map((t) => t.id);
  const userIds = [...new Set(goBookings.map((b) => b.userId))];

  // These tables may not exist yet before the database update.
  await prisma.whatsAppMessage
    .deleteMany({ where: { OR: [{ bookingId: { in: ids } }, { ticketId: { in: ticketIds } }] } })
    .catch(() => undefined);
  await prisma.invoice.deleteMany({ where: { bookingId: { in: ids } } }).catch(() => undefined);
  await prisma.review.deleteMany({ where: { bookingId: { in: ids } } }).catch(() => undefined);
  await prisma.reviewRequest.deleteMany({ where: { bookingId: { in: ids } } }).catch(() => undefined);
  const docs = await prisma.travellerDocument.findMany({ where: { bookingId: { in: ids } }, select: { id: true } }).catch(() => []);
  await prisma.documentFile.deleteMany({ where: { documentId: { in: docs.map((d) => d.id) } } }).catch(() => undefined);
  await prisma.travellerDocument.deleteMany({ where: { bookingId: { in: ids } } }).catch(() => undefined);
  await prisma.documentRequest.deleteMany({ where: { bookingId: { in: ids } } }).catch(() => undefined);
  await prisma.attribution.deleteMany({ where: { kind: "BOOKING", refId: { in: ids } } }).catch(() => undefined);

  const removedTickets = await prisma.ticket.deleteMany({ where: { id: { in: ticketIds } } });
  const refunds = await prisma.refund.deleteMany({ where: { bookingId: { in: ids } } });
  const payments = await prisma.payment.deleteMany({ where: { bookingId: { in: ids } } });
  const removedBookings = await prisma.booking.deleteMany({ where: { id: { in: ids } } });

  // Customer accounts only: never a team or scout login, never a kept address, never one with a booking left.
  const candidates = await prisma.user.findMany({
    where: { id: { in: userIds }, role: "MEMBER", scout: null, bookings: { none: {} } },
    select: { id: true, email: true },
  });
  const accountIds = candidates.filter((u) => !keep.has(norm(u.email))).map((u) => u.id);
  const accounts = await prisma.user.deleteMany({ where: { id: { in: accountIds } } });

  const seats = await fixSeatDrift(prisma).catch((e) => {
    console.error("[test-data] seat recount after clean-up failed", e);
    return null;
  });

  return {
    bookings: removedBookings.count,
    payments: payments.count,
    refunds: refunds.count,
    tickets: removedTickets.count,
    accounts: accounts.count,
    seatsFixed: seats ? seats.fixed.length : null,
  };
}
