/**
 * GET /api/user/tickets
 *
 * Returns all concierge support tickets for the authenticated customer.
 */
import { NextRequest } from "next/server";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { ok, unauthorized, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const user = await prisma.user.findUnique({
      where: { id: auth.sub },
      select: { id: true, email: true, phone: true },
    });

    if (!user) return unauthorized("User not found");

    const conditions: any[] = [{ userId: user.id }];
    if (user.email) conditions.push({ customerEmail: user.email.toLowerCase() });
    // Not by phone: an account's phone is never checked, so it can't prove whose tickets these are.

    const tickets = await prisma.ticket.findMany({
      where: {
        OR: conditions,
      },
      select: {
        id: true,
        ticketNumber: true,
        subject: true,
        category: true,
        priority: true,
        status: true,
        bookingNumber: true,
        assignedTo: true,
        createdAt: true,
        closedAt: true,
        messages: {
          select: {
            id: true,
            senderRole: true,
            senderName: true,
            message: true,
            createdAt: true,
          },
          // The preview shows the last thing a person wrote, not a status-change line.
          where: { isInternalNote: false, senderRole: { not: "SYSTEM" } },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const formatted = tickets.map((t) => ({
      ...t,
      createdAt: t.createdAt.toISOString(),
      closedAt: t.closedAt?.toISOString() ?? null,
      lastMessage: t.messages[0]
        ? {
            ...t.messages[0],
            createdAt: t.messages[0].createdAt.toISOString(),
          }
        : null,
    }));

    return ok({
      tickets: formatted,
      total: formatted.length,
    });
  } catch (e) {
    console.error("[user/tickets:GET]", e);
    return serverError();
  }
}
