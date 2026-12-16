/**
 * /api/support/tickets/[ticketNumber]
 *
 * GET: Retrieves ticket details and public message thread for traveller chat view.
 * PATCH: Traveller can mark their ticket resolved or update status.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";
import { packageLabel } from "@/lib/departure-label";
import { sendTicketClosedEmail } from "@/lib/email";
import { checkTicketAccess, TICKET_LOCKED_MESSAGE } from "@/lib/ticket-access";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ ticketNumber: string }> }
) {
  try {
    const { ticketNumber } = await params;
    if (!ticketNumber) return err("Ticket reference required", 400);

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const ticket = await prisma.ticket.findUnique({
      where: { ticketNumber },
      include: {
        booking: {
          select: {
            bookingNumber: true,
            status: true,
            travellers: true,
            totalAmount: true,
            createdAt: true,
            package: {
              select: {
                slug: true,
                name: true,
                destination: true,
                durationDays: true,
                durationNights: true,
              },
            },
            refunds: {
              orderBy: { createdAt: "desc" },
              take: 1,
              select: {
                refundNumber: true,
                gatewayRefundId: true,
                status: true,
                amount: true,
                speed: true,
                arn: true,
                deductionAmount: true,
                policyApplied: true,
                createdAt: true,
              },
            },
          },
        },
        messages: {
          where: { isInternalNote: false }, // Only customer-visible messages
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            senderRole: true,
            senderName: true,
            senderEmail: true,
            message: true,
            createdAt: true,
          },
        },
      },
    });

    if (!ticket) return err(TICKET_LOCKED_MESSAGE, 403, "TICKET_LOCKED");
    const access = await checkTicketAccess(req, prisma, ticket);
    if (!access.ok) return err(TICKET_LOCKED_MESSAGE, 403, "TICKET_LOCKED");

    return ok({
      ticketNumber: ticket.ticketNumber,
      id: ticket.id,
      customerName: ticket.customerName,
      customerEmail: ticket.customerEmail,
      customerPhone: ticket.customerPhone,
      subject: ticket.subject,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status,
      assignedTo: ticket.assignedTo,
      resolutionNotes: ticket.resolutionNotes,
      closedAt: ticket.closedAt ? ticket.closedAt.toISOString() : null,
      createdAt: ticket.createdAt.toISOString(),
      updatedAt: ticket.updatedAt.toISOString(),
      booking: ticket.booking
        ? {
            bookingNumber: ticket.booking.bookingNumber,
            status: ticket.booking.status,
            travellers: ticket.booking.travellers,
            totalAmount: Number(ticket.booking.totalAmount),
            packageName: packageLabel(ticket.booking.package),
            destination: ticket.booking.package.destination,
            duration: `${ticket.booking.package.durationDays}D / ${ticket.booking.package.durationNights}N`,
            refund: ticket.booking.refunds[0]
              ? {
                  refundNumber: ticket.booking.refunds[0].refundNumber,
                  gatewayRefundId: ticket.booking.refunds[0].gatewayRefundId,
                  status: ticket.booking.refunds[0].status,
                  amount: Number(ticket.booking.refunds[0].amount),
                  deductionAmount: Number(ticket.booking.refunds[0].deductionAmount),
                  speed: ticket.booking.refunds[0].speed,
                  arn: ticket.booking.refunds[0].arn,
                  policyApplied: ticket.booking.refunds[0].policyApplied,
                  createdAt: ticket.booking.refunds[0].createdAt.toISOString(),
                }
              : null,
          }
        : ticket.bookingNumber
        ? {
            bookingNumber: ticket.bookingNumber,
          }
        : null,
      messages: ticket.messages.map((m) => ({
        id: m.id,
        senderRole: m.senderRole,
        senderName: m.senderName,
        message: m.message,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (e) {
    console.error("[support/tickets/[ticketNumber] GET]", e);
    return serverError();
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ ticketNumber: string }> }
) {
  try {
    const { ticketNumber } = await params;
    const body = await req.json().catch(() => null);
    if (!body?.status) return err("Status required", 400);

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const status = body.status;
    if (!["RESOLVED", "CLOSED", "OPEN"].includes(status)) {
      return err("Invalid status update", 400);
    }

    const ticket = await prisma.ticket.findUnique({
      where: { ticketNumber },
      select: { id: true, ticketNumber: true, userId: true, customerName: true, customerEmail: true, subject: true, status: true },
    });
    if (!ticket) return err(TICKET_LOCKED_MESSAGE, 403, "TICKET_LOCKED");
    if (!(await checkTicketAccess(req, prisma, ticket)).ok) return err(TICKET_LOCKED_MESSAGE, 403, "TICKET_LOCKED");
    if (ticket.status === status) return ok({ ticketNumber, status, closedAt: null });
    const resolutionNotes = typeof body.resolutionNotes === "string" ? body.resolutionNotes.trim().slice(0, 1000) : "";

    const updated = await prisma.ticket.update({
      where: { ticketNumber },
      data: {
        status,
        ...(status === "CLOSED" || status === "RESOLVED"
          ? { closedAt: new Date(), resolutionNotes: resolutionNotes || "Closed by customer" }
          : { closedAt: null }),
        messages: {
          create: {
            senderRole: "SYSTEM",
            senderName: "System",
            message: `Ticket marked as ${status.toLowerCase().replace(/_/g, " ")}${
              resolutionNotes ? `: ${resolutionNotes}` : "."
            }`,
            isInternalNote: false,
          },
        },
      },
    });

    if (status === "CLOSED" || status === "RESOLVED") {
      sendTicketClosedEmail({
        to: ticket.customerEmail,
        name: ticket.customerName,
        ticketNumber,
        subject: ticket.subject,
        resolutionNotes: resolutionNotes || undefined,
      }).catch(() => null);
    }

    return ok({
      ticketNumber: updated.ticketNumber,
      status: updated.status,
      closedAt: updated.closedAt?.toISOString(),
    });
  } catch (e) {
    console.error("[support/tickets/[ticketNumber] PATCH]", e);
    return serverError();
  }
}
