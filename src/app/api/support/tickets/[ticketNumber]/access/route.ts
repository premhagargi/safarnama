/**
 * POST /api/support/tickets/:ticketNumber/access   { email }
 *
 * Opens a ticket for a guest who has its reference and the email it was raised
 * with, and returns that ticket's token. A wrong email and an unknown reference
 * get the same answer, and attempts are rate limited, so this can't be used to
 * find tickets or guess addresses.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ok, err, serverError } from "@/lib/api";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { signTicketToken } from "@/lib/ticket-access";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ ticketNumber: string }> }) {
  try {
    const { ticketNumber: raw } = await params;
    const ticketNumber = decodeURIComponent(raw).trim().toUpperCase().slice(0, 40);
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase().slice(0, 200) : "";
    if (!email) return err("Enter the email you raised the ticket with.", 400, "EMAIL_REQUIRED");

    const limit = checkRateLimit(`ticket-access:${getClientIp(req)}`, 10, 15 * 60_000);
    if (!limit.allowed) {
      return err(`Too many tries. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`, 429, "RATE_LIMITED");
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const ticket = await prisma.ticket.findUnique({ where: { ticketNumber }, select: { ticketNumber: true, customerEmail: true } });
    if (!ticket || ticket.customerEmail.toLowerCase() !== email) {
      return err("That reference and email don't match a ticket. Check both and try again.", 404, "NO_MATCH");
    }
    return ok({ ticketNumber: ticket.ticketNumber, accessToken: signTicketToken(ticket.ticketNumber) });
  } catch (e) {
    console.error("[support/tickets/access POST]", e);
    return serverError();
  }
}
