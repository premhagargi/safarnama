import type { CameFrom } from "@/lib/attribution";
import type { BookingStatus } from "@prisma/client";

/** Row from GET /api/admin/bookings. Payment ids are null for non-super-admins. */
export type BookingListItem = {
  id: string;
  bookingNumber: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  circuitSlug: string;
  packageName: string;
  pax: number;
  totalAmountInr: number;
  status: BookingStatus;
  paymentId: string | null;
  orderId: string | null;
  paymentMethod: string | null;
  createdAt: string;
  confirmedAt: string | null;
  referralCode: string | null;
  package: { slug: string; name: string; destination: string } | null;
};

export type BookingListResponse = {
  total: number;
  page: number;
  limit: number;
  pages: number;
  bookings: BookingListItem[];
};

export type BookingPayment = {
  id: string;
  amount: number;
  currency: string;
  status: string;
  gatewayPaymentId: string | null;
  gatewayOrderId: string | null;
  paymentMethod: string | null;
  failureReason: string | null;
  createdAt: string;
  /** Set for money recorded by hand (bank transfer, UPI, cash, cheque). */
  offline: { method: string; reference: string | null; receivedOn: string | null } | null;
};

/** GET /api/admin/bookings/[bookingNumber] → { booking }. */
export type BookingDetail = {
  id: string;
  bookingNumber: string;
  status: BookingStatus;
  travellers: number;
  leadName: string;
  leadEmail: string;
  leadPhone: string;
  totalAmount: number;
  referralCode: string | null;
  createdAt: string;
  confirmedAt: string | null;
  cancelledAt: string | null;
  expiresAt: string | null;
  package: {
    slug: string;
    name: string;
    destination: string;
    durationDays: number;
    durationNights: number;
    seatsAvailable: number;
    seatsTotal: number;
    /** First and last day of the departure, when the slug names a known one. */
    departure?: { start: string; end: string } | null;
  };
  payments: BookingPayment[];
  /** From checkout: someone not on the trip, for the host to call. */
  emergencyContact?: { name?: string; phone?: string; relation?: string } | null;
  adminNotes: string | null;
  /** Total of refunds the bank has paid out. */
  refundedAmount: number;
  /** The visit that led here, when we know it. */
  cameFrom: CameFrom | null;
  /** Cancelled, but the bank failed the refund, so the guest is still owed money. */
  refundOwed: {
    amount: number;
    refundNumber: string;
    refundAmount: number;
    feeKept: number;
    speed: string;
    reason: string;
    failureReason: string | null;
    failedAt: string;
  } | null;
};

/** What the refund modal needs to know about the booking. */
export type RefundTarget = {
  bookingNumber: string;
  status: BookingStatus;
  travellers: number;
  guestName: string;
  /**
   * "cancel" ends the booking: refund under the policy and keep the rest as the fee.
   * "resend" sends a failed cancellation refund again; the booking stays cancelled.
   */
  mode?: "refund" | "cancel" | "resend";
  /** For "resend": what the failed refund sent, used as the starting amount. */
  resend?: { refundNumber: string; amount: number; speed: string; reason: string };
};

/** POST /api/admin/refunds/preview. */
export type RefundPreview = {
  payment: { remainingRefundable: number; previouslyRefunded: number; amount: number; offline: boolean };
  quote: {
    tierLabel: string;
    policyNotes: string;
    suggestedDeduction: number;
    finalRefundAmount: number;
    isEligible: boolean;
  };
};

/** POST /api/admin/refunds. */
export type RefundResult = {
  refund: {
    refundNumber: string;
    gatewayRefundId: string | null;
    amount: number;
    status: string;
    arn: string | null;
    seatsRestored: number;
    /** "offline" when the team paid the guest back outside the gateway. */
    speedProcessed: string | null;
  };
  booking: { bookingNumber: string; status: BookingStatus };
};
