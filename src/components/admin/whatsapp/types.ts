export type WhatsAppStatus = "QUEUED" | "SENT" | "DELIVERED" | "READ" | "FAILED" | "SKIPPED";

export type WhatsAppMessageView = {
  id: string;
  kind: string;
  kindLabel: string;
  status: WhatsAppStatus;
  to: string;
  template: string;
  reason: string | null;
  attempts: number;
  createdAt: string;
  sentAt: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  failedAt: string | null;
  bookingNumber: string | null;
  ticketNumber: string | null;
  canRetry: boolean;
};

export type WhatsAppList = {
  messages: WhatsAppMessageView[];
  pagination: { total: number; page: number; limit: number; totalPages: number; hasNextPage: boolean; hasPrevPage: boolean };
};

export const WA_STATUS: Record<WhatsAppStatus, { label: string; tone: "neutral" | "green" | "red" | "blue" }> = {
  QUEUED: { label: "Sending", tone: "blue" },
  SENT: { label: "Sent", tone: "neutral" },
  DELIVERED: { label: "Delivered", tone: "green" },
  READ: { label: "Read", tone: "green" },
  FAILED: { label: "Failed", tone: "red" },
  SKIPPED: { label: "Not sent", tone: "neutral" },
};

/** The most recent thing that happened to the message, for its one-line time. */
export function lastEvent(m: WhatsAppMessageView): { verb: string; at: string } {
  if (m.readAt) return { verb: "Read", at: m.readAt };
  if (m.deliveredAt) return { verb: "Delivered", at: m.deliveredAt };
  if (m.failedAt) return { verb: "Failed", at: m.failedAt };
  if (m.sentAt) return { verb: "Sent", at: m.sentAt };
  return { verb: m.status === "SKIPPED" ? "Checked" : "Queued", at: m.createdAt };
}
