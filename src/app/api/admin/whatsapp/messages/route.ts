/**
 * GET /api/admin/whatsapp/messages
 *   ?bookingNumber=  ?ticketNumber=  ?q= (either number)  ?status=  ?kind=  ?page=  ?limit=
 * Newest first. Phone numbers come back masked.
 */
import { NextRequest } from "next/server";
import type { Prisma, WhatsAppKind, WhatsAppStatus } from "@prisma/client";
import { requireAdmin, pageMeta, parsePagination, pickEnum, publicErrorMessage } from "@/lib/admin/guard";
import { ok, serverError } from "@/lib/api";
import { toMessageView } from "@/lib/whatsapp/view";

export const dynamic = "force-dynamic";

const STATUSES: readonly WhatsAppStatus[] = ["QUEUED", "SENT", "DELIVERED", "READ", "FAILED", "SKIPPED"];
const KINDS: readonly WhatsAppKind[] = ["BOOKING_CONFIRMED", "PAYMENT_REMINDER", "TICKET_REPLY", "TICKET_CLOSED", "TEST"];

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  const sp = req.nextUrl.searchParams;
  const { page, limit, skip } = parsePagination(sp, { limit: 20, maxLimit: 100 });

  try {
    const where: Prisma.WhatsAppMessageWhereInput = {};
    const bookingNumber = sp.get("bookingNumber");
    const ticketNumber = sp.get("ticketNumber");
    if (bookingNumber) {
      const b = await prisma.booking.findUnique({ where: { bookingNumber }, select: { id: true } });
      where.bookingId = b?.id ?? "__none__";
    }
    if (ticketNumber) {
      const t = await prisma.ticket.findUnique({ where: { ticketNumber }, select: { id: true } });
      where.ticketId = t?.id ?? "__none__";
    }
    const q = (sp.get("q") ?? "").trim().toUpperCase();
    if (q) {
      const [b, t] = await Promise.all([
        prisma.booking.findUnique({ where: { bookingNumber: q }, select: { id: true } }),
        prisma.ticket.findUnique({ where: { ticketNumber: q }, select: { id: true } }),
      ]);
      where.OR = [{ bookingId: b?.id ?? "__none__" }, { ticketId: t?.id ?? "__none__" }];
    }
    const statusParam = sp.get("status");
    const status = pickEnum(statusParam === "DELIVERED_OR_READ" ? null : statusParam, STATUSES);
    if (statusParam === "DELIVERED_OR_READ") where.status = { in: ["DELIVERED", "READ"] };
    const kind = pickEnum(sp.get("kind"), KINDS);
    if (status) where.status = status;
    if (kind) where.kind = kind;

    const [total, rows] = await prisma.$transaction([
      prisma.whatsAppMessage.count({ where }),
      prisma.whatsAppMessage.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip, take: limit }),
    ]);

    const bookingIds = [...new Set(rows.map((r) => r.bookingId).filter(Boolean))] as string[];
    const ticketIds = [...new Set(rows.map((r) => r.ticketId).filter(Boolean))] as string[];
    const [bookings, tickets] = await Promise.all([
      bookingIds.length
        ? prisma.booking.findMany({ where: { id: { in: bookingIds } }, select: { id: true, bookingNumber: true } })
        : [],
      ticketIds.length
        ? prisma.ticket.findMany({ where: { id: { in: ticketIds } }, select: { id: true, ticketNumber: true } })
        : [],
    ]);
    const bn = new Map(bookings.map((b) => [b.id, b.bookingNumber]));
    const tn = new Map(tickets.map((t) => [t.id, t.ticketNumber]));

    return ok({
      messages: rows.map((r) =>
        toMessageView(r, {
          bookingNumber: r.bookingId ? bn.get(r.bookingId) : null,
          ticketNumber: r.ticketId ? tn.get(r.ticketId) : null,
        })
      ),
      pagination: pageMeta(total, page, limit),
    });
  } catch (e) {
    console.error("[admin/whatsapp/messages GET]", e);
    return serverError(publicErrorMessage(e, "Couldn't load WhatsApp messages."));
  }
}
