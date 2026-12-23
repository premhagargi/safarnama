/** GET /api/documents/mine?booking=…   The upload link for your own booking, when it needs documents. */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { err, ok, serverError } from "@/lib/api";
import { hasBookingAccess } from "@/lib/booking-access";
import { piiReady } from "@/lib/pii";
import { docsUrl } from "@/lib/documents/link";
import { canCollect, findDocBooking, tripOf } from "@/lib/documents/service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");
    const booking = await findDocBooking(prisma, req.nextUrl.searchParams.get("booking") ?? "");
    if (!booking || !hasBookingAccess(req, booking)) return err("Not found", 404);
    if (!piiReady() || !canCollect(booking)) return ok({ needed: null });
    const asked = await prisma.documentRequest.findUnique({ where: { bookingId: booking.id } });
    const trip = tripOf(booking);
    if (!trip.passportOnly && !asked) return ok({ needed: null });
    const sent = await prisma.travellerDocument.count({ where: { bookingId: booking.id, purgedAt: null, status: { not: "REJECTED" } } });
    return ok({ needed: { url: new URL(docsUrl(booking.bookingNumber, trip.dates!.start)).pathname, sent, travellers: booking.travellers, passport: trip.passportOnly } });
  } catch (e) {
    console.error("[documents/mine]", e);
    return serverError();
  }
}
