export interface BookingItem {
  id: string;
  bookingNumber: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  circuitSlug: string;
  pax: number;
  totalAmountInr: number;
  discountInr: number;
  status:
    | "PENDING"
    | "PAYMENT_INITIATED"
    | "CONFIRMED"
    | "CANCELLED"
    | "EXPIRED"
    | "COMPLETED"
    | "REFUNDED"
    | "REFUND_PENDING";
  paymentId: string | null;
  orderId: string | null;
  createdAt: string;
  guestToken?: string;
  scout?: { name: string; code: string } | null;
}

export interface RefundQuoteResponse {
  payment?: {
    remainingRefundable?: number;
  };
  quote?: {
    suggestedDeduction?: number;
    tierLabel?: string;
    policyNotes?: string;
  };
  error?: string;
}

export interface RefundSuccessResponse {
  refund?: {
    refundNumber?: string;
    gatewayRefundId?: string | null;
    amount?: number;
    arn?: string | null;
  };
  booking?: {
    status?: BookingItem["status"];
  };
  error?: string;
}
