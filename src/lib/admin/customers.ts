/**
 * Customer views for the CRM: one person across bookings, payments, refunds,
 * tickets and inquiries.
 *
 * A customer is any non-staff account (MEMBER or SCOUT, since scouts travel
 * too). Tickets are matched by account or, for tickets raised before the
 * person signed up, by email. Money is summed in paise to avoid float drift.
 */
import type { Prisma, PrismaClient } from "@prisma/client";
import type {
  CustomerDetailResponse,
  CustomerListItem,
  CustomerTimelineEvent,
} from "./contracts";
import { computeTicketSla } from "./sla";
import { bookingHref, refundHref, ticketHref } from "./ui/record-links";
import { allTrips } from "@/data/queries";
import { packageLabel } from "@/lib/departure-label";

export const CUSTOMER_ROLES = ["MEMBER", "SCOUT"] as const;
export const CUSTOMER_SEGMENTS = ["all", "attention", "upcoming"] as const;
export type CustomerSegment = (typeof CUSTOMER_SEGMENTS)[number];

const OPEN_TICKET = ["OPEN", "IN_PROGRESS", "WAITING_ON_CUSTOMER"] as const;
/** Payment rows whose money was taken at some point; refunds are subtracted separately. */
const CAPTURED = ["CAPTURED", "PARTIAL_REFUND", "REFUNDED", "DISPUTED"] as const;
const SLA_MESSAGE_SELECT = { senderRole: true, isInternalNote: true, createdAt: true } as const;

const paise = (d: Prisma.Decimal | number | string | null | undefined) => Math.round(Number(d ?? 0) * 100);
const rupees = (p: number) => p / 100;

