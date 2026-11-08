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

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ bookingNumber: string }> }
) {
  try {
    const { bookingNumber } = await params;
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const booking = await prisma.booking.findUnique({
      where: { bookingNumber },
      include: {
        package: true,
        payments: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!booking) return notFound("Booking not found");

    // Look up linked compliance manifest inquiry
    const inquiry = await prisma.inquiry.findFirst({
      where: {
        OR: [
          { subject: bookingNumber },
          { phone: booking.leadPhone, kind: "TRIP" },
        ],
      },
      orderBy: { createdAt: "desc" },
    });

    const payload = (inquiry?.payload as Record<string, unknown>) || {};

    return ok({
      booking: {
        id: booking.id,
        bookingNumber: booking.bookingNumber,
        status: booking.status,
        travellers: booking.travellers,
        leadName: booking.leadName,
        leadEmail: booking.leadEmail,
        leadPhone: booking.leadPhone,
        totalAmount: Number(booking.totalAmount),
        referralCode: booking.referralCode,
        createdAt: booking.createdAt.toISOString(),
        confirmedAt: booking.confirmedAt?.toISOString() ?? null,
        cancelledAt: booking.cancelledAt?.toISOString() ?? null,
        expiresAt: booking.expiresAt?.toISOString() ?? null,
        package: {
          id: booking.package.id,
          slug: booking.package.slug,
          name: booking.package.name,
          destination: booking.package.destination,
          durationDays: booking.package.durationDays,
          durationNights: booking.package.durationNights,
          priceFrom: Number(booking.package.priceFrom),
          seatsAvailable: booking.package.seatsAvailable,
          seatsTotal: booking.package.seatsTotal,
        },
        payments: booking.payments.map((p) => ({
          id: p.id,
          amount: Number(p.amount),
          currency: p.currency,
          status: p.status,
          gatewayPaymentId: p.gatewayPaymentId,
          gatewayOrderId: p.gatewayOrderId,
          paymentMethod: p.paymentMethod,
          failureReason: p.failureReason,
          createdAt: p.createdAt.toISOString(),
        })),
        manifest: (payload.manifest as unknown[]) || [],
        emergencyContact: (payload.emergencyContact as Record<string, unknown>) || null,
        dietary: (payload.dietary as string) || null,
        roomPreference: (payload.roomPreference as string) || "twin",
        gstin: (payload.gstin as string) || null,
        companyName: (payload.companyName as string) || null,
        paymentChoice: (payload.paymentChoice as string) || "full",
        payableAmount: (payload.payableAmount as number) || Number(booking.totalAmount),
        adminNotes: inquiry?.adminNotes || null,
        inquiryId: inquiry?.id || null,
      },
    });
  } catch (e) {
    console.error("[admin/bookings/[bookingNumber] GET]", e);
    return serverError();
  }
}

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

      // 3. Update staff notes if provided
      if (typeof body.adminNotes === "string") {
        const linkedInquiry = await tx.inquiry.findFirst({
          where: {
            OR: [
              { subject: bookingNumber },
              { phone: booking.leadPhone, kind: "TRIP" },
            ],
          },
        });
        if (linkedInquiry) {
          await tx.inquiry.update({
            where: { id: linkedInquiry.id },
            data: { adminNotes: body.adminNotes.slice(0, 2000) },
          });
        } else {
          await tx.inquiry.create({
            data: {
              kind: "TRIP",
              name: booking.leadName,
              email: booking.leadEmail,
              phone: booking.leadPhone,
              subject: bookingNumber,
              status: "CONTACTED",
              adminNotes: body.adminNotes.slice(0, 2000),
            },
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
    }, {
      maxWait: 10000,
      timeout: 25000,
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

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ bookingNumber: string }> }
) {
  try {
    const { bookingNumber } = await params;
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const booking = await prisma.booking.findUnique({
      where: { bookingNumber },
      include: { package: true },
    });

    if (!booking) return notFound("Booking not found");

    const now = new Date();
    const currentStatus = booking.status;

    if (currentStatus === "CANCELLED") {
      return ok({
        success: true,
        bookingNumber: booking.bookingNumber,
        status: "CANCELLED",
        cancelledAt: booking.cancelledAt?.toISOString() ?? now.toISOString(),
      });
    }

    const updated = await prisma.$transaction(
      async (tx) => {
        if (currentStatus === "CONFIRMED") {
          await tx.package.update({
            where: { id: booking.packageId },
            data: { seatsAvailable: { increment: booking.travellers } },
          });
        } else if (currentStatus === "PENDING" || currentStatus === "PAYMENT_INITIATED") {
          await tx.package.update({
            where: { id: booking.packageId },
            data: {
              seatsAvailable: { increment: booking.travellers },
              seatsOnHold: { decrement: booking.travellers },
            },
          });
        }

        return tx.booking.update({
          where: { bookingNumber },
          data: {
            status: "CANCELLED",
            cancelledAt: now,
          },
        });
      },
      {
        maxWait: 10000,
        timeout: 25000,
      }
    );

    return ok({
      success: true,
      bookingNumber: updated.bookingNumber,
      status: updated.status,
      cancelledAt: updated.cancelledAt?.toISOString() ?? now.toISOString(),
    });
  } catch (e) {
    console.error("[admin/bookings/[bookingNumber] DELETE]", e);
    return serverError();
  }
}
