import type { WhatsAppMessage } from "@prisma/client";
import { maskPhone } from "./config";
import { KIND_LABELS } from "./templates";

export type WhatsAppMessageView = {
  id: string;
  kind: WhatsAppMessage["kind"];
  kindLabel: string;
  status: WhatsAppMessage["status"];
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

export function toMessageView(
  m: WhatsAppMessage,
  refs: { bookingNumber?: string | null; ticketNumber?: string | null } = {}
): WhatsAppMessageView {
  return {
    id: m.id,
    kind: m.kind,
    kindLabel: KIND_LABELS[m.kind],
    status: m.status,
    to: maskPhone(m.toPhone),
    template: m.template,
    reason: m.reason,
    attempts: m.attempts,
    createdAt: m.createdAt.toISOString(),
    sentAt: m.sentAt?.toISOString() ?? null,
    deliveredAt: m.deliveredAt?.toISOString() ?? null,
    readAt: m.readAt?.toISOString() ?? null,
    failedAt: m.failedAt?.toISOString() ?? null,
    bookingNumber: refs.bookingNumber ?? null,
    ticketNumber: refs.ticketNumber ?? null,
    canRetry: m.status === "FAILED" && m.kind !== "TEST",
  };
}
