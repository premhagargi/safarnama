/**
 * Online payment switch.
 *
 * Off (the default): demo checkout. "Pay" saves the booking, records a payment
 * and confirms it straight away through /api/payments/demo, and refunds of
 * those payments complete at once. Everything lands in the database and the
 * CRM as it would live; no money moves and Razorpay is never called.
 * On: the Razorpay checkout runs as before. Set NEXT_PUBLIC_PAYMENTS_ENABLED
 * to "true" in Vercel and redeploy to turn it on.
 */
export const PAYMENTS_ENABLED = process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === "true";

/** How long a booking reserved without payment keeps its seats (Prem, 30 Dec 2026). */
export const RESERVATION_HOURS = 48;

/** A booking reserved without payment: awaiting payment, with no gateway hold timer. Its seats go back after RESERVATION_HOURS. */
export function isReservation(b: { status: string; expiresAt: string | Date | null }): boolean {
  return (b.status === "PENDING" || b.status === "PAYMENT_INITIATED") && !b.expiresAt;
}
