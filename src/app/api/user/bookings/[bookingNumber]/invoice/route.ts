/**
 * GET /api/user/bookings/:bookingNumber/invoice
 *
 * The signed-in customer's invoice for one of their bookings. Issued (and
 * numbered) the first time money has been received; 409 NOT_PAID before that.
 */
import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { err, ok, serverError, unauthorized } from "@/lib/api";
import { getOrIssueInvoice, invoiceBookingSelect } from "@/lib/invoice/issue";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ bookingNumber: string }> }) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const { bookingNumber: raw } = await params;
    const bookingNumber = decodeURIComponent(raw).trim();
    if (!/^[A-Z0-9-]{4,40}$/i.test(bookingNumber)) return err("Booking not found", 404, "NOT_FOUND");

    const user = await prisma.user.findUnique({ where: { id: auth.sub }, select: { id: true, email: true, phone: true } });
    if (!user) return unauthorized("User not found");

    // The same bookings the account's trip list shows.
    const owner: Prisma.BookingWhereInput[] = [{ userId: user.id }];
    if (user.phone) owner.push({ leadPhone: user.phone });
    if (user.email) owner.push({ leadEmail: user.email.toLowerCase() });

    const booking = await prisma.booking.findFirst({
      where: { bookingNumber, OR: owner },
      select: invoiceBookingSelect,
    });
    if (!booking) return err("Booking not found", 404, "NOT_FOUND");

    const view = await getOrIssueInvoice(prisma, booking);
    if (!view) return err("The invoice appears once your payment is received.", 409, "NOT_PAID");
    return ok(view);
  } catch (e) {
    console.error("[user/bookings/invoice GET]", e);
    return serverError();
  }
}
