/**
 * GET /api/bookings/[bookingNumber]
 *
 * Returns full booking detail for the confirmation screen.
 * Auth: the booking's owner OR any ADMIN / SUPER_ADMIN.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, notFound, unauthorized, forbidden, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ bookingNumber: string }> }
) {
  try {
    const { bookingNumber } = await params;
    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const booking = await prisma.booking.findUnique({
      where: { bookingNumber },
      include: {
        package: {
          select: {
            slug: true,
            name: true,
            type: true,
            destination: true,
            durationDays: true,
            durationNights: true,
            shortDesc: true,
          },
        },
        payments: {
          select: {
            id: true,
            status: true,
            amount: true,
            currency: true,
            paymentMethod: true,
            gatewayPaymentId: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });

    if (!booking) return notFound("Booking not found");

    // Access control: owner or admin
    const auth = getAuthFromRequest(req);
    const isAdmin = auth?.role === "ADMIN" || auth?.role === "SUPER_ADMIN";
    const isOwner = auth?.sub === booking.userId;

    if (!auth) return unauthorized();
    if (!isAdmin && !isOwner) return forbidden();

    return ok({
      bookingNumber: booking.bookingNumber,
      status: booking.status,
      travellers: booking.travellers,
      leadName: booking.leadName,
      leadEmail: booking.leadEmail,
      leadPhone: booking.leadPhone,
      totalAmount: Number(booking.totalAmount),
      currency: "INR",
      referralCode: booking.referralCode,
      expiresAt: booking.expiresAt?.toISOString() ?? null,
      confirmedAt: booking.confirmedAt?.toISOString() ?? null,
      cancelledAt: booking.cancelledAt?.toISOString() ?? null,
      createdAt: booking.createdAt.toISOString(),
      package: booking.package,
      payments: booking.payments.map((p) => ({
        ...p,
        amount: Number(p.amount),
      })),
    });
  } catch (e) {
    console.error("[bookings/[bookingNumber]]", e);
    return serverError();
  }
}
