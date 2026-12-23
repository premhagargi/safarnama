/**
 * GET  Where this booking's documents stand. Numbers are never included.
 * POST Email the guest their upload link (and start reminders for this booking).
 */
import { NextRequest } from "next/server";
import { publicErrorMessage, requireAdmin } from "@/lib/admin/guard";
import { err, notFound, ok, serverError } from "@/lib/api";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { emailConfigured } from "@/lib/email";
import { piiReady } from "@/lib/pii";
import { docsUrl } from "@/lib/documents/link";
import { sendDocumentLink } from "@/lib/documents/requests";
import { canCollect, findDocBooking, logAccess, tripOf } from "@/lib/documents/service";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ bookingNumber: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  try {
    const { prisma } = guard;
    const booking = await findDocBooking(prisma, (await params).bookingNumber);
    if (!booking) return notFound("Booking");
    const trip = tripOf(booking);
    const open = canCollect(booking);
    const [docs, request, log] = await Promise.all([
      prisma.travellerDocument.findMany({
        where: { bookingId: booking.id },
        orderBy: { travellerIndex: "asc" },
        select: { id: true, travellerIndex: true, docType: true, last4: true, expiresOn: true, status: true, note: true, deleteAfter: true, purgedAt: true },
      }),
      prisma.documentRequest.findUnique({ where: { bookingId: booking.id } }),
      prisma.documentAccessLog.findMany({ where: { bookingId: booking.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    ]);
    return ok({
      travellers: booking.travellers,
      passport: trip.passportOnly,
      needed: trip.passportOnly || request !== null,
      open,
      keyReady: piiReady(),
      emailReady: emailConfigured(),
      url: open && piiReady() ? docsUrl(booking.bookingNumber, trip.dates!.start) : null,
      lastSentAt: request?.lastSentAt ?? null,
      lastOpened: (() => {
        const opened = log.find((l) => l.action === "REVEAL" || l.action === "FILE");
        return opened ? { by: opened.adminEmail, at: opened.createdAt } : null;
      })(),
      // Who did what with these documents, newest first. Never the details themselves.
      history: log.map((l) => ({ action: l.action, by: l.adminEmail, traveller: docs.find((d) => d.id === l.documentId)?.travellerIndex ?? null, at: l.createdAt })),
      documents: docs,
    });
  } catch (e) {
    console.error("[admin/booking/documents:GET]", e);
    return serverError(publicErrorMessage(e, "Couldn't load the documents"));
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  try {
    const { prisma, admin } = guard;
    const booking = await findDocBooking(prisma, (await params).bookingNumber);
    if (!booking) return notFound("Booking");
    if (!piiReady()) return err("Set PII_KEY on the server before collecting documents.", 503, "NOT_READY");
    if (!canCollect(booking)) return err("Documents can be collected for a confirmed booking, until the trip leaves.", 409, "CLOSED");
    if (!emailConfigured()) return err("Site email isn't set up. Copy the link and send it yourself.", 503, "NO_EMAIL");

    return await withIdempotency(
      { prisma, scope: "documents.request", key: readIdempotencyKey(req.headers), userId: admin.id, body: { bookingId: booking.id } },
      async () => {
        const before = await prisma.documentRequest.findUnique({ where: { bookingId: booking.id } });
        if (!(await sendDocumentLink(prisma, booking, before?.lastSentAt != null))) return err("The email didn't go out.", 502, "SEND_FAILED");
        await prisma.documentRequest.upsert({
          where: { bookingId: booking.id },
          create: { bookingId: booking.id, lastSentAt: new Date() },
          update: { lastSentAt: new Date() },
        });
        await logAccess(prisma, { action: "REQUEST", bookingId: booking.id, adminId: admin.id, adminEmail: admin.email });
        return ok({ sent: true });
      }
    );
  } catch (e) {
    console.error("[admin/booking/documents:POST]", e);
    return serverError(publicErrorMessage(e, "That didn't go through"));
  }
}
