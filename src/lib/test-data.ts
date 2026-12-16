/**
 * Test data clean-up: removes bookings, tickets and customer accounts that
 * automated test runs left on made-up addresses (…@test.com, …@example.com and
 * the reserved .test / .invalid / .example / .localhost / .local domains).
 *
 * Anything on a real address stays, so bookings and tickets that a person made
 * through the site keep working from both the guest side and the CRM.
 * Sample bookings (OXD-BK-DEMO-) have their own card and are left alone here.
 */
import type { Prisma, PrismaClient } from "@prisma/client";
import { SAMPLE_PREFIX } from "./sample-bookings";
import { fixSeatDrift } from "./seat-recount";

const TEST_DOMAINS = ["@test.com", "@example.com", "@example.org", "@example.net"];
const TEST_TLDS = [".test", ".invalid", ".example", ".localhost", ".local"];

/** True for an address that only a test run would use. */
export function isTestEmail(email: string | null | undefined): boolean {
  const e = (email ?? "").trim().toLowerCase();
  if (!e.includes("@")) return false;
  return TEST_DOMAINS.some((d) => e.endsWith(d)) || TEST_TLDS.some((t) => e.endsWith(t));
}

function emailMatches(field: string): Prisma.BookingWhereInput[] {
  return [...TEST_DOMAINS, ...TEST_TLDS].map((suffix) => ({ [field]: { endsWith: suffix, mode: "insensitive" } }));
}

const testBookingWhere: Prisma.BookingWhereInput = {
  bookingNumber: { not: { startsWith: SAMPLE_PREFIX } },
  OR: [...emailMatches("leadEmail"), { user: { OR: emailMatches("email") as Prisma.UserWhereInput[] } }],
};

function testTicketWhere(bookingIds: string[]): Prisma.TicketWhereInput {
  return {
    OR: [...(emailMatches("customerEmail") as Prisma.TicketWhereInput[]), { bookingId: { in: bookingIds } }],
  };
}

/** Customer accounts on test addresses with nothing real attached. Team and scout accounts never go. */
function testUserWhere(): Prisma.UserWhereInput {
  return {
    role: "MEMBER",
    scout: null,
    OR: emailMatches("email") as Prisma.UserWhereInput[],
  };
}

export type KeptBooking = { bookingNumber: string; name: string; email: string; status: string; trip: string };
export type KeptTicket = { ticketNumber: string; name: string; email: string; status: string; subject: string };

export type TestDataPreview = {
  remove: { bookings: number; payments: number; refunds: number; tickets: number; accounts: number };
  keep: { bookings: number; tickets: number; bookingList: KeptBooking[]; ticketList: KeptTicket[] };
};

const LIST = 12;

export async function previewTestData(prisma: PrismaClient): Promise<TestDataPreview> {
  const bookings = await prisma.booking.findMany({ where: testBookingWhere, select: { id: true } });
  const ids = bookings.map((b) => b.id);
  const ticketWhere = testTicketWhere(ids);
  const keepBookingWhere: Prisma.BookingWhereInput = { id: { notIn: ids }, bookingNumber: { not: { startsWith: SAMPLE_PREFIX } } };
  const keepTicketWhere: Prisma.TicketWhereInput = { NOT: ticketWhere };

  const [payments, refunds, tickets, accounts, keepBookings, keepTickets, bookingList, ticketList] = await Promise.all([
    prisma.payment.count({ where: { bookingId: { in: ids } } }),
    prisma.refund.count({ where: { bookingId: { in: ids } } }),
    prisma.ticket.count({ where: ticketWhere }),
    prisma.user.count({ where: testUserWhere() }),
    prisma.booking.count({ where: keepBookingWhere }),
    prisma.ticket.count({ where: keepTicketWhere }),
    prisma.booking.findMany({
      where: keepBookingWhere,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: LIST,
      select: { bookingNumber: true, leadName: true, leadEmail: true, status: true, package: { select: { name: true } } },
    }),
    prisma.ticket.findMany({
      where: keepTicketWhere,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: LIST,
      select: { ticketNumber: true, customerName: true, customerEmail: true, status: true, subject: true },
    }),
  ]);

  return {
    remove: { bookings: ids.length, payments, refunds, tickets, accounts },
    keep: {
      bookings: keepBookings,
      tickets: keepTickets,
      bookingList: bookingList.map((b) => ({
        bookingNumber: b.bookingNumber,
        name: b.leadName,
        email: b.leadEmail,
        status: b.status,
        trip: b.package.name,
      })),
      ticketList: ticketList.map((t) => ({
        ticketNumber: t.ticketNumber,
        name: t.customerName,
        email: t.customerEmail,
        status: t.status,
        subject: t.subject,
      })),
    },
  };
}

/**
 * Deletes the test bookings with their payments, refunds, invoices and tickets,
 * then the test customer accounts, then puts the seat counters back in line.
 */
export async function removeTestData(prisma: PrismaClient) {
  const bookings = await prisma.booking.findMany({ where: testBookingWhere, select: { id: true } });
  const ids = bookings.map((b) => b.id);
  const tickets = await prisma.ticket.findMany({ where: testTicketWhere(ids), select: { id: true } });
  const ticketIds = tickets.map((t) => t.id);

  // These tables may not exist yet before the database update.
  await prisma.whatsAppMessage
    .deleteMany({ where: { OR: [{ bookingId: { in: ids } }, { ticketId: { in: ticketIds } }] } })
    .catch(() => undefined);
  await prisma.invoice.deleteMany({ where: { bookingId: { in: ids } } }).catch(() => undefined);

  const removedTickets = await prisma.ticket.deleteMany({ where: { id: { in: ticketIds } } });
  const refunds = await prisma.refund.deleteMany({ where: { bookingId: { in: ids } } });
  const payments = await prisma.payment.deleteMany({ where: { bookingId: { in: ids } } });
  const removedBookings = await prisma.booking.deleteMany({ where: { id: { in: ids } } });
  // Only accounts left with no bookings; a test address with a real booking on it would have gone above.
  const accounts = await prisma.user.deleteMany({ where: { ...testUserWhere(), bookings: { none: {} } } });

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
