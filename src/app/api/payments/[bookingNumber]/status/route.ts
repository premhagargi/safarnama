/**
 * GET /api/payments/[bookingNumber]/status
 *
 * Idempotent payment status check.
 * Used by client polling after checkout to get definitive confirmation.
 * Lightweight — no gateway API call, DB only.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, notFound, unauthorized, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ bookingNumber: string }> }
) {
  try {
    const { bookingNumber } = await params;
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const booking = await prisma.booking.findUnique({
      where: { bookingNumber },
      select: {
        id: true,
        userId: true,
        status: true,
        totalAmount: true,
        confirmedAt: true,
        payments: {
          select: {
            status: true,
            gatewayPaymentId: true,
            paymentMethod: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    if (!booking) return notFound("Booking not found");

    const isAdmin = auth.role === "ADMIN" || auth.role === "SUPER_ADMIN";
    if (!isAdmin && auth.sub !== booking.userId) {
      return unauthorized();
    }

    const latestPayment = booking.payments[0] ?? null;

    return ok({
      bookingNumber,
      bookingStatus: booking.status,
      confirmed: booking.status === "CONFIRMED",
      totalAmount: Number(booking.totalAmount),
      confirmedAt: booking.confirmedAt?.toISOString() ?? null,
      payment: latestPayment
        ? {
            status: latestPayment.status,
            paymentId: latestPayment.gatewayPaymentId,
            method: latestPayment.paymentMethod,
          }
        : null,
    });
  } catch (e) {
    console.error("[payments/status]", e);
    return serverError();
  }
}
