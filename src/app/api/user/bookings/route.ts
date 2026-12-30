/**
 * GET /api/user/bookings
 *
 * Returns all bookings for the authenticated customer.
 * Populates package, payments, refunds, and passenger manifest.
 */
import { NextRequest } from "next/server";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { ok, unauthorized, serverError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const user = await prisma.user.findUnique({
      where: { id: auth.sub },
      select: { id: true, email: true, phone: true },
    });

    if (!user) return unauthorized("User not found");

    // Bookings belong to the account, or to its email (proven by the sign-in code). Never to its phone:
    // a phone on an account is typed in, not checked, so matching on it would show a stranger's trips.
    const conditions: any[] = [{ userId: user.id }];
    if (user.email) conditions.push({ leadEmail: user.email.toLowerCase() });

    const bookings = await prisma.booking.findMany({
      where: {
        OR: conditions,
      },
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
            priceFrom: true,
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
        },
        refunds: {
          select: {
            id: true,
            refundNumber: true,
            amount: true,
            status: true,
            arn: true,
            gatewayRefundId: true,
            createdAt: true,
            processedAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Fetch linked compliance manifest details from Inquiry for each booking
    const bookingNumbers = bookings.map((b) => b.bookingNumber);
    const inquiries = await prisma.inquiry.findMany({
      where: {
        subject: { in: bookingNumbers },
        kind: "TRIP",
      },
      select: {
        subject: true,
        payload: true,
      },
    });

    const inquiryMap = new Map<string, any>();
    inquiries.forEach((inq) => {
      if (inq.subject && inq.payload) {
        inquiryMap.set(inq.subject, inq.payload);
      }
    });

    // Each trip's host, for the "In an emergency" card. Before the hosts table
    // exists (docs/db/2026-12-30-add-suppliers.sql) there are simply none.
    const departureIds = [...new Set(bookings.map((b) => b.package?.slug.split("--").slice(0, 2).join("--")).filter((s): s is string => !!s))];
    const hosts = await prisma.departureHost
      .findMany({ where: { departureId: { in: departureIds } }, select: { departureId: true, hostName: true, hostPhone: true } })
      .catch(() => []);
    const hostOf = new Map(hosts.map((h) => [h.departureId, { name: h.hostName, phone: h.hostPhone }]));
    // Split bookings: whether there are shares, so the trip page asks for the right payment.
    let splitTable = true;
    const shareRows = await prisma.paymentShare
      .findMany({ where: { bookingId: { in: bookings.map((b) => b.id) } }, select: { bookingId: true, paidAt: true, position: true } })
      .catch(() => {
        splitTable = false;
        return [];
      });
    const splitOf = new Map<string, { shares: number; unpaid: number; leadPaid: boolean }>();
    for (const r of shareRows) {
      const s = splitOf.get(r.bookingId) ?? { shares: 0, unpaid: 0, leadPaid: false };
      s.shares += 1;
      if (!r.paidAt) s.unpaid += 1;
      if (r.position === 1 && r.paidAt) s.leadPaid = true;
      splitOf.set(r.bookingId, s);
    }

    const enriched = bookings.map((b) => {
      const payload = inquiryMap.get(b.bookingNumber) || {};
      const manifest = Array.isArray(payload.manifest) ? payload.manifest : [];

      return {
        id: b.id,
        bookingNumber: b.bookingNumber,
        status: b.status,
        travellers: b.travellers,
        leadName: b.leadName,
        leadEmail: b.leadEmail,
        leadPhone: b.leadPhone,
        totalAmount: Number(b.totalAmount),
        currency: "INR",
        referralCode: b.referralCode,
        expiresAt: b.expiresAt?.toISOString() ?? null,
        confirmedAt: b.confirmedAt?.toISOString() ?? null,
        cancelledAt: b.cancelledAt?.toISOString() ?? null,
        createdAt: b.createdAt.toISOString(),
        package: b.package
          ? {
              ...b.package,
              priceFrom: Number(b.package.priceFrom),
            }
          : null,
        payments: b.payments.map((p) => ({
          ...p,
          amount: Number(p.amount),
          createdAt: p.createdAt.toISOString(),
        })),
        // What the guest has paid and had back, across every payment and refund.
        paidAmount: b.payments
          .filter((p) => ["CAPTURED", "PARTIAL_REFUND", "REFUNDED"].includes(p.status))
          .reduce((sum, p) => sum + Number(p.amount), 0),
        refundedAmount: b.refunds.filter((r) => r.status === "PROCESSED").reduce((sum, r) => sum + Number(r.amount), 0),
        pendingRefundAmount: b.refunds.filter((r) => r.status === "PENDING").reduce((sum, r) => sum + Number(r.amount), 0),
        latestRefund: b.refunds[0]
          ? {
              id: b.refunds[0].id,
              refundNumber: b.refunds[0].refundNumber,
              amount: Number(b.refunds[0].amount),
              status: b.refunds[0].status,
              // A demo refund moved no money, so it has no bank reference to show.
              arn: b.refunds[0].gatewayRefundId?.startsWith("rfnd_demo_") ? null : b.refunds[0].arn,
              createdAt: b.refunds[0].createdAt.toISOString(),
              processedAt: b.refunds[0].processedAt?.toISOString() ?? null,
            }
          : null,
        manifest,
        roomPreference: payload.roomPreference || "twin",
        dietary: payload.dietary || "Standard",
        emergencyContact: payload.emergencyContact || null,
        photoConsent: payload.photoConsent === true,
        split: splitOf.get(b.id) ?? null,
        canSplit: splitTable && b.travellers >= 2,
        host: hostOf.get(b.package?.slug.split("--").slice(0, 2).join("--") ?? "") ?? null,
        gstin: payload.gstin || null,
        companyName: payload.companyName || null,
        paymentChoice: payload.paymentChoice || "full",
        payableAmount: payload.payableAmount || Number(b.totalAmount),
      };
    });

    return ok({
      bookings: enriched,
      total: enriched.length,
    });
  } catch (e) {
    console.error("[user/bookings]", e);
    return serverError();
  }
}
