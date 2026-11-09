/**
 * /api/support/tickets
 *
 * POST: Customer raises a support ticket (optionally linked to a bookingNumber).
 * GET: Retrieves tickets for a specific customer email or bookingNumber.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";
import { getAuthFromRequest } from "@/lib/auth";
import { sendTicketConfirmationEmail } from "@/lib/email";
import type { TicketCategory, TicketPriority } from "@prisma/client";

export const dynamic = "force-dynamic";

const VALID_CATEGORIES: TicketCategory[] = [
  "BOOKING_MODIFICATION",
  "TRANSIT_AND_PICKUP",
  "STAY_AND_HOTEL",
  "PAYMENT_AND_INVOICE",
  "CANCELLATION_REFUND",
  "ON_TRIP_EMERGENCY",
  "GENERAL_CONCIERGE",
];

const VALID_PRIORITIES: TicketPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body?.customerEmail || !body?.customerName || !body?.subject || !body?.message) {
      return err("Name, email, subject, and message are required to raise a ticket", 400);
    }

    const email = String(body.customerEmail).trim().toLowerCase();
    const name = String(body.customerName).trim();
    const phone = body.customerPhone ? String(body.customerPhone).trim() : null;
    const subject = String(body.subject).trim();
    const message = String(body.message).trim();
    const rawBooking = body.bookingNumber ? String(body.bookingNumber).trim() : null;
    const category: TicketCategory = VALID_CATEGORIES.includes(body.category)
      ? body.category
      : "GENERAL_CONCIERGE";
    const priority: TicketPriority = VALID_PRIORITIES.includes(body.priority)
      ? body.priority
      : "MEDIUM";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return err("Please provide a valid email address", 400);
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    // Optional user session check
    const auth = getAuthFromRequest(req);
    let userId: string | null = null;
    if (auth?.sub) {
      userId = auth.sub;
    } else {
      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) userId = existingUser.id;
    }

    // Optional booking linkage check
    let bookingId: string | null = null;
    let matchedBookingNumber: string | null = null;

    if (rawBooking) {
      const b = await prisma.booking.findFirst({
        where: {
          OR: [
            { bookingNumber: rawBooking },
            { id: rawBooking },
          ],
        },
        select: { id: true, bookingNumber: true },
      });
      if (b) {
        bookingId = b.id;
        matchedBookingNumber = b.bookingNumber;
      } else {
        matchedBookingNumber = rawBooking;
      }
    }

    // Generate unique human-readable ticket number (e.g. OXD-TK-2026-74912)
    const randomSuffix = Math.floor(10000 + Math.random() * 90000);
    const ticketNumber = `OXD-TK-2026-${randomSuffix}`;

    // Atomically create Ticket and initial customer message
    const ticket = await prisma.ticket.create({
      data: {
        ticketNumber,
        userId: userId || undefined,
        bookingId: bookingId || undefined,
        bookingNumber: matchedBookingNumber,
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
        subject,
        category,
        priority,
        status: "OPEN",
        messages: {
          create: {
            senderRole: "CUSTOMER",
            senderName: name,
            senderEmail: email,
            message,
            isInternalNote: false,
          },
        },
      },
      include: {
        booking: {
          select: {
            bookingNumber: true,
            package: { select: { name: true, destination: true } },
          },
        },
      },
    });

    // Send confirmation email asynchronously
    sendTicketConfirmationEmail({
      to: email,
      name,
      ticketNumber,
      subject,
      category,
      priority,
      bookingNumber: matchedBookingNumber,
      message,
    }).catch((e) => console.warn("[tickets/POST] Confirmation email error:", e));

    return ok({
      ticketNumber: ticket.ticketNumber,
      id: ticket.id,
      status: ticket.status,
      subject: ticket.subject,
      category: ticket.category,
      bookingNumber: ticket.bookingNumber,
      createdAt: ticket.createdAt.toISOString(),
    });
  } catch (e) {
    console.error("[support/tickets POST]", e);
    return serverError();
  }
}

export async function GET(req: NextRequest) {
  try {
    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const sp = req.nextUrl.searchParams;
    const email = sp.get("email")?.trim().toLowerCase();
    const bookingNumber = sp.get("bookingNumber")?.trim();

    const auth = getAuthFromRequest(req);
    let userEmail = email;
    if (!userEmail && auth?.sub) {
      const u = await prisma.user.findUnique({ where: { id: auth.sub }, select: { email: true } });
      if (u?.email) userEmail = u.email;
    }

    if (!userEmail && !bookingNumber) {
      return err("Please specify an email or bookingNumber to query tickets", 400);
    }

    const tickets = await prisma.ticket.findMany({
      where: {
        OR: [
          ...(userEmail ? [{ customerEmail: userEmail }] : []),
          ...(bookingNumber ? [{ bookingNumber }] : []),
        ],
      },
      select: {
        ticketNumber: true,
        subject: true,
        category: true,
        priority: true,
        status: true,
        bookingNumber: true,
        createdAt: true,
        updatedAt: true,
        messages: {
          take: 1,
          orderBy: { createdAt: "desc" },
          where: { isInternalNote: false },
          select: {
            senderRole: true,
            senderName: true,
            message: true,
            createdAt: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    return ok({
      total: tickets.length,
      tickets: tickets.map((t) => ({
        ticketNumber: t.ticketNumber,
        subject: t.subject,
        category: t.category,
        priority: t.priority,
        status: t.status,
        bookingNumber: t.bookingNumber,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
        lastMessage: t.messages[0]
          ? {
              senderRole: t.messages[0].senderRole,
              senderName: t.messages[0].senderName,
              message: t.messages[0].message,
              createdAt: t.messages[0].createdAt.toISOString(),
            }
          : null,
      })),
    });
  } catch (e) {
    console.error("[support/tickets GET]", e);
    return serverError();
  }
}
