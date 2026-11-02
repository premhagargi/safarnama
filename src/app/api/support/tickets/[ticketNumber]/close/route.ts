/**
 * POST /api/support/tickets/[ticketNumber]/close
 *
 * Dedicated closing endpoint for support tickets.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";
import { sendTicketClosedEmail } from "@/lib/email";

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
      select: { id: true, customerName: true, customerEmail: true, subject: true, status: true },
    });

    if (!ticket) return err("Ticket not found", 404);

    const resolutionNotes = body.resolutionNotes || "Issue marked closed by user/concierge";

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
