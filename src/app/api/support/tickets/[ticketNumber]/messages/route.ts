/**
 * POST /api/support/tickets/[ticketNumber]/messages
 *
 * Traveller posts a reply in their ticket chat thread.
 */
import { NextRequest } from "next/server";
import { formLimit } from "@/lib/shared-limit";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";
import { checkTicketAccess, TICKET_LOCKED_MESSAGE } from "@/lib/ticket-access";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ ticketNumber: string }> }
) {
  const limited = await formLimit(req, "ticket-message", 20, 15 * 60_000);
  if (limited) return limited;
  try {
    const { ticketNumber } = await params;
    const body = await req.json().catch(() => null);

    if (!body?.message || !String(body.message).trim()) {
      return err("Message cannot be empty", 400);
    }

    const messageText = String(body.message).trim();
    if (messageText.length > 5000) return err("Keep the message under 5,000 characters.", 400, "TOO_LONG");

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const ticket = await prisma.ticket.findUnique({
      where: { ticketNumber },
      select: { id: true, ticketNumber: true, userId: true, customerName: true, customerEmail: true, status: true },
    });

    if (!ticket) return err(TICKET_LOCKED_MESSAGE, 403, "TICKET_LOCKED");
    if (!(await checkTicketAccess(req, prisma, ticket)).ok) return err(TICKET_LOCKED_MESSAGE, 403, "TICKET_LOCKED");

    if (ticket.status === "CLOSED") {
      return err("This ticket has been permanently closed. Please raise a new ticket.", 400);
    }

    // A double tap or a retry after a dropped connection saves the message once.
    return withIdempotency(
      {
        prisma,
        scope: `ticket.customer-reply:${ticket.ticketNumber}`,
        key: readIdempotencyKey(req.headers),
        body: { message: messageText },
      },
      async () => {
        // New customer reply reopens or updates status
        const newStatus = ticket.status === "WAITING_ON_CUSTOMER" || ticket.status === "RESOLVED"
          ? "IN_PROGRESS"
          : ticket.status;

        const msg = await prisma.ticketMessage.create({
          data: {
            ticketId: ticket.id,
            senderRole: "CUSTOMER",
            senderName: ticket.customerName,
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
      }
    );
  } catch (e) {
    console.error("[support/tickets/[ticketNumber]/messages POST]", e);
    return serverError();
  }
}