/** Today's date in India as YYYY-MM-DD, the calendar the trips run on. */
export function todayInIndia(now: Date = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

/** Package slugs are "<trip>--<departure>--<origin>". Returns the departure, if the trip still exists. */
export function departureForSlug(slug: string | null | undefined) {
  const [tripSlug, departureId] = (slug ?? "").split("--");
  const trip = allTrips().find((t) => t.slug === tripSlug);
  return trip?.departures.find((d) => d.id === departureId) ?? null;
}

/** A confirmed booking whose trip hasn't ended yet. */
export function isUpcomingTrip(b: { status: string; package: { slug: string } | null }, today: string): boolean {
  if (b.status !== "CONFIRMED") return false;
  const dep = departureForSlug(b.package?.slug);
  return Boolean(dep && dep.end >= today);
}

function searchWhere(q: string | undefined): Prisma.UserWhereInput {
  const base: Prisma.UserWhereInput = { role: { in: [...CUSTOMER_ROLES] } };
  if (!q) return base;
  return {
    ...base,
    OR: [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { phone: { contains: q } },
    ],
  };
}

type OpenTicketRow = {
  userId: string | null;
  customerEmail: string;
  status: string;
  priority: string;
  createdAt: Date;
  messages: { senderRole: string; isInternalNote: boolean; createdAt: Date }[];
};

/** True when the team owes this ticket something: a reply, or the SLA is slipping. */
function ticketNeedsTeam(t: OpenTicketRow, now: Date): boolean {
  const sla = computeTicketSla(t, t.messages, now);
  return Boolean(sla.waitingOnTeamSince) || sla.state === "at_risk" || sla.state === "breached";
}

/** Open tickets that belong to any of these people, by account or by email. */
async function openTicketsFor(
  prisma: PrismaClient,
  people: { id: string; email: string }[]
): Promise<OpenTicketRow[]> {
  if (people.length === 0) return [];
  return prisma.ticket.findMany({
    where: {
      status: { in: [...OPEN_TICKET] },
      OR: [
        { userId: { in: people.map((p) => p.id) } },
        { customerEmail: { in: people.map((p) => p.email), mode: "insensitive" } },
      ],
    },
    select: {
      userId: true,
      customerEmail: true,
      status: true,
      priority: true,
      createdAt: true,
      messages: { select: SLA_MESSAGE_SELECT, orderBy: { createdAt: "asc" } },
    },
  });
}

function ownerOf(t: { userId: string | null; customerEmail: string }, byEmail: Map<string, string>, ids: Set<string>) {
  if (t.userId && ids.has(t.userId)) return t.userId;
  return byEmail.get(t.customerEmail.toLowerCase()) ?? null;
}

/** Ids of customers who need the team right now. Scans only people with open tickets or pending refunds. */
async function attentionIds(prisma: PrismaClient, where: Prisma.UserWhereInput, now: Date): Promise<Set<string>> {
  const [ticketRows, refundRows] = await Promise.all([
    prisma.ticket.findMany({
      where: { status: { in: [...OPEN_TICKET] } },
      select: {
        userId: true,
        customerEmail: true,
        status: true,
        priority: true,
        createdAt: true,
        messages: { select: SLA_MESSAGE_SELECT, orderBy: { createdAt: "asc" } },
      },
    }),
    prisma.refund.findMany({ where: { status: "PENDING" }, select: { booking: { select: { userId: true } } } }),
  ]);

  const owing = ticketRows.filter((t) => ticketNeedsTeam(t, now));
  const emails = [...new Set(owing.filter((t) => !t.userId).map((t) => t.customerEmail.toLowerCase()))];
  const directIds = new Set<string>([
    ...owing.flatMap((t) => (t.userId ? [t.userId] : [])),
    ...refundRows.map((r) => r.booking.userId),
  ]);

  const matches = await prisma.user.findMany({
    where: {
      AND: [
        where,
        { OR: [{ id: { in: [...directIds] } }, ...(emails.length ? [{ email: { in: emails, mode: "insensitive" as const } }] : [])] },
      ],
    },
    select: { id: true },
  });
  return new Set(matches.map((m) => m.id));
}

async function upcomingIds(prisma: PrismaClient, where: Prisma.UserWhereInput, today: string): Promise<Set<string>> {
  const confirmed = await prisma.booking.findMany({
    where: { status: "CONFIRMED", user: where },
    select: { userId: true, status: true, package: { select: { slug: true } } },
  });
  return new Set(confirmed.filter((b) => isUpcomingTrip(b, today)).map((b) => b.userId));
}

export async function listCustomers(
  prisma: PrismaClient,
  opts: { q?: string; segment: CustomerSegment; skip: number; limit: number; now?: Date }
): Promise<{ total: number; customers: CustomerListItem[] }> {
  const now = opts.now ?? new Date();
  const today = todayInIndia(now);
  let where = searchWhere(opts.q);

  if (opts.segment !== "all") {
    const ids =
      opts.segment === "attention" ? await attentionIds(prisma, where, now) : await upcomingIds(prisma, where, today);
    if (ids.size === 0) return { total: 0, customers: [] };
    where = { AND: [where, { id: { in: [...ids] } }] };
  }

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: opts.skip,
      take: opts.limit,
      select: { id: true, name: true, email: true, phone: true, createdAt: true, updatedAt: true },
    }),
  ]);
  if (users.length === 0) return { total, customers: [] };

  const ids = users.map((u) => u.id);
  const idSet = new Set(ids);
  const byEmail = new Map(users.map((u) => [u.email.toLowerCase(), u.id]));

  const [bookings, tickets, latestTicket] = await Promise.all([
    prisma.booking.findMany({
      where: { userId: { in: ids } },
      select: {
        userId: true,
        status: true,
        updatedAt: true,
        package: { select: { slug: true } },
        payments: { where: { status: { in: [...CAPTURED] } }, select: { amount: true } },
        refunds: { select: { amount: true, status: true } },
      },
    }),
    openTicketsFor(prisma, users),
    prisma.ticket.findMany({
      where: {
        OR: [
          { userId: { in: ids } },
          { customerEmail: { in: users.map((u) => u.email), mode: "insensitive" } },
        ],
      },
      select: { userId: true, customerEmail: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 500,
    }),
  ]);

  const stats = new Map(
    ids.map((id) => [
      id,
      { bookings: 0, upcoming: 0, valuePaise: 0, open: 0, owing: false, pendingRefunds: 0, last: 0 },
    ])
  );

  for (const b of bookings) {
    const s = stats.get(b.userId);
    if (!s) continue;
    s.bookings += 1;
    if (isUpcomingTrip(b, today)) s.upcoming += 1;
    s.valuePaise += b.payments.reduce((sum, p) => sum + paise(p.amount), 0);
    for (const r of b.refunds) {
      if (r.status === "PROCESSED") s.valuePaise -= paise(r.amount);
      if (r.status === "PENDING") s.pendingRefunds += 1;
    }
    s.last = Math.max(s.last, b.updatedAt.getTime());
  }
  for (const t of tickets) {
    const owner = ownerOf(t, byEmail, idSet);
    const s = owner ? stats.get(owner) : undefined;
    if (!s) continue;
    s.open += 1;
    if (ticketNeedsTeam(t, now)) s.owing = true;
  }
  for (const t of latestTicket) {
    const owner = ownerOf(t, byEmail, idSet);
    const s = owner ? stats.get(owner) : undefined;
    if (s) s.last = Math.max(s.last, t.updatedAt.getTime());
  }

  return {
    total,
    customers: users.map((u) => {
      const s = stats.get(u.id)!;
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        createdAt: u.createdAt.toISOString(),
        bookings: s.bookings,
        upcomingTrips: s.upcoming,
        lifetimeValue: rupees(s.valuePaise),
        lastActivityAt: new Date(Math.max(s.last, u.createdAt.getTime())).toISOString(),
        openTickets: s.open,
        pendingRefunds: s.pendingRefunds,
        needsAttention: s.owing || s.pendingRefunds > 0,
      };
    }),
  };
}

