/**
 * /api/admin/tickets/[ticketNumber]
 *
 * GET: Deep ticket view for Concierge CRM with full message history (including internal notes).
 * PATCH: Admin status, priority, assignment, and resolution updates.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, unauthorized, forbidden, err, serverError } from "@/lib/api";
import { sendTicketClosedEmail } from "@/lib/email";
import type { TicketStatus, TicketPriority } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ ticketNumber: string }> }
) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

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
              packageName: ticket.booking.package.name,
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

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ ticketNumber: string }> }
) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const { ticketNumber } = await params;
    const body = await req.json().catch(() => null);

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const ticket = await prisma.ticket.findUnique({
      where: { ticketNumber },
      select: { id: true, customerName: true, customerEmail: true, subject: true, status: true },
    });
    if (!ticket) return err("Ticket not found", 404);

    const status = body?.status as TicketStatus | undefined;
    const priority = body?.priority as TicketPriority | undefined;
    const assignedTo = typeof body?.assignedTo === "string" ? body.assignedTo.trim() : undefined;
    const resolutionNotes = typeof body?.resolutionNotes === "string" ? body.resolutionNotes.trim() : undefined;

    const data: Record<string, unknown> = {};
    if (status) {
      data.status = status;
      if (status === "RESOLVED" || status === "CLOSED") {
        data.closedAt = new Date();
        if (resolutionNotes) data.resolutionNotes = resolutionNotes;
      } else {
        data.closedAt = null;
      }
    }
    if (priority) data.priority = priority;
    if (assignedTo !== undefined) data.assignedTo = assignedTo;
    if (resolutionNotes !== undefined) data.resolutionNotes = resolutionNotes;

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
          message: `Ticket status updated to ${status.replace(/_/g, " ")}${
            resolutionNotes ? ` (${resolutionNotes})` : ""
          }`,
          isInternalNote: false,
        },
      });

      if (status === "RESOLVED" || status === "CLOSED") {
        sendTicketClosedEmail({
          to: ticket.customerEmail,
          name: ticket.customerName,
          ticketNumber,
          subject: ticket.subject,
          resolutionNotes,
        }).catch(() => null);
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
