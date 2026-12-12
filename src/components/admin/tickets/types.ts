import type { TicketSla } from "@/lib/admin/contracts";

export type TicketStatus = "OPEN" | "IN_PROGRESS" | "WAITING_ON_CUSTOMER" | "RESOLVED" | "CLOSED";
export type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface TicketMessage {
  id: string;
  /** CUSTOMER | CONCIERGE | SYSTEM */
  senderRole: string;
  senderName: string;
  senderEmail?: string;
  message: string;
  isInternalNote?: boolean;
  createdAt: string;
}

export interface TicketRefund {
  id: string;
  refundNumber: string;
  gatewayRefundId: string | null;
  arn: string | null;
  amount: number;
  deductionAmount: number;
  currency: string;
  status: "PENDING" | "PROCESSED" | "FAILED";
  speed: string;
  reason: string;
  adminNotes: string | null;
  policyApplied: string | null;
  seatsRestored: number;
  createdAt: string;
}

export interface TicketBooking {
  id: string;
  bookingNumber: string;
  status: string;
  travellers: number;
  leadName: string;
  leadEmail: string;
  leadPhone: string;
  totalAmount: number;
  referralCode?: string | null;
  packageName: string;
  destination: string;
  duration: string;
  createdAt: string;
  payments: Array<{
    status: string;
    amount: number;
    paymentMethod: string | null;
    gatewayPaymentId: string | null;
    gatewayOrderId: string | null;
    createdAt: string;
  }>;
  refunds: TicketRefund[];
}

export interface DeepTicketDetail {
  id: string;
  ticketNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  subject: string;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  assignedTo: string | null;
  resolutionNotes: string | null;
  sla?: TicketSla;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  booking: TicketBooking | null;
  messages: TicketMessage[];
}

export interface TicketSummaryItem {
  id: string;
  ticketNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  subject: string;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  bookingNumber: string | null;
  bookingTripName: string | null;
  assignedTo: string | null;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
  /** First-reply SLA, computed server-side. */
  sla?: TicketSla;
}

/** GET /api/admin/tickets. `summary` is the SLA-aware queue summary; `stats` the older counters. */
export interface TicketListResponse {
  total: number;
  page: number;
  limit: number;
  pages: number;
  stats?: { open: number; urgent: number; inProgress: number; resolvedToday: number };
  summary?: { awaitingReply: number; slaBreached: number; open?: number; urgent?: number };
  tickets: TicketSummaryItem[];
}

export interface LookupResult {
  query: string;
  totalMatches: number;
  bookings: Array<{
    id: string;
    bookingNumber: string;
    status: string;
    travellers: number;
    leadName: string;
    leadEmail: string;
    leadPhone: string;
    totalAmount: number;
    package: { name: string; destination: string };
    createdAt: string;
    payments: Array<{ id: string; status: string; amount: number; gatewayPaymentId: string | null }>;
    refunds: TicketRefund[];
    tickets: Array<{ ticketNumber: string; subject: string; status: string; priority: string }>;
  }>;
  refunds: Array<{
    id: string;
    refundNumber: string;
    gatewayRefundId: string | null;
    arn: string | null;
    amount: number;
    status: string;
    speed: string;
    bookingNumber: string;
    leadName: string;
    leadEmail: string;
    tripName: string;
    createdAt: string;
  }>;
  tickets: Array<{
    ticketNumber: string;
    subject: string;
    status: string;
    priority: string;
    customerName: string;
    customerEmail: string;
    bookingNumber: string | null;
  }>;
}
