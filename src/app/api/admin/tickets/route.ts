/**
 * GET /api/admin/tickets
 *
 * Operational Concierge Ticketing Inbox.
 * Accessible to ADMIN and SUPER_ADMIN roles.
 *
 * Query parameters:
 *   page (default 1)
 *   limit (default 25)
 *   status (OPEN, IN_PROGRESS, WAITING_ON_CUSTOMER, RESOLVED, CLOSED)
 *   priority (LOW, MEDIUM, HIGH, URGENT)
 *   category
 *   bookingNumber
 *   q (searches customerName, customerEmail, ticketNumber, subject)
 *   view (needs_reply: the guest spoke last on an open ticket; breached: no first reply and past its target)
 *
 * Every ticket carries its first-reply SLA, and summary counts the two work queues.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin, parsePagination } from "@/lib/admin/guard";
import { ok, serverError } from "@/lib/api";
import { packageLabel } from "@/lib/departure-label";
import { computeTicketSla } from "@/lib/admin/sla";
import type { TicketSla } from "@/lib/admin/contracts";
import type { TicketStatus, TicketPriority, TicketCategory } from "@prisma/client";

export const dynamic = "force-dynamic";

const OPEN = ["OPEN", "IN_PROGRESS", "WAITING_ON_CUSTOMER"] as const;
const SLA_MESSAGES = {
  select: { senderRole: true, isInternalNote: true, createdAt: true },
  orderBy: { createdAt: "asc" as const },
};
const VIEW_MATCH = {
  needs_reply: (sla: TicketSla) => Boolean(sla.waitingOnTeamSince),
  breached: (sla: TicketSla) => sla.state === "breached" && !sla.firstResponseAt,
};
type QueueView = keyof typeof VIEW_MATCH;
const isQueueView = (v: string | null): v is QueueView => v === "needs_reply" || v === "breached";

// Open work first (Postgres sorts enums in declaration order:
// OPEN, IN_PROGRESS, WAITING_ON_CUSTOMER, RESOLVED, CLOSED), then the
// most urgent, then the latest. A closed urgent ticket no longer sits
// above a guest who is still waiting.
const ORDER = [
  { status: "asc" as const },
  { priority: "desc" as const },
  { updatedAt: "desc" as const },
  { id: "asc" as const },
];

export async function GET(req: NextRequest) {
  try {
    const guard = await requireAdmin(req);
    if (!guard.ok) return guard.response;

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const sp = req.nextUrl.searchParams;
    // Bad or missing numbers fall back to defaults instead of turning into NaN.
    const { page, limit } = parsePagination(sp, { limit: 25, maxLimit: 100 });

    const status = sp.get("status") as TicketStatus | null;
    const priority = sp.get("priority") as TicketPriority | null;
    const category = sp.get("category") as TicketCategory | null;
    const bookingNumber = sp.get("bookingNumber")?.trim();
    const q = sp.get("q")?.trim();
    const view = sp.get("view");

    const where = {
      ...(status ? { status } : {}),
      ...(priority ? { priority } : {}),
      ...(category ? { category } : {}),
      ...(bookingNumber ? { bookingNumber: { contains: bookingNumber, mode: "insensitive" as const } } : {}),
      ...(q
        ? {
            OR: [
              { ticketNumber: { contains: q, mode: "insensitive" as const } },
              { customerName: { contains: q, mode: "insensitive" as const } },
              { customerEmail: { contains: q, mode: "insensitive" as const } },
              { subject: { contains: q, mode: "insensitive" as const } },
              { bookingNumber: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const now = new Date();

    // Only open tickets can wait on us or miss a first reply, so the queues and
    // their counts come from those, inside the same filters as the list.
    const openRows = await prisma.ticket.findMany({
      where: { AND: [where, { status: { in: [...OPEN] } }] },
      select: { id: true, status: true, priority: true, createdAt: true, messages: SLA_MESSAGES },
      orderBy: ORDER,
    });
    const openSla = openRows.map((t) => ({ id: t.id, sla: computeTicketSla(t, t.messages, now) }));
    const summary = {
      awaitingReply: openSla.filter((t) => VIEW_MATCH.needs_reply(t.sla)).length,
      slaBreached: openSla.filter((t) => VIEW_MATCH.breached(t.sla)).length,
    };
    const queueIds = isQueueView(view) ? openSla.filter((t) => VIEW_MATCH[view](t.sla)).map((t) => t.id) : null;
    const pageIds = queueIds ? queueIds.slice((page - 1) * limit, page * limit) : null;

    const [
      total,
      found,
      totalOpen,
      totalUrgent,
      totalInProgress,
      totalResolvedToday,
    ] = await Promise.all([
      queueIds ? Promise.resolve(queueIds.length) : prisma.ticket.count({ where }),
      prisma.ticket.findMany({
        where: pageIds ? { id: { in: pageIds } } : where,
        include: {
          booking: {
            select: {
              bookingNumber: true,
              package: { select: { slug: true, name: true, destination: true } },
            },
          },
          messages: {
            orderBy: { createdAt: "asc" },
            select: {
              senderRole: true,
              senderName: true,
              message: true,
              createdAt: true,
              isInternalNote: true,
            },
          },
          _count: {
            select: { messages: true },
          },
        },
        orderBy: ORDER,
        ...(pageIds ? {} : { skip: (page - 1) * limit, take: limit }),
      }),
      prisma.ticket.count({ where: { status: "OPEN" } }),
      prisma.ticket.count({ where: { priority: "URGENT", status: { notIn: ["RESOLVED", "CLOSED"] } } }),
      prisma.ticket.count({ where: { status: "IN_PROGRESS" } }),
      prisma.ticket.count({
        where: {
          status: { in: ["RESOLVED", "CLOSED"] },
          closedAt: { gte: todayStart },
        },
      }),
    ]);
    const tickets = pageIds ? pageIds.flatMap((id) => found.filter((t) => t.id === id)) : found;

    return ok({
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      summary,
      stats: {
        open: totalOpen,
        urgent: totalUrgent,
        inProgress: totalInProgress,
        resolvedToday: totalResolvedToday,
      },
      tickets: tickets.map((t) => ({
        id: t.id,
        ticketNumber: t.ticketNumber,
        customerName: t.customerName,
        customerEmail: t.customerEmail,
        customerPhone: t.customerPhone,
        subject: t.subject,
        category: t.category,
        priority: t.priority,
        status: t.status,
        bookingNumber: t.bookingNumber,
        bookingTripName: t.booking?.package ? packageLabel(t.booking.package) : null,
        assignedTo: t.assignedTo,
        messageCount: t._count.messages,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
        closedAt: t.closedAt ? t.closedAt.toISOString() : null,
        sla: computeTicketSla(t, t.messages, now),
        lastMessage: lastOf(t.messages),
      })),
    });
  } catch (e) {
    console.error("[admin/tickets GET]", e);
    return serverError();
  }
}

function lastOf(messages: { senderRole: string; senderName: string | null; message: string; createdAt: Date; isInternalNote: boolean }[]) {
  const m = messages[messages.length - 1];
  return m
    ? { senderRole: m.senderRole, senderName: m.senderName, message: m.message, createdAt: m.createdAt.toISOString(), isInternalNote: m.isInternalNote }
    : null;
}
