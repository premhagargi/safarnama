/**
 * GET /api/admin/bookings
 *
 * All bookings — SUPER_ADMIN only.
 * ADMINs see only confirmed/pending bookings (no payment details).
 *
 * Query params:
 *   page, limit, status, packageSlug, q (search name/email)
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { releaseLapsedHolds } from "@/lib/seat-ledger";
import { requireAdmin, parsePagination } from "@/lib/admin/guard";
import { ok, serverError } from "@/lib/api";
import type { BookingStatus } from "@prisma/client";
import { packageLabel } from "@/lib/departure-label";

export const dynamic = "force-dynamic";

const VALID_BOOKING_STATUSES: BookingStatus[] = [
  "PENDING",
  "PAYMENT_INITIATED",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
  "REFUNDED",
  "EXPIRED",
];

export async function GET(req: NextRequest) {
  try {
    const guard = await requireAdmin(req);
    if (!guard.ok) return guard.response;
    const auth = { sub: guard.admin.id, role: guard.admin.role };

    const isSuperAdmin = auth.role === "SUPER_ADMIN";

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    // Lapsed holds show as Expired with their seats returned, not as stale Pending rows.
    await releaseLapsedHolds(prisma);
    const sp = req.nextUrl.searchParams;
    // Bad or missing numbers fall back to defaults instead of turning into NaN.
    const { page, limit } = parsePagination(sp, { limit: 50, maxLimit: 100 });
    const rawStatus = (sp.get("status") || "").replace(/\/+$/, "").trim().toUpperCase() as BookingStatus;
    const status = VALID_BOOKING_STATUSES.includes(rawStatus) ? rawStatus : null;
    const packageSlug = sp.get("packageSlug") ?? undefined;
    const q = sp.get("q")?.trim();

    const where = {
      ...(status ? { status } : {}),
      ...(packageSlug ? { package: { slug: packageSlug } } : {}),
      ...(q
        ? {
            OR: [
              { leadName: { contains: q, mode: "insensitive" as const } },
              { leadEmail: { contains: q, mode: "insensitive" as const } },
              { bookingNumber: { contains: q } },
            ],
          }
        : {}),
    };

    const [total, bookings] = await Promise.all([
      prisma.booking.count({ where }),
      prisma.booking.findMany({
        where,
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
          confirmedAt: true,
          createdAt: true,
          package: { select: { slug: true, name: true, destination: true } },
          // Only super admins see payment details
          ...(isSuperAdmin
            ? {
                payments: {
                  select: {
                    status: true,
                    amount: true,
                    paymentMethod: true,
                    gatewayPaymentId: true,
                    gatewayOrderId: true,
                  },
                  take: 1,
                  orderBy: { createdAt: "desc" as const },
                },
              }
            : {}),
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const mappedBookings = bookings.map((b) => {
      const primaryPayment = (b as any).payments?.[0];
      return {
        id: b.id || b.bookingNumber,
        bookingNumber: b.bookingNumber,
        guestName: b.leadName,
        guestEmail: b.leadEmail,
        guestPhone: b.leadPhone,
        leadName: b.leadName,
        leadEmail: b.leadEmail,
        leadPhone: b.leadPhone,
        circuitSlug: b.package?.slug ?? "—",
        packageName: packageLabel(b.package),
        pax: b.travellers,
        travellers: b.travellers,
        totalAmountInr: Number(b.totalAmount),
        totalAmount: Number(b.totalAmount),
        discountInr: 0,
        status: b.status,
        paymentId: primaryPayment?.gatewayPaymentId ?? null,
        orderId: primaryPayment?.gatewayOrderId ?? null,
        paymentMethod: primaryPayment?.paymentMethod ?? null,
        createdAt: b.createdAt instanceof Date ? b.createdAt.toISOString() : String(b.createdAt),
        confirmedAt: b.confirmedAt instanceof Date ? b.confirmedAt.toISOString() : b.confirmedAt ? String(b.confirmedAt) : null,
        referralCode: b.referralCode ?? null,
        package: b.package ? { ...b.package, name: packageLabel(b.package) } : null,
        payments: (b as any).payments ?? [],
      };
    });

    return ok({
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      bookings: mappedBookings,
      items: mappedBookings,
    });
  } catch (e) {
    console.error("[admin/bookings]", e);
    return serverError();
  }
}
