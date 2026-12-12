/**
 * First-response SLA for support tickets.
 *
 * Targets are hours to the first customer-visible reply from the team.
 * Pure functions: callers pass the ticket and its messages.
 */
import type { TicketSla } from "./contracts";

export type SlaPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export const FIRST_RESPONSE_TARGET_HOURS: Record<SlaPriority, number> = {
  URGENT: 1,
  HIGH: 4,
  MEDIUM: 12,
  LOW: 24,
};

/** Fraction of the window left below which a ticket counts as at risk. */
const AT_RISK_FRACTION = 0.25;

const CLOSED_STATUSES = new Set(["RESOLVED", "CLOSED"]);

export type SlaMessage = {
  senderRole: string;
  isInternalNote: boolean;
  createdAt: Date;
};

export type SlaTicket = {
  priority: string;
  status: string;
  createdAt: Date;
};

function targetHoursFor(priority: string): number {
  return FIRST_RESPONSE_TARGET_HOURS[priority as SlaPriority] ?? FIRST_RESPONSE_TARGET_HOURS.MEDIUM;
}

/** Messages must be in ascending createdAt order. */
export function computeTicketSla(
  ticket: SlaTicket,
  messages: readonly SlaMessage[],
  now: Date = new Date()
): TicketSla {
  const targetHours = targetHoursFor(ticket.priority);
  const dueAt = new Date(ticket.createdAt.getTime() + targetHours * 3_600_000);
  const isClosed = CLOSED_STATUSES.has(ticket.status);

  const publicMessages = messages.filter((m) => !m.isInternalNote && m.senderRole !== "SYSTEM");
  const firstReply = publicMessages.find((m) => m.senderRole === "CONCIERGE");
  const last = publicMessages[publicMessages.length - 1];
  const waitingOnTeamSince =
    !isClosed && last && last.senderRole === "CUSTOMER" ? last.createdAt.toISOString() : null;

  const base = {
    dueAt: dueAt.toISOString(),
    firstResponseAt: firstReply ? firstReply.createdAt.toISOString() : null,
    waitingOnTeamSince,
    targetHours,
  };

  if (firstReply) {
    return { ...base, state: firstReply.createdAt <= dueAt ? "met" : "breached" };
  }
  if (isClosed) {
    return { ...base, state: "none" };
  }

  const remainingMs = dueAt.getTime() - now.getTime();
  if (remainingMs <= 0) return { ...base, state: "breached" };
  if (remainingMs <= targetHours * 3_600_000 * AT_RISK_FRACTION) return { ...base, state: "at_risk" };
  return { ...base, state: "ok" };
}

/** True when the SLA state should pull a ticket to the top of a work queue. */
export function slaNeedsAttention(sla: TicketSla): boolean {
  return sla.state === "breached" || sla.state === "at_risk" || sla.waitingOnTeamSince !== null;
}
