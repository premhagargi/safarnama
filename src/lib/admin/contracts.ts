/**
 * Response shapes for the customer-first CRM endpoints.
 * Shared by the API route handlers and the admin UI so both sides stay in step.
 * All money values are INR rupees as numbers; all dates are ISO strings.
 */

export type SlaState = "met" | "ok" | "at_risk" | "breached" | "none";

export type TicketSla = {
  /** met: first reply sent in time; ok: still in time; at_risk: under 25% of the window left; breached: window passed; none: closed without needing a reply */
  state: SlaState;
  /** When the first reply is (or was) due, from priority targets. */
  dueAt: string | null;
  firstResponseAt: string | null;
  /** Set when the customer spoke last on an open ticket: the time of that message. */
  waitingOnTeamSince: string | null;
  /** Hours allowed for the first reply at this priority. */
  targetHours: number;
};

export type CustomerListItem = {
  id: string;
  name: string | null;
  email: string;
  phone: string | null;
  createdAt: string;
  bookings: number;
  upcomingTrips: number;
  /** Captured payments minus processed refunds. */
  lifetimeValue: number;
  lastActivityAt: string;
  openTickets: number;
  pendingRefunds: number;
  /** Open ticket waiting on the team, SLA at risk/breached, or a pending refund. */
  needsAttention: boolean;
};

export type CustomerListResponse = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  customers: CustomerListItem[];
};

export type CustomerTimelineKind =
  | "account"
  | "booking"
  | "payment"
  | "refund"
  | "ticket"
  | "message"
  | "inquiry";

export type CustomerTimelineEvent = {
  at: string;
  kind: CustomerTimelineKind;
  title: string;
  detail?: string;
  /** Admin route that opens the related record, when there is one. */
  href?: string;
};

export type CustomerDetailResponse = {
  customer: {
    id: string;
    name: string | null;
    email: string;
    phone: string | null;
    originCity: string | null;
    travelStyle: string | null;
    createdAt: string;
  };
  stats: {
    bookings: number;
    upcomingTrips: number;
    lifetimeValue: number;
    totalRefunded: number;
    openTickets: number;
  };
  bookings: Array<{
    bookingNumber: string;
    status: string;
    packageName: string;
    destination: string;
    travellers: number;
    totalAmount: number;
    paidAmount: number;
    refundedAmount: number;
    createdAt: string;
    confirmedAt: string | null;
  }>;
  tickets: Array<{
    ticketNumber: string;
    subject: string;
    status: string;
    priority: string;
    category: string;
    bookingNumber: string | null;
    createdAt: string;
    updatedAt: string;
    sla: TicketSla;
  }>;
  refunds: Array<{
    refundNumber: string;
    bookingNumber: string;
    amount: number;
    status: string;
    reason: string;
    createdAt: string;
    processedAt: string | null;
  }>;
  inquiries: Array<{
    id: string;
    kind: string;
    status: string;
    subject: string | null;
    createdAt: string;
  }>;
  timeline: CustomerTimelineEvent[];
};

/** Added to GET /api/admin/overview as `data.service`. */
export type ServiceHealth = {
  /** Open tickets where the customer spoke last. */
  ticketsAwaitingReply: number;
  slaBreached: number;
  slaAtRisk: number;
  urgentOpen: number;
  pendingRefunds: number;
  pendingRefundAmount: number;
  /** Bookings still awaiting payment whose seat hold has lapsed or lapses within an hour. */
  holdsExpiring: number;
  /** Median hours to first reply on tickets opened in the last 30 days, or null with no data. */
  medianFirstResponseHours: number | null;
};
