/**
 * Booking status rules shared by the API and the admin UI.
 *
 * Seat invariant: a booking holds `travellers` seats out of its package's
 * `seatsAvailable` exactly while its status is in SEAT_HOLDING_STATUSES.
 * Moving out of that set must release the seats once (see seat-ledger.ts).
 */
import type { BookingStatus } from "@prisma/client";

export const SEAT_HOLDING_STATUSES = [
  "PENDING",
  "PAYMENT_INITIATED",
  "CONFIRMED",
  "REFUND_PENDING",
] as const satisfies readonly BookingStatus[];

/** Statuses whose seats are still also counted in `seatsOnHold` (awaiting payment). */
export const PAYMENT_HOLD_STATUSES = [
  "PENDING",
  "PAYMENT_INITIATED",
] as const satisfies readonly BookingStatus[];

export function holdsSeats(status: BookingStatus): boolean {
  return (SEAT_HOLDING_STATUSES as readonly BookingStatus[]).includes(status);
}

export function isAwaitingPayment(status: BookingStatus): boolean {
  return (PAYMENT_HOLD_STATUSES as readonly BookingStatus[]).includes(status);
}

/**
 * Status changes an admin may make by hand from the CRM.
 * Refund-driven statuses (REFUND_PENDING, REFUNDED) are set by the refund
 * flow only, and released bookings are never re-opened, because their seats
 * may already be sold to someone else.
 */
export const ADMIN_BOOKING_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  PAYMENT_INITIATED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["COMPLETED", "CANCELLED"],
  // A full refund is with the bank: the refund flow ends the booking once it's
  // paid out, or cancels it and returns its seats if the bank fails it.
  REFUND_PENDING: [],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: [],
  REFUNDED: [],
};

export function canAdminTransition(from: BookingStatus, to: BookingStatus): boolean {
  return ADMIN_BOOKING_TRANSITIONS[from]?.includes(to) ?? false;
}
