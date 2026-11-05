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
import { getAuthFromRequest } from "@/lib/auth";
import { ok, unauthorized, forbidden, serverError } from "@/lib/api";
import type { BookingStatus } from "@prisma/client";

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
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const isSuperAdmin = auth.role === "SUPER_ADMIN";

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, parseInt(sp.get("page") ?? "1"));
    const limit = Math.min(100, Math.max(1, parseInt(sp.get("limit") ?? "50")));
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

    return ok({
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      bookings: bookings.map((b) => ({
        ...b,
        totalAmount: Number(b.totalAmount),
      })),
    });
  } catch (e) {
    console.error("[admin/bookings]", e);
    return serverError();
  }
}
