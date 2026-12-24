/** GET /api/documents/mine?booking=…   The upload link for your own booking, when it needs documents. */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { err, ok, serverError } from "@/lib/api";
import { getAuthFromRequest } from "@/lib/auth";
import { hasBookingAccess } from "@/lib/booking-access";
import { piiReady } from "@/lib/pii";
import { uploadWindow } from "@/lib/documents/window";
import { docsUrl } from "@/lib/documents/link";
import { canCollect, findDocBooking, isBookingOwner, tripOf } from "@/lib/documents/service";
import { visaReady, visaRuleOf } from "@/lib/visas/service";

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
    const docs = await prisma.travellerDocument.findMany({ where: { bookingId: booking.id, purgedAt: null }, select: { travellerIndex: true, status: true, note: true } });
    const good = docs.filter((d) => d.status !== "REJECTED");
    const rule = visaRuleOf(booking);
    const visas = rule && rule.route !== "NONE"
      ? await prisma.travellerVisa.findMany({ where: { bookingId: booking.id, purgedAt: null }, select: { travellerIndex: true, status: true, note: true } }).catch(() => [])
      : [];
    // Ready: this traveller's passport is in, and their visa needs nothing more.
    const ready = Array.from({ length: booking.travellers }, (_, i) => i).filter(
      (i) => good.some((d) => d.travellerIndex === i) && visaReady(rule, visas.find((v) => v.travellerIndex === i))
    ).length;
    // Sent: everything the guest has to do for this traveller is done, even if we're still checking or applying.
    const fromGuest = Array.from({ length: booking.travellers }, (_, i) => i).filter((i) => {
      if (!good.some((d) => d.travellerIndex === i)) return false;
      if (!rule || rule.route === "NONE") return true;
      const st = visas.find((v) => v.travellerIndex === i)?.status;
      return !!st && st !== "NOT_STARTED" && st !== "REJECTED";
    }).length;
    // Why something was sent back is for the account that booked, as on the documents page itself.
    const owner = isBookingOwner(booking, getAuthFromRequest(req));
    const win = await uploadWindow(prisma, booking);
    const why = (row?: { status: string; note: string | null }) => (owner && row?.status === "REJECTED" ? row.note : null);
    return ok({
      needed: {
        url: new URL(docsUrl(booking.bookingNumber, trip.dates!.start)).pathname,
        sent: ready,
        fromGuest,
        travellers: booking.travellers,
        passport: trip.passportOnly,
        visa: !!rule && rule.route !== "NONE",
        window: { state: win.state, closesAt: win.closesAt.toISOString() },
        // Where each traveller stands, in the order they were booked. States only, never what a document says.
        people: Array.from({ length: booking.travellers }, (_, i) => ({
          doc: docs.find((d) => d.travellerIndex === i)?.status ?? "NONE",
          visa: rule && rule.route !== "NONE" ? (visas.find((v) => v.travellerIndex === i)?.status ?? "NOT_STARTED") : null,
          docNote: why(docs.find((d) => d.travellerIndex === i)),
          visaNote: why(visas.find((v) => v.travellerIndex === i)),
        })),
      },
    });
  } catch (e) {
    console.error("[documents/mine]", e);
    return serverError();
  }
}
