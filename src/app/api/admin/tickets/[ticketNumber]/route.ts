/**
 * /api/admin/tickets/[ticketNumber]
 *
 * GET: Deep ticket view for Concierge CRM with full message history (including internal notes).
 * PATCH: Admin status, priority, assignment, and resolution updates.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin, pickEnum } from "@/lib/admin/guard";
import { ok, err, serverError } from "@/lib/api";
import { sendTicketClosedEmail } from "@/lib/email";
import { afterResponse, notifyTicketClosed } from "@/lib/whatsapp/outbox";
import type { TicketStatus, TicketPriority } from "@prisma/client";
import { packageLabel } from "@/lib/departure-label";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ ticketNumber: string }> }
) {
  try {
    const guard = await requireAdmin(req);
    if (!guard.ok) return guard.response;

    const { ticketNumber } = await params;
    if (!ticketNumber) return err("Ticket reference required", 400);

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const ticket = await prisma.ticket.findUnique({
      where: { ticketNumber },
      include: {
        booking: {
          select: {
            id: true,
            bookingNumber: true,
            status: true,
            travellers: true,
            leadName: true,
            leadEmail: true,
            leadPhone: true,
            totalAmount: true,
            referralCode: true,
            createdAt: true,
            package: {
              select: {
                slug: true,
                name: true,
                destination: true,
                durationDays: true,
                durationNights: true,
                priceFrom: true,
              },
            },
            payments: {
              take: 3,
              orderBy: { createdAt: "desc" },
              select: {
                status: true,
                amount: true,
                paymentMethod: true,
                gatewayPaymentId: true,
                gatewayOrderId: true,
                createdAt: true,
              },
            },
            refunds: {
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                refundNumber: true,
                gatewayRefundId: true,
                arn: true,
                amount: true,
                currency: true,
                status: true,
                speed: true,
                reason: true,
                adminNotes: true,
                policyApplied: true,
                deductionAmount: true,
                seatsRestored: true,
                createdAt: true,
              },
            },
          },
        },
        messages: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!ticket) return err("Ticket not found", 404);

    // Look for matching inquiry for extra booking manifest / payload data
    let manifestData: unknown = null;
    let emergencyContact: unknown = null;
    let dietary: string | null = null;
    let roomPreference: string | null = null;

    if (ticket.bookingNumber) {
      const inq = await prisma.inquiry.findFirst({
        where: {
          OR: [
            { subject: ticket.bookingNumber },
            { referralCode: ticket.bookingNumber },
          ],
        },
        select: { payload: true },
      });
      if (inq?.payload && typeof inq.payload === "object") {
        const p = inq.payload as Record<string, unknown>;
        if (p.manifest) manifestData = p.manifest;
        if (p.emergencyContact) emergencyContact = p.emergencyContact;
        if (p.dietary) dietary = String(p.dietary);
        if (p.roomPreference) roomPreference = String(p.roomPreference);
      }
    }

    return ok({
      ticket: {
        id: ticket.id,
        ticketNumber: ticket.ticketNumber,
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
              id: ticket.booking.id,
              bookingNumber: ticket.booking.bookingNumber,
              status: ticket.booking.status,
              travellers: ticket.booking.travellers,
              leadName: ticket.booking.leadName,
              leadEmail: ticket.booking.leadEmail,
              leadPhone: ticket.booking.leadPhone,
              totalAmount: Number(ticket.booking.totalAmount),
              referralCode: ticket.booking.referralCode,
              packageName: packageLabel(ticket.booking.package),
              destination: ticket.booking.package.destination,
              duration: `${ticket.booking.package.durationDays}D / ${ticket.booking.package.durationNights}N`,
              createdAt: ticket.booking.createdAt.toISOString(),
              manifest: manifestData,
              emergencyContact,
              dietary,
              roomPreference,
              payments: ticket.booking.payments.map((pm) => ({
                status: pm.status,
                amount: Number(pm.amount),
                paymentMethod: pm.paymentMethod,
                gatewayPaymentId: pm.gatewayPaymentId,
                gatewayOrderId: pm.gatewayOrderId,
                createdAt: pm.createdAt.toISOString(),
              })),
              refunds: ticket.booking.refunds.map((rf) => ({
                id: rf.id,
                refundNumber: rf.refundNumber,
                gatewayRefundId: rf.gatewayRefundId,
                arn: rf.arn,
                amount: Number(rf.amount),
                deductionAmount: Number(rf.deductionAmount),
                currency: rf.currency,
                status: rf.status,
                speed: rf.speed,
                reason: rf.reason,
                adminNotes: rf.adminNotes,
                policyApplied: rf.policyApplied,
                seatsRestored: rf.seatsRestored,
                createdAt: rf.createdAt.toISOString(),
              })),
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
          senderEmail: m.senderEmail,
          message: m.message,
          isInternalNote: m.isInternalNote,
          createdAt: m.createdAt.toISOString(),
        })),
      },
    });
  } catch (e) {
    console.error("[admin/tickets/[ticketNumber] GET]", e);
    return serverError();
  }
}

const TICKET_STATUSES: readonly TicketStatus[] = ["OPEN", "IN_PROGRESS", "WAITING_ON_CUSTOMER", "RESOLVED", "CLOSED"];
const TICKET_PRIORITIES: readonly TicketPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
const CLOSED = new Set<string>(["RESOLVED", "CLOSED"]);
/** The line both sides see in the conversation when the team changes the status. */
const STATUS_WORDS: Record<string, string> = {
  OPEN: "The team reopened this request",
  IN_PROGRESS: "The team is working on this",
  WAITING_ON_CUSTOMER: "The team is waiting for your reply",
  RESOLVED: "The team marked this resolved",
  CLOSED: "The team closed this request",
};

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ ticketNumber: string }> }
) {
  try {
    const guard = await requireAdmin(req);
    if (!guard.ok) return guard.response;

    const { ticketNumber } = await params;
    const body = await req.json().catch(() => null);

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const ticket = await prisma.ticket.findUnique({
      where: { ticketNumber },
      select: { id: true, customerName: true, customerEmail: true, subject: true, status: true },
    });
    if (!ticket) return err("Ticket not found", 404);

    const status = pickEnum(body?.status, TICKET_STATUSES);
    const priority = pickEnum(body?.priority, TICKET_PRIORITIES);
    if (body?.status !== undefined && !status) return err("Pick a valid status.", 400, "INVALID_STATUS");
    if (body?.priority !== undefined && !priority) return err("Pick a valid priority.", 400, "INVALID_PRIORITY");
    const assignedTo = typeof body?.assignedTo === "string" ? body.assignedTo.trim().slice(0, 120) : undefined;
    const resolutionNotes =
      typeof body?.resolutionNotes === "string" ? body.resolutionNotes.trim().slice(0, 2000) : undefined;

    const wasClosed = CLOSED.has(ticket.status);
    const nowClosed = status ? CLOSED.has(status) : wasClosed;
    const data: Record<string, unknown> = {};
    if (status && status !== ticket.status) {
      data.status = status;
      // Resolved → Closed keeps the original close time; reopening clears it.
      if (nowClosed && !wasClosed) data.closedAt = new Date();
      if (!nowClosed) data.closedAt = null;
    }
    if (priority) data.priority = priority;
    if (assignedTo !== undefined) data.assignedTo = assignedTo || null;
    if (resolutionNotes !== undefined) data.resolutionNotes = resolutionNotes || null;

    const updated = await prisma.ticket.update({
      where: { ticketNumber },
      data,
    });

    // Record system message if status changed
    if (status && status !== ticket.status) {
      await prisma.ticketMessage.create({
        data: {
          ticketId: ticket.id,
          senderRole: "SYSTEM",
          senderName: "Concierge Operations",
          message: `${STATUS_WORDS[status] ?? `Status changed to ${status.replace(/_/g, " ").toLowerCase()}`}${
            resolutionNotes ? `: ${resolutionNotes}` : ""
          }`,
          isInternalNote: false,
        },
      });

      // One email when the ticket closes, not a second one for Resolved → Closed.
      if (nowClosed && !wasClosed) {
        sendTicketClosedEmail({
          to: ticket.customerEmail,
          name: ticket.customerName,
          ticketNumber,
          subject: ticket.subject,
          resolutionNotes,
        }).catch(() => null);
        afterResponse("ticket closed", () => notifyTicketClosed(prisma, ticket.id));
      }
    }

    return ok({
      ticketNumber: updated.ticketNumber,
      status: updated.status,
      priority: updated.priority,
      assignedTo: updated.assignedTo,
      closedAt: updated.closedAt?.toISOString(),
    });
  } catch (e) {
    console.error("[admin/tickets/[ticketNumber] PATCH]", e);
    return serverError();
  }
}
