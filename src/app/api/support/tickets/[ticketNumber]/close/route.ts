/**
 * POST /api/support/tickets/[ticketNumber]/close
 *
 * Dedicated closing endpoint for support tickets.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";
import { sendTicketClosedEmail } from "@/lib/email";
import { checkTicketAccess, TICKET_LOCKED_MESSAGE } from "@/lib/ticket-access";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ ticketNumber: string }> }
) {
  try {
    const { ticketNumber } = await params;
    const body = await req.json().catch(() => ({}));

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const ticket = await prisma.ticket.findUnique({
      where: { ticketNumber },
      select: { id: true, ticketNumber: true, userId: true, customerName: true, customerEmail: true, subject: true, status: true, closedAt: true },
    });

    if (!ticket) return err(TICKET_LOCKED_MESSAGE, 403, "TICKET_LOCKED");
    if (!(await checkTicketAccess(req, prisma, ticket)).ok) return err(TICKET_LOCKED_MESSAGE, 403, "TICKET_LOCKED");
    // Closing twice (double tap, retry) answers the same and sends one email.
    if (ticket.status === "CLOSED") {
      return ok({ ticketNumber, status: "CLOSED", closedAt: ticket.closedAt?.toISOString(), message: "Ticket closed successfully" });
    }

    const resolutionNotes =
      (typeof body?.resolutionNotes === "string" && body.resolutionNotes.trim().slice(0, 1000)) ||
      "Issue marked closed by user/concierge";

    const updated = await prisma.ticket.update({
      where: { ticketNumber },
      data: {
        status: "CLOSED",
        closedAt: new Date(),
        resolutionNotes,
        messages: {
          create: {
            senderRole: "SYSTEM",
            senderName: "System",
            message: `Ticket successfully closed: ${resolutionNotes}`,
            isInternalNote: false,
          },
        },
      },
    });

    sendTicketClosedEmail({
      to: ticket.customerEmail,
      name: ticket.customerName,
      ticketNumber,
      subject: ticket.subject,
      resolutionNotes,
    }).catch(() => null);

    return ok({
      ticketNumber: updated.ticketNumber,
      status: "CLOSED",
      closedAt: updated.closedAt?.toISOString(),
      message: "Ticket closed successfully",
    });
  } catch (e) {
    console.error("[support/tickets/[ticketNumber]/close POST]", e);
    return serverError();
  }
}
