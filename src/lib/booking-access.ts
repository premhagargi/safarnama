/**
 * Per-booking access tokens.
 *
 * Why this exists: POST /api/bookings accepts guests (it creates a MEMBER
 * row behind the scenes), but /api/auth/login refuses MEMBER accounts, so a
 * guest had no way to hold a session and could never pay for the booking
 * they had just made.
 *
 * The fix is deliberately narrow. Creating a booking returns a short-lived
 * token that is valid for exactly that one booking number. It is *not* a
 * login: it grants no role, no account, and no access to any other booking
 * — including other bookings made with the same email address. (Signing a
 * guest in as the user behind an email would let anyone who typed someone
 * else's address into the form take over that account's data.)
 *
 * Existing owner/admin cookie auth is unchanged and checked first.
 */
import jwt from "jsonwebtoken";
import type { NextRequest } from "next/server";
import { getAdminAuthFromRequest, getAuthFromRequest, getJwtSecret } from "./auth";

export const BOOKING_TOKEN_HEADER = "x-booking-token";
const TTL = "6h";

export function signBookingToken(bookingNumber: string): string {
  return jwt.sign({ typ: "booking", bk: bookingNumber }, getJwtSecret(), { expiresIn: TTL });
}

export function verifyBookingToken(token: string, bookingNumber: string): boolean {
  try {
    const p = jwt.verify(token, getJwtSecret()) as { typ?: string; bk?: string };
    return p.typ === "booking" && p.bk === bookingNumber;
  } catch {
    return false;
  }
}

/** Owner, admin, or the holder of this booking's own token. */
export function hasBookingAccess(
  req: NextRequest,
  booking: { bookingNumber: string; userId: string }
): boolean {
  // The team opening a guest page from the CRM carries the CRM cookie, not a customer session.
  if (getAdminAuthFromRequest(req)) return true;
  const auth = getAuthFromRequest(req);
  if (auth && auth.sub === booking.userId) return true;
  const token = req.headers.get(BOOKING_TOKEN_HEADER);
  return !!token && verifyBookingToken(token, booking.bookingNumber);
}
