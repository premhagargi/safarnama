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
import crypto from "crypto";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { signTicketToken } from "@/lib/ticket-access";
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

    const email = String(body.customerEmail).trim().toLowerCase().slice(0, 200);
    const name = String(body.customerName).trim().slice(0, 120);
    const phone = body.customerPhone ? String(body.customerPhone).trim().slice(0, 30) : null;
    const subject = String(body.subject).trim().slice(0, 200);
    const message = String(body.message).trim();
    if (message.length > 5000) return err("Keep the message under 5,000 characters.", 400, "TOO_LONG");
    if (!name || !subject || !message) return err("Name, email, subject, and message are required to raise a ticket", 400);
    const rawBooking = body.bookingNumber ? String(body.bookingNumber).trim().toUpperCase().slice(0, 40) : null;
    const category: TicketCategory = VALID_CATEGORIES.includes(body.category)
      ? body.category
      : "GENERAL_CONCIERGE";
    const priority: TicketPriority = VALID_PRIORITIES.includes(body.priority)
      ? body.priority
      : "MEDIUM";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return err("Please provide a valid email address", 400);
    }

    const limit = checkRateLimit(`ticket-create:${getClientIp(req)}`, 10, 60 * 60_000);
    if (!limit.allowed) {
      return err("You've raised several tickets in a short time. Try again in a little while.", 429, "RATE_LIMITED");
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    // A double tap or a retry after a dropped connection raises one ticket and sends one email.
    return withIdempotency(
      { prisma, scope: "ticket.create", key: readIdempotencyKey(req.headers), body: { email, subject, message, rawBooking } },
      async () => {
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
            where: { bookingNumber: rawBooking },
            select: { id: true, bookingNumber: true, leadEmail: true, userId: true },
          });
          // Link the booking (and so show its details in the thread, and to the team as the guest's own)
          // only when a signed-in guest owns it: their account, or their code-checked email. A typed email
          // proves nothing, so anyone else's booking number stays as plain text.
          const signedInEmail = auth?.sub
            ? (await prisma.user.findUnique({ where: { id: auth.sub }, select: { email: true } }))?.email?.toLowerCase()
            : null;
          if (b && auth?.sub && (b.userId === auth.sub || (signedInEmail && b.leadEmail.toLowerCase() === signedInEmail))) {
            bookingId = b.id;
            matchedBookingNumber = b.bookingNumber;
          } else {
            matchedBookingNumber = rawBooking;
          }
        }

        // Human-readable reference (e.g. OXD-TK-2026-749120). Six random digits, retried on the rare clash.
        let ticketNumber = "";
        for (let attempt = 0; attempt < 5; attempt += 1) {
          const candidate = `OXD-TK-${new Date().getFullYear()}-${crypto.randomInt(100000, 1000000)}`;
          const taken = await prisma.ticket.findUnique({ where: { ticketNumber: candidate }, select: { id: true } });
          if (!taken) {
            ticketNumber = candidate;
            break;
          }
        }
        if (!ticketNumber) return serverError("Couldn't create a ticket reference. Try again.");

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

        return ok(
          {
            ticketNumber: ticket.ticketNumber,
            id: ticket.id,
            status: ticket.status,
            subject: ticket.subject,
            category: ticket.category,
            bookingNumber: ticket.bookingNumber,
            createdAt: ticket.createdAt.toISOString(),
            // Opens this one ticket's thread without signing in.
            accessToken: signTicketToken(ticket.ticketNumber),
          },
          201
        );
      }
    );
  } catch (e) {
    console.error("[support/tickets POST]", e);
    return serverError();
  }
}

export async function GET(req: NextRequest) {
  try {
    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    // A guest's tickets hold their messages and booking details, so listing them needs a session.
    // Guests open one ticket with its reference and email instead (POST .../access).
    const auth = getAuthFromRequest(req);
    if (!auth?.sub) return err("Sign in to see all your tickets, or open one with its reference and email.", 401, "SIGN_IN_REQUIRED");
    const user = await prisma.user.findUnique({ where: { id: auth.sub }, select: { id: true, email: true } });
    if (!user) return err("Your session has ended. Sign in again.", 401, "SIGN_IN_REQUIRED");

    const tickets = await prisma.ticket.findMany({
      where: { OR: [{ userId: user.id }, { customerEmail: { equals: user.email, mode: "insensitive" } }] },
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
