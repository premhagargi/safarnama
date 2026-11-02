/**
 * POST /api/support/tickets/[ticketNumber]/messages
 *
 * Traveller posts a reply in their ticket chat thread.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ ticketNumber: string }> }
) {
  try {
    const { ticketNumber } = await params;
    const body = await req.json().catch(() => null);

    if (!body?.message || !String(body.message).trim()) {
      return err("Message cannot be empty", 400);
    }

    const messageText = String(body.message).trim();
    const senderName = body.senderName ? String(body.senderName).trim() : null;

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const ticket = await prisma.ticket.findUnique({
      where: { ticketNumber },
      select: { id: true, customerName: true, customerEmail: true, status: true },
    });

    if (!ticket) return err("Ticket not found", 404);

    if (ticket.status === "CLOSED") {
      return err("This ticket has been permanently closed. Please raise a new ticket.", 400);
    }

    // New customer reply reopens or updates status
    const newStatus = ticket.status === "WAITING_ON_CUSTOMER" || ticket.status === "RESOLVED"
      ? "IN_PROGRESS"
      : ticket.status;

    const msg = await prisma.ticketMessage.create({
      data: {
        ticketId: ticket.id,
        senderRole: "CUSTOMER",
        senderName: senderName || ticket.customerName,
        senderEmail: ticket.customerEmail,
        message: messageText,
        isInternalNote: false,
      },
    });

    await prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        status: newStatus,
        updatedAt: new Date(),
      },
    });

    return ok({
      id: msg.id,
      senderRole: msg.senderRole,
      senderName: msg.senderName,
      message: msg.message,
      createdAt: msg.createdAt.toISOString(),
      ticketStatus: newStatus,
    });
  } catch (e) {
    console.error("[support/tickets/[ticketNumber]/messages POST]", e);
    return serverError();
  }
}
