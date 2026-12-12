export type RefundStatus = "PENDING" | "PROCESSED" | "FAILED";

/** Row from GET /api/admin/refunds. */
export type RefundRecord = {
  id: string;
  refundNumber: string;
  gatewayRefundId: string | null;
  bookingNumber: string;
  leadName: string;
  leadEmail: string;
  packageName: string;
  destination: string;
  amount: number;
  deductionAmount: number;
  originalPaymentAmount: number;
  gatewayPaymentId: string | null;
  paymentMethod: string | null;
  currency: string;
  status: RefundStatus;
  speed: string;
  speedProcessed: string | null;
  arn: string | null;
  reason: string;
  customReason: string | null;
  policyApplied: string | null;
  seatsRestored: number;
  adminNotes: string | null;
  createdAt: string;
  processedAt: string | null;
};

export type RefundListResponse = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  summary: { totalRefundedAmount: number; totalDeductionsRetained: number; totalRefundsCount: number };
  refunds: RefundRecord[];
};

export type RefundSyncResult = { status: RefundStatus; arn: string | null };
