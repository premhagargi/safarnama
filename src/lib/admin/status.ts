export type SemanticTone = "green" | "amber" | "red" | "gray";

const TONE_CLASSES: Record<SemanticTone, string> = {
  green: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  red: "bg-red-50 text-red-700 border-red-200",
  gray: "bg-slate-100 text-slate-600 border-slate-200",
};

interface StatusMeta {
  label: string;
  tone: SemanticTone;
}

const STATUS_MAP: Record<string, StatusMeta> = {
  // Bookings
  CONFIRMED: { label: "Confirmed", tone: "green" },
  COMPLETED: { label: "Completed", tone: "green" },
  PAYMENT_INITIATED: { label: "Payment Processing", tone: "amber" },
  PENDING: { label: "Pending", tone: "amber" },
  REFUND_PENDING: { label: "Refund Pending", tone: "amber" },
  CANCELLED: { label: "Cancelled", tone: "red" },
  EXPIRED: { label: "Expired", tone: "gray" },
  REFUNDED: { label: "Refunded", tone: "gray" },

  // Inquiries & Invitations
  NEW: { label: "New", tone: "amber" },
  CONTACTED: { label: "Contacted", tone: "amber" },
  APPROVED: { label: "Approved", tone: "green" },
  DECLINED: { label: "Declined", tone: "red" },
  ARCHIVED: { label: "Archived", tone: "gray" },

  // Refunds
  PROCESSED: { label: "Processed", tone: "green" },
  FAILED: { label: "Failed", tone: "red" },

  // Support Tickets
  OPEN: { label: "Open", tone: "amber" },
  IN_PROGRESS: { label: "In Progress", tone: "amber" },
  WAITING_ON_CUSTOMER: { label: "Waiting on Customer", tone: "amber" },
  RESOLVED: { label: "Resolved", tone: "green" },
  CLOSED: { label: "Closed", tone: "gray" },

  // Ticket Priorities
  URGENT: { label: "Urgent", tone: "red" },
  HIGH: { label: "High", tone: "amber" },
  MEDIUM: { label: "Medium", tone: "gray" },
  LOW: { label: "Low", tone: "gray" },
};

const KIND_LABELS: Record<string, string> = {
  LEAD: "Lead",
  TRIP: "Trip Inquiry",
  PARTNER: "Partner",
  SCOUT: "Scout Application",
};

const REASON_LABELS: Record<string, string> = {
  GUEST_CANCELLATION: "Guest Cancellation",
  EXPEDITION_RESCHEDULED: "Expedition Rescheduled",
  FORCE_MAJEURE: "Force Majeure",
  MEDICAL_EMERGENCY: "Medical Emergency",
  SEAT_ADJUSTMENT: "Seat Adjustment",
  OPERATOR_GOODWILL: "Operator Goodwill",
  DUPLICATE_PAYMENT: "Duplicate Payment",
  OTHER: "Other",
};

const CATEGORY_LABELS: Record<string, string> = {
  REFUND: "Refund",
  BOOKING_MODIFICATION: "Booking Modification",
  PAYMENT_ISSUE: "Payment Issue",
  CANCELLATION: "Cancellation",
  GENERAL: "General",
  OTHER: "Other",
};

/**
 * Returns the UI display label and semantic 4-color badge classes for an admin status/priority.
 */
export function getStatusMeta(status: string): { label: string; className: string; tone: SemanticTone } {
  const key = status.toUpperCase();
  const entry = STATUS_MAP[key];
  if (entry) {
    return {
      label: entry.label,
      tone: entry.tone,
      className: TONE_CLASSES[entry.tone],
    };
  }
  const fallback = status
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return {
    label: fallback,
    tone: "gray",
    className: TONE_CLASSES.gray,
  };
}

export function displayKindLabel(kind: string): string {
  return KIND_LABELS[kind.toUpperCase()] ?? kind;
}

export function displayReasonLabel(reason: string): string {
  return (
    REASON_LABELS[reason.toUpperCase()] ??
    reason
      .toLowerCase()
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

export function displayCategoryLabel(category: string): string {
  return (
    CATEGORY_LABELS[category.toUpperCase()] ??
    category
      .toLowerCase()
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase())
  );
}
