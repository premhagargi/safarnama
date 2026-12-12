import type { TicketSla } from "@/lib/admin/contracts";
import type { BadgeTone } from "@/components/admin/ui/Badge";
import { formatDuration } from "./format";

export type SlaDisplay = { label: string; tone: BadgeTone; description: string };

/** What the SLA pill says, given the server's state and the current time. */
export function describeSla(sla: TicketSla, now: number): SlaDisplay | null {
  const due = sla.dueAt ? new Date(sla.dueAt).getTime() : null;
  const target = `${sla.targetHours}h first-reply target`;
  switch (sla.state) {
    case "none":
      return null;
    case "met":
      return { label: "Replied in time", tone: "green", description: target };
    case "breached": {
      if (sla.firstResponseAt) return { label: "Replied late", tone: "red", description: target };
      const overdue = due !== null ? formatDuration(now - due) : null;
      return { label: overdue ? `Overdue ${overdue}` : "Overdue", tone: "red", description: target };
    }
    case "at_risk":
    case "ok": {
      const left = due !== null ? due - now : null;
      // The server classifies; if our clock has already passed the due time, say so.
      if (left !== null && left <= 0) return { label: `Overdue ${formatDuration(left)}`, tone: "red", description: target };
      const label = left !== null ? `${formatDuration(left)} left` : "In time";
      return { label, tone: sla.state === "at_risk" ? "amber" : "neutral", description: target };
    }
  }
}

/** Sort rank for a work queue: breached, then at risk, then waiting on us, then the rest. */
export function slaRank(sla: TicketSla | undefined): number {
  if (!sla) return 4;
  if (sla.state === "breached" && !sla.firstResponseAt) return 0;
  if (sla.state === "at_risk") return 1;
  if (sla.waitingOnTeamSince) return 2;
  return 3;
}
