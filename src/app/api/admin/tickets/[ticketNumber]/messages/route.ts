/**
 * POST /api/admin/tickets/[ticketNumber]/messages
 *
 * Concierge agent replies to a ticket or logs an internal staff note.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, unauthorized, forbidden, err, serverError } from "@/lib/api";
import { sendTicketAgentReplyEmail } from "@/lib/email";
import type { TicketStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ ticketNumber: string }> }
) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const { ticketNumber } = await params;
    const body = await req.json().catch(() => null);

    if (!body?.message || !String(body.message).trim()) {
      return err("Message cannot be empty", 400);
    }

    const message = String(body.message).trim();
    const isInternalNote = Boolean(body.isInternalNote);
    const newStatus = body.newStatus as TicketStatus | undefined;

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const ticket = await prisma.ticket.findUnique({
      where: { ticketNumber },
      select: {
        id: true,
        customerName: true,
        customerEmail: true,
        subject: true,
        status: true,
      },
    });

    if (!ticket) return err("Ticket not found", 404);

    // Look up agent name
    let agentName = "ONE-X Concierge";
    if (auth.sub) {
      const adminUser = await prisma.user.findUnique({
        where: { id: auth.sub },
        select: { name: true, email: true },
      });
      if (adminUser?.name) agentName = adminUser.name;
      else if (adminUser?.email) agentName = adminUser.email.split("@")[0];
    }

    const msg = await prisma.ticketMessage.create({
      data: {
        ticketId: ticket.id,
        senderRole: "CONCIERGE",
        senderName: agentName,
        senderEmail: auth.sub,
        message,
        isInternalNote,
      },
    });

    // Update status if provided or default to WAITING_ON_CUSTOMER on customer reply
    const nextStatus = newStatus || (!isInternalNote && ticket.status === "OPEN" ? "IN_PROGRESS" : ticket.status);

    await prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        status: nextStatus,
        updatedAt: new Date(),
      },
    });

    // Only dispatch email to customer if it is a public customer-facing reply
    if (!isInternalNote) {
      sendTicketAgentReplyEmail({
        to: ticket.customerEmail,
        name: ticket.customerName,
        ticketNumber,
        subject: ticket.subject,
        agentName,
        replyMessage: message,
      }).catch((e) => console.warn("[admin/messages POST] email error:", e));
    }

    return ok({
      id: msg.id,
      senderRole: msg.senderRole,
      senderName: msg.senderName,
      message: msg.message,
      isInternalNote: msg.isInternalNote,
      createdAt: msg.createdAt.toISOString(),
      ticketStatus: nextStatus,
    });
  } catch (e) {
    console.error("[admin/tickets/[ticketNumber]/messages POST]", e);
    return serverError();
  }
}
