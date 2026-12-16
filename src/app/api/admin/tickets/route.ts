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
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin, parsePagination } from "@/lib/admin/guard";
import { ok, serverError } from "@/lib/api";
import { packageLabel } from "@/lib/departure-label";
import type { TicketStatus, TicketPriority, TicketCategory } from "@prisma/client";

export const dynamic = "force-dynamic";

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

    const [
      total,
      tickets,
      totalOpen,
      totalUrgent,
      totalInProgress,
      totalResolvedToday,
    ] = await Promise.all([
      prisma.ticket.count({ where }),
      prisma.ticket.findMany({
        where,
        include: {
          booking: {
            select: {
              bookingNumber: true,
              package: { select: { slug: true, name: true, destination: true } },
            },
          },
          messages: {
            take: 1,
            orderBy: { createdAt: "desc" },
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
        // Open work first (Postgres sorts enums in declaration order:
        // OPEN, IN_PROGRESS, WAITING_ON_CUSTOMER, RESOLVED, CLOSED), then the
        // most urgent, then the latest. A closed urgent ticket no longer sits
        // above a guest who is still waiting.
        orderBy: [
          { status: "asc" },
          { priority: "desc" },
          { updatedAt: "desc" },
          { id: "asc" },
        ],
        skip: (page - 1) * limit,
        take: limit,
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

    return ok({
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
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
        lastMessage: t.messages[0]
          ? {
              senderRole: t.messages[0].senderRole,
              senderName: t.messages[0].senderName,
              message: t.messages[0].message,
              createdAt: t.messages[0].createdAt.toISOString(),
              isInternalNote: t.messages[0].isInternalNote,
            }
          : null,
      })),
    });
  } catch (e) {
    console.error("[admin/tickets GET]", e);
    return serverError();
  }
}
