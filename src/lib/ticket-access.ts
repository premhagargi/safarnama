/**
 * Who may read or act on a support ticket from the public site.
 *
 * A ticket holds the guest's messages, booking and refund details, so its
 * reference alone (printed in emails, easy to guess) is not enough. Access is:
 *  1. an admin session, or a signed-in guest whose account or email owns it;
 *  2. the ticket's own token, which travels in the links we email and is
 *     returned when the ticket is raised; or
 *  3. the reference plus the email it was raised with (POST .../access),
 *     which hands out that token.
 * A token opens exactly one ticket. It is not a login.
 */
import jwt from "jsonwebtoken";
import type { NextRequest } from "next/server";
import type { PrismaClient } from "@prisma/client";
import { getAdminAuthFromRequest, getAuthFromRequest, getJwtSecret } from "./auth";

export const TICKET_TOKEN_HEADER = "x-ticket-token";
/** Long enough that a link in an old email still opens the thread. */
const TTL = "180d";

export function signTicketToken(ticketNumber: string): string {
  return jwt.sign({ typ: "ticket", tk: ticketNumber }, getJwtSecret(), { expiresIn: TTL });
}

export function verifyTicketToken(token: string, ticketNumber: string): boolean {
  try {
    const p = jwt.verify(token, getJwtSecret()) as { typ?: string; tk?: string };
    return p.typ === "ticket" && p.tk === ticketNumber;
  } catch {
    return false;
  }
}

export type TicketOwner = { ticketNumber: string; userId: string | null; customerEmail: string };
export type TicketAccess = { ok: true; asAdmin: boolean } | { ok: false; signedIn: boolean };

export async function checkTicketAccess(
  req: NextRequest,
  prisma: PrismaClient,
  ticket: TicketOwner
): Promise<TicketAccess> {
  const token = req.headers.get(TICKET_TOKEN_HEADER);
  if (token && verifyTicketToken(token, ticket.ticketNumber)) return { ok: true, asAdmin: false };

  const team = getAdminAuthFromRequest(req);
  if (team) {
    const member = await prisma.user.findUnique({ where: { id: team.sub }, select: { role: true } });
    if (member && (member.role === "ADMIN" || member.role === "SUPER_ADMIN")) return { ok: true, asAdmin: true };
  }

  const auth = getAuthFromRequest(req);
  if (!auth) return { ok: false, signedIn: false };
  if (ticket.userId && auth.sub === ticket.userId) return { ok: true, asAdmin: false };

  const user = await prisma.user.findUnique({ where: { id: auth.sub }, select: { email: true, role: true } });
  if (!user) return { ok: false, signedIn: false };
  if (user.email.toLowerCase() === ticket.customerEmail.toLowerCase()) return { ok: true, asAdmin: false };
  return { ok: false, signedIn: true };
}

/** Link to a ticket's thread that opens without signing in. */
export function ticketTrackerPath(ticketNumber: string): string {
  return `/support/${encodeURIComponent(ticketNumber)}?t=${encodeURIComponent(signTicketToken(ticketNumber))}`;
}

export const TICKET_LOCKED_MESSAGE = "Confirm the email you raised this ticket with to open it.";
