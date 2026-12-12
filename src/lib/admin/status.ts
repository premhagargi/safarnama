/**
 * Display labels and semantic tones for every status-like enum the CRM shows.
 * Tones map onto the admin Badge: green = done/healthy, amber = needs action,
 * red = failed/urgent, blue = in motion, gray = closed/inert.
 */
export type SemanticTone = "green" | "amber" | "red" | "blue" | "gray";

interface StatusMeta {
  label: string;
  tone: SemanticTone;
}

const STATUS_MAP: Record<string, StatusMeta> = {
  // Bookings
  PENDING: { label: "Awaiting payment", tone: "amber" },
  PAYMENT_INITIATED: { label: "Payment processing", tone: "blue" },
  CONFIRMED: { label: "Confirmed", tone: "green" },
  COMPLETED: { label: "Completed", tone: "gray" },
  REFUND_PENDING: { label: "Refund pending", tone: "amber" },
  REFUNDED: { label: "Refunded", tone: "gray" },
  CANCELLED: { label: "Cancelled", tone: "red" },
  EXPIRED: { label: "Expired", tone: "gray" },

  // Payments
  INITIATED: { label: "Initiated", tone: "blue" },
  AUTHORIZED: { label: "Authorized", tone: "blue" },
  CAPTURED: { label: "Captured", tone: "green" },
  PARTIAL_REFUND: { label: "Partly refunded", tone: "amber" },
  DISPUTED: { label: "Disputed", tone: "red" },

  // Inquiries & invitations
  NEW: { label: "New", tone: "amber" },
  CONTACTED: { label: "Contacted", tone: "blue" },
  APPROVED: { label: "Approved", tone: "green" },
  DECLINED: { label: "Declined", tone: "red" },
  CHANGES_REQUESTED: { label: "Changes asked", tone: "amber" },
  ACCEPTED: { label: "Accepted", tone: "green" },
  ARCHIVED: { label: "Archived", tone: "gray" },

  // Refunds
  PROCESSED: { label: "Processed", tone: "green" },
  FAILED: { label: "Failed", tone: "red" },

  // Newsletters, their sends and subscribers
  DRAFT: { label: "Draft", tone: "gray" },
  SCHEDULED: { label: "Scheduled", tone: "blue" },
  SENDING: { label: "Sending", tone: "blue" },
  SENT: { label: "Sent", tone: "green" },
  QUEUED: { label: "Queued", tone: "gray" },
  DELIVERED: { label: "Delivered", tone: "green" },
  DELAYED: { label: "Delayed", tone: "amber" },
  BOUNCED: { label: "Bounced", tone: "red" },
  COMPLAINED: { label: "Marked as spam", tone: "red" },
  SKIPPED: { label: "Skipped", tone: "gray" },
  SUBSCRIBED: { label: "Subscribed", tone: "green" },
  UNSUBSCRIBED: { label: "Unsubscribed", tone: "gray" },

  // Tickets
  OPEN: { label: "Open", tone: "amber" },
  IN_PROGRESS: { label: "In progress", tone: "blue" },
  WAITING_ON_CUSTOMER: { label: "Waiting on customer", tone: "gray" },
  RESOLVED: { label: "Resolved", tone: "green" },
  CLOSED: { label: "Closed", tone: "gray" },

  // Ticket priorities
  URGENT: { label: "Urgent", tone: "red" },
  HIGH: { label: "High", tone: "amber" },
  MEDIUM: { label: "Medium", tone: "gray" },
  LOW: { label: "Low", tone: "gray" },
};

const KIND_LABELS: Record<string, string> = {
  LEAD: "Lead",
  TRIP: "Trip inquiry",
  PARTNER: "Partner",
  SCOUT: "Scout application",
};

const REASON_LABELS: Record<string, string> = {
  GUEST_CANCELLATION: "Guest cancellation",
  EXPEDITION_RESCHEDULED: "Expedition rescheduled",
  FORCE_MAJEURE: "Force majeure",
  MEDICAL_EMERGENCY: "Medical emergency",
  SEAT_ADJUSTMENT: "Seat adjustment",
  OPERATOR_GOODWILL: "Operator goodwill",
  DUPLICATE_PAYMENT: "Duplicate payment",
  OTHER: "Other",
};

const CATEGORY_LABELS: Record<string, string> = {
  BOOKING_MODIFICATION: "Booking change",
  TRANSIT_AND_PICKUP: "Transit & pickup",
  STAY_AND_HOTEL: "Stay & hotel",
  PAYMENT_AND_INVOICE: "Payment & invoice",
  CANCELLATION_REFUND: "Cancellation & refund",
  ON_TRIP_EMERGENCY: "On-trip emergency",
  GENERAL_CONCIERGE: "General concierge",
};

function titleCase(value: string): string {
  const s = value.toLowerCase().replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Label and tone for any admin status or priority; unknown values are title-cased and gray. */
export function getStatusMeta(status: string): StatusMeta {
  return STATUS_MAP[status.toUpperCase()] ?? { label: titleCase(status), tone: "gray" };
}

export function displayKindLabel(kind: string): string {
  return KIND_LABELS[kind.toUpperCase()] ?? titleCase(kind);
}

export function displayReasonLabel(reason: string): string {
  return REASON_LABELS[reason.toUpperCase()] ?? titleCase(reason);
}

export function displayCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category.toUpperCase()] ?? titleCase(category);
}

/** Refund reasons, in the order the refund form offers them. */
export const REFUND_REASONS = Object.keys(REASON_LABELS);
