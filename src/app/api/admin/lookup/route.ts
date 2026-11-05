/**
 * GET /api/admin/lookup?q=...
 *
 * Operational 360° Dossier & Status Search for Support & Operations Concierge.
 * Looks up any Booking #, Refund #, Bank ARN, Razorpay ID (pay_/rfnd_), Email, or Phone.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, unauthorized, forbidden, err, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const q = req.nextUrl.searchParams.get("q")?.trim();
    if (!q || q.length < 2) {
      return err("Please provide a search query of at least 2 characters", 400);
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const cleanQuery = q.toLowerCase();

    // 1. Search Bookings
    const bookings = await prisma.booking.findMany({
      where: {
        OR: [
          { bookingNumber: { contains: q, mode: "insensitive" } },
          { leadEmail: { contains: q, mode: "insensitive" } },
          { leadName: { contains: q, mode: "insensitive" } },
          { leadPhone: { contains: q, mode: "insensitive" } },
          { payments: { some: { gatewayPaymentId: { contains: q, mode: "insensitive" } } } },
          { refunds: { some: { gatewayRefundId: { contains: q, mode: "insensitive" } } } },
          { refunds: { some: { refundNumber: { contains: q, mode: "insensitive" } } } },
          { refunds: { some: { arn: { contains: q, mode: "insensitive" } } } },
        ],
      },
      include: {
        package: {
          select: {
            slug: true,
            name: true,
            destination: true,
            durationDays: true,
            durationNights: true,
          },
        },
        payments: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            status: true,
            amount: true,
            currency: true,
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
            processedAt: true,
          },
        },
        tickets: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            ticketNumber: true,
            subject: true,
            status: true,
            priority: true,
            category: true,
            createdAt: true,
          },
        },
      },
      take: 5,
    });

    // 2. Search Standalone Refunds if not captured in bookings
    const standaloneRefunds = await prisma.refund.findMany({
      where: {
        OR: [
          { refundNumber: { contains: q, mode: "insensitive" } },
          { gatewayRefundId: { contains: q, mode: "insensitive" } },
          { arn: { contains: q, mode: "insensitive" } },
        ],
      },
      include: {
        booking: {
          select: {
            bookingNumber: true,
            leadName: true,
            leadEmail: true,
            status: true,
            package: { select: { name: true, destination: true } },
          },
        },
      },
      take: 5,
    });

    // 3. Search Support Tickets
    const tickets = await prisma.ticket.findMany({
      where: {
        OR: [
          { ticketNumber: { contains: q, mode: "insensitive" } },
          { customerEmail: { contains: q, mode: "insensitive" } },
          { customerName: { contains: q, mode: "insensitive" } },
          { subject: { contains: q, mode: "insensitive" } },
          { bookingNumber: { contains: q, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        ticketNumber: true,
        subject: true,
        category: true,
        priority: true,
        status: true,
        customerName: true,
        customerEmail: true,
        bookingNumber: true,
        createdAt: true,
      },
      take: 5,
    });

    return ok({
      query: q,
      totalMatches: bookings.length + standaloneRefunds.length + tickets.length,
      bookings: bookings.map((b) => ({
        id: b.id,
        bookingNumber: b.bookingNumber,
        status: b.status,
        travellers: b.travellers,
        leadName: b.leadName,
        leadEmail: b.leadEmail,
        leadPhone: b.leadPhone,
        totalAmount: Number(b.totalAmount),
        package: b.package,
        createdAt: b.createdAt.toISOString(),
        payments: b.payments.map((p) => ({
          ...p,
          amount: Number(p.amount),
          createdAt: p.createdAt.toISOString(),
        })),
        refunds: b.refunds.map((r) => ({
          ...r,
          amount: Number(r.amount),
          deductionAmount: Number(r.deductionAmount),
          createdAt: r.createdAt.toISOString(),
          processedAt: r.processedAt?.toISOString() || null,
        })),
        tickets: b.tickets.map((t) => ({
          ...t,
          createdAt: t.createdAt.toISOString(),
        })),
      })),
      refunds: standaloneRefunds.map((r) => ({
        id: r.id,
        refundNumber: r.refundNumber,
        gatewayRefundId: r.gatewayRefundId,
        arn: r.arn,
        amount: Number(r.amount),
        status: r.status,
        speed: r.speed,
        bookingNumber: r.booking.bookingNumber,
        leadName: r.booking.leadName,
        leadEmail: r.booking.leadEmail,
        tripName: r.booking.package.name,
        createdAt: r.createdAt.toISOString(),
      })),
      tickets: tickets.map((t) => ({
        ...t,
        createdAt: t.createdAt.toISOString(),
      })),
    });
  } catch (e) {
    console.error("[GET /api/admin/lookup]", e);
    return serverError();
  }
}