const TIMELINE_LIMIT = 60;

export async function getCustomerDetail(
  prisma: PrismaClient,
  id: string,
  now: Date = new Date()
): Promise<CustomerDetailResponse | null> {
  const user = await prisma.user.findFirst({
    where: { id, role: { in: [...CUSTOMER_ROLES] } },
    select: { id: true, name: true, email: true, phone: true, originCity: true, travelStyle: true, createdAt: true },
  });
  if (!user) return null;
  const today = todayInIndia(now);

  const [bookings, tickets, inquiries] = await Promise.all([
    prisma.booking.findMany({
      where: { userId: user.id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        bookingNumber: true,
        status: true,
        travellers: true,
        totalAmount: true,
        createdAt: true,
        confirmedAt: true,
        cancelledAt: true,
        package: { select: { slug: true, name: true, destination: true } },
        payments: {
          select: { amount: true, status: true, createdAt: true, updatedAt: true, paymentMethod: true },
          orderBy: { createdAt: "asc" },
        },
        refunds: {
          select: { refundNumber: true, amount: true, status: true, reason: true, createdAt: true, processedAt: true },
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    prisma.ticket.findMany({
      where: { OR: [{ userId: user.id }, { customerEmail: { equals: user.email, mode: "insensitive" } }] },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        ticketNumber: true,
        subject: true,
        status: true,
        priority: true,
        category: true,
        bookingNumber: true,
        createdAt: true,
        updatedAt: true,
        messages: {
          select: { ...SLA_MESSAGE_SELECT, senderName: true },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
    prisma.inquiry.findMany({
      where: {
        OR: [
          { email: { equals: user.email, mode: "insensitive" } },
          ...(user.phone ? [{ normalizedPhone: user.phone }] : []),
        ],
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 50,
      select: { id: true, kind: true, status: true, subject: true, createdAt: true },
    }),
  ]);

  const timeline: CustomerTimelineEvent[] = [
    { at: user.createdAt.toISOString(), kind: "account", title: "Created an account" },
  ];

  let valuePaise = 0;
  let refundedPaise = 0;
  let upcoming = 0;

  const bookingRows = bookings.map((b) => {
    const paid = b.payments.filter((p) => (CAPTURED as readonly string[]).includes(p.status));
    const paidPaise = paid.reduce((s, p) => s + paise(p.amount), 0);
    const refunded = b.refunds.filter((r) => r.status === "PROCESSED").reduce((s, r) => s + paise(r.amount), 0);
    valuePaise += paidPaise - refunded;
    refundedPaise += refunded;
    if (isUpcomingTrip(b, today)) upcoming += 1;

    const href = bookingHref(b.bookingNumber);
    const tripName = b.package ? packageLabel(b.package) : "Trip";
    timeline.push({ at: b.createdAt.toISOString(), kind: "booking", title: `Booked ${tripName}`, detail: b.bookingNumber, href });
    if (b.cancelledAt) {
      timeline.push({ at: b.cancelledAt.toISOString(), kind: "booking", title: `Cancelled ${tripName}`, detail: b.bookingNumber, href });
    }
    for (const p of paid) {
      timeline.push({
        at: p.createdAt.toISOString(),
        kind: "payment",
        title: `Paid ₹${Number(p.amount).toLocaleString("en-IN")}`,
        detail: [b.bookingNumber, p.paymentMethod].filter(Boolean).join(" · "),
        href,
      });
    }
    for (const r of b.refunds) {
      timeline.push({
        at: (r.processedAt ?? r.createdAt).toISOString(),
        kind: "refund",
        title:
          r.status === "PROCESSED"
            ? `Refunded ₹${Number(r.amount).toLocaleString("en-IN")}`
            : r.status === "FAILED"
              ? "Refund failed"
              : `Refund of ₹${Number(r.amount).toLocaleString("en-IN")} started`,
        detail: r.refundNumber,
        href: refundHref(r.refundNumber),
      });
    }

    return {
      bookingNumber: b.bookingNumber,
      status: b.status,
      packageName: tripName,
      destination: b.package?.destination ?? "",
      travellers: b.travellers,
      totalAmount: Number(b.totalAmount),
      paidAmount: rupees(paidPaise),
      refundedAmount: rupees(refunded),
      createdAt: b.createdAt.toISOString(),
      confirmedAt: b.confirmedAt?.toISOString() ?? null,
    };
  });

  const refundRows = bookings
    .flatMap((b) =>
      b.refunds.map((r) => ({
        refundNumber: r.refundNumber,
        bookingNumber: b.bookingNumber,
        amount: Number(r.amount),
        status: r.status,
        reason: r.reason,
        createdAt: r.createdAt.toISOString(),
        processedAt: r.processedAt?.toISOString() ?? null,
      }))
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  let openTickets = 0;
  const ticketRows = tickets.map((t) => {
    if ((OPEN_TICKET as readonly string[]).includes(t.status)) openTickets += 1;
    const href = ticketHref(t.ticketNumber);
    timeline.push({ at: t.createdAt.toISOString(), kind: "ticket", title: `Opened a ticket: ${t.subject}`, detail: t.ticketNumber, href });
    for (const m of t.messages) {
      if (m.isInternalNote || m.senderRole === "SYSTEM") continue;
      timeline.push({
        at: m.createdAt.toISOString(),
        kind: "message",
        title: m.senderRole === "CUSTOMER" ? "Wrote to us" : `${m.senderName || "The team"} replied`,
        detail: t.ticketNumber,
        href,
      });
    }
    return {
      ticketNumber: t.ticketNumber,
      subject: t.subject,
      status: t.status,
      priority: t.priority,
      category: t.category,
      bookingNumber: t.bookingNumber,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
      sla: computeTicketSla(t, t.messages, now),
    };
  });

  for (const i of inquiries) {
    timeline.push({
      at: i.createdAt.toISOString(),
      kind: "inquiry",
      title: "Sent an inquiry",
      detail: i.subject ?? undefined,
      href: `/admin/inquiries?q=${encodeURIComponent(user.email)}&open=${encodeURIComponent(i.id)}`,
    });
  }

  timeline.sort((a, b) => b.at.localeCompare(a.at));

  return {
    customer: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      originCity: user.originCity,
      travelStyle: user.travelStyle,
      createdAt: user.createdAt.toISOString(),
    },
    stats: {
      bookings: bookings.length,
      upcomingTrips: upcoming,
      lifetimeValue: rupees(valuePaise),
      totalRefunded: rupees(refundedPaise),
      openTickets,
    },
    bookings: bookingRows,
    tickets: ticketRows,
    refunds: refundRows,
    inquiries: inquiries.map((i) => ({
      id: i.id,
      kind: i.kind,
      status: i.status,
      subject: i.subject,
      createdAt: i.createdAt.toISOString(),
    })),
    timeline: timeline.slice(0, TIMELINE_LIMIT),
  };
}
