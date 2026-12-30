export interface CustomerBooking {
  id: string;
  bookingNumber: string;
  status: "PENDING" | "PAYMENT_INITIATED" | "CONFIRMED" | "CANCELLED" | "EXPIRED" | "COMPLETED" | "REFUND_PENDING" | "REFUNDED";
  travellers: number;
  leadName: string;
  leadEmail: string;
  leadPhone: string;
  totalAmount: number;
  currency: string;
  referralCode: string | null;
  expiresAt: string | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  package: {
    slug: string;
    name: string;
    type: "TOUR" | "VACATION";
    destination: string;
    durationDays: number;
    durationNights: number;
    shortDesc: string | null;
    priceFrom: number;
  } | null;
  payments: Array<{
    id: string;
    status: string;
    amount: number;
    currency: string;
    paymentMethod: string | null;
    gatewayPaymentId: string | null;
    createdAt: string;
  }>;
  paidAmount: number;
  refundedAmount: number;
  pendingRefundAmount: number;
  latestRefund: {
    id: string;
    refundNumber: string;
    amount: number;
    status: string;
    arn: string | null;
    createdAt: string;
    processedAt: string | null;
  } | null;
  manifest: Array<{
    fullName: string;
    age?: number | string;
    gender?: string;
    dietary?: string;
    isLead?: boolean;
    phone?: string;
    email?: string;
  }>;
  roomPreference?: string;
  dietary?: string;
  emergencyContact?: {
    name?: string;
    relation?: string;
    phone?: string;
  } | null;
  gstin?: string | null;
  companyName?: string | null;
  /** The lead guest's own answer: photos of them may appear in our posts. */
  photoConsent?: boolean;
  /** Paid in shares by the group (each by link; the lead pays what's left). */
  split?: { shares: number; unpaid: number; leadPaid: boolean } | null;
  /** Whether this booking can be split now (two or more travellers, and the feature is set up). */
  canSplit?: boolean;
  /** The trip's host, once the team has named one. */
  host?: { name: string; phone: string | null } | null;
  paymentChoice?: string;
  payableAmount?: number;
}

export interface SavedTravellerItem {
  id: string;
  fullName: string;
  gender: string | null;
  dateOfBirth: string | null;
  relationship: string | null;
  phone: string | null;
  email: string | null;
  dietary: string;
  idType: string | null;
  /** The number itself never reaches the browser. */
  idLast4: string | null;
  isLead: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WalletData {
  creditBalance: number;
  currency: string;
  tier: string;
  memberNumber: string;
  statusLabel: string;
  completedTrips: number;
  ledger: Array<{
    id: string;
    date: string;
    title: string;
    description: string;
    amount: number;
    type: "CREDIT" | "DEBIT";
    status: string;
  }>;
  coupons: Array<{
    code: string;
    title: string;
    description: string | null;
    discountType: string;
    discountValue: number;
    minOrderValue: number | null;
    expiresAt: string | null;
    isRedeemed: boolean;
  }>;
}

export interface CustomerTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  bookingNumber: string | null;
  assignedTo: string | null;
  createdAt: string;
  closedAt: string | null;
  lastMessage?: {
    id: string;
    senderRole: string;
    senderName: string;
    message: string;
    createdAt: string;
  } | null;
}

export interface SavedTripItem {
  id: string;
  tripSlug: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}
