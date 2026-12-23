/**
 * POST /api/admin/tickets/[ticketNumber]/messages
 *
 * Concierge agent replies to a ticket or logs an internal staff note.
 */
import { NextRequest } from "next/server";
import { requireAdmin, pickEnum } from "@/lib/admin/guard";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { ok, err, serverError } from "@/lib/api";
import { sendTicketAgentReplyEmail } from "@/lib/email";
import { pushHelpReply } from "@/lib/push/events";
import { afterResponse, notifyTicketReply } from "@/lib/whatsapp/outbox";
import type { TicketStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

const TICKET_STATUSES: readonly TicketStatus[] = ["OPEN", "IN_PROGRESS", "WAITING_ON_CUSTOMER", "RESOLVED", "CLOSED"];

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ ticketNumber: string }> }
) {
  try {
    const guard = await requireAdmin(req);
    if (!guard.ok) return guard.response;
    const { admin, prisma } = guard;

    const { ticketNumber } = await params;
    const body = await req.json().catch(() => null);

    if (!body?.message || !String(body.message).trim()) {
      return err("Message cannot be empty", 400);
    }

    const message = String(body.message).trim();
    if (message.length > 5000) return err("Keep the message under 5,000 characters.", 400, "TOO_LONG");
    const isInternalNote = Boolean(body.isInternalNote);
    const newStatus = pickEnum(body.newStatus, TICKET_STATUSES);
    if (body.newStatus !== undefined && !newStatus) return err("Pick a valid status.", 400, "INVALID_STATUS");

    // Same key again (double click, retry after a dropped connection) replays the first answer:
    // one message saved, one email to the guest.
    return withIdempotency(
      {
        prisma,
        scope: `ticket.reply:${ticketNumber}`,
        key: readIdempotencyKey(req.headers),
        userId: admin.id,
        body: { message, isInternalNote, newStatus: newStatus ?? null },
      },
      async () => {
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

        const agentName = admin.name || admin.email.split("@")[0] || "One X Destiny Concierge";

        const msg = await prisma.ticketMessage.create({
          data: {
            ticketId: ticket.id,
            senderRole: "CONCIERGE",
            senderName: agentName,
            senderEmail: admin.email,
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
          afterResponse("ticket reply", () => notifyTicketReply(prisma, ticket.id, msg.id));
          afterResponse("ticket reply on the phone", () => pushHelpReply(prisma, ticket.id, msg.id));
        }

        return ok(
          {
            id: msg.id,
            senderRole: msg.senderRole,
            senderName: msg.senderName,
            message: msg.message,
            isInternalNote: msg.isInternalNote,
            createdAt: msg.createdAt.toISOString(),
            ticketStatus: nextStatus,
          },
          201
        );
      }
    );
  } catch (e) {
    console.error("[admin/tickets/[ticketNumber]/messages POST]", e);
    return serverError();
  }
}
