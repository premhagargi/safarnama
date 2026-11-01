/**
 * PATCH /api/admin/bookings/[bookingNumber]
 *
 * Administrative booking management:
 *   - Cancel booking (automatically restores package seats)
 *   - Confirm booking manually (e.g. wire transfer / VIP comp)
 *   - Correct lead contact info (email/phone typos)
 *
 * Body: {
 *   status?: "CONFIRMED" | "CANCELLED" | "COMPLETED",
 *   leadName?: string,
 *   leadEmail?: string,
 *   leadPhone?: string,
 *   adminNotes?: string
 * }
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, err, notFound, unauthorized, forbidden, serverError } from "@/lib/api";
import { normalizePhoneNumber } from "@/lib/phone";
import type { BookingStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ bookingNumber: string }> }
) {
  try {
    const { bookingNumber } = await params;
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const body = await req.json().catch(() => null);
    if (!body) return err("Request body required");

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const booking = await prisma.booking.findUnique({
      where: { bookingNumber },
      include: { package: true },
    });

    if (!booking) return notFound("Booking not found");

    const now = new Date();
    const currentStatus = booking.status;
    const newStatus: BookingStatus | undefined = body.status;

    let normalizedPhone: string | undefined = undefined;
    if (body.leadPhone) {
      const p = normalizePhoneNumber(body.leadPhone);
      if (!p.isValid) return err("Invalid phone format");
      normalizedPhone = p.normalized;
    }

    // Execute within transaction to guarantee seat ledger consistency
    const updated = await prisma.$transaction(async (tx) => {
      // 1. Handle cancellation: release seats back to available pool
      if (newStatus === "CANCELLED" && currentStatus !== "CANCELLED") {
        if (currentStatus === "CONFIRMED") {
          // Seat was locked — add back to available
          await tx.package.update({
            where: { id: booking.packageId },
            data: { seatsAvailable: { increment: booking.travellers } },
          });
        } else if (currentStatus === "PENDING" || currentStatus === "PAYMENT_INITIATED") {
          // Seat was on hold — release from hold back to available
          await tx.package.update({
            where: { id: booking.packageId },
            data: {
              seatsAvailable: { increment: booking.travellers },
              seatsOnHold: { decrement: booking.travellers },
            },
          });
        }
      }

      // 2. Handle manual confirmation: lock hold
      if (newStatus === "CONFIRMED" && currentStatus !== "CONFIRMED") {
        if (currentStatus === "PENDING" || currentStatus === "PAYMENT_INITIATED") {
          await tx.package.update({
            where: { id: booking.packageId },
            data: { seatsOnHold: { decrement: booking.travellers } },
          });
        }
      }

      return tx.booking.update({
        where: { bookingNumber },
        data: {
          ...(newStatus ? { status: newStatus } : {}),
          ...(newStatus === "CONFIRMED" ? { confirmedAt: now } : {}),
          ...(newStatus === "CANCELLED" ? { cancelledAt: now } : {}),
          ...(body.leadName ? { leadName: body.leadName.trim() } : {}),
          ...(body.leadEmail ? { leadEmail: body.leadEmail.trim().toLowerCase() } : {}),
          ...(normalizedPhone ? { leadPhone: normalizedPhone } : {}),
        },
      });
    });

    return ok({
      bookingNumber: updated.bookingNumber,
      status: updated.status,
      leadName: updated.leadName,
      leadEmail: updated.leadEmail,
      leadPhone: updated.leadPhone,
      totalAmount: Number(updated.totalAmount),
      updatedAt: updated.updatedAt.toISOString(),
      cancelledAt: updated.cancelledAt?.toISOString() ?? null,
      confirmedAt: updated.confirmedAt?.toISOString() ?? null,
    });
  } catch (e) {
    console.error("[admin/bookings/[bookingNumber] PATCH]", e);
    return serverError();
  }
}
