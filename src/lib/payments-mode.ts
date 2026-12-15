/**
 * Online payment switch.
 *
 * Off (the default): "Reserve" creates the booking straight away, with no
 * payment step and no 15-minute hold, so the seats stay reserved until the
 * team marks it paid (CRM, Bookings, "Mark confirmed") or cancels it.
 * On: the Razorpay checkout runs as before. Set NEXT_PUBLIC_PAYMENTS_ENABLED
 * to "true" in Vercel and redeploy to turn it back on.
 */
export const PAYMENTS_ENABLED = process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === "true";

/** A booking reserved without payment: awaiting payment, but with no hold timer. */
export function isReservation(b: { status: string; expiresAt: string | Date | null }): boolean {
  return (b.status === "PENDING" || b.status === "PAYMENT_INITIATED") && !b.expiresAt;
}
