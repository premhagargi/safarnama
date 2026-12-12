"use client";

import type { TicketSla } from "@/lib/admin/contracts";
import { describeSla } from "@/lib/admin/ui/sla";
import { formatDateTime, formatDuration } from "@/lib/admin/ui/format";
import { useNow } from "@/lib/admin/ui/use-now";
import { Badge } from "@/components/admin/ui/Badge";

/** First-reply SLA as a pill: time left, overdue by, or met. Renders nothing when no SLA applies. */
export function SlaPill({ sla }: { sla: TicketSla | undefined }) {
  const now = useNow();
  if (!sla) return null;
  const display = describeSla(sla, now);
  if (!display) return null;
  return (
    <Badge tone={display.tone} dot title={display.description}>
      <span className="oxd-num">{display.label}</span>
    </Badge>
  );
}

/** How long the customer has been waiting on the team since their last message. */
export function WaitingSince({ since }: { since: string | null }) {
  const now = useNow();
  if (!since) return null;
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-amber-800"
      title={`Customer's last message: ${formatDateTime(since)}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
      Waiting on us <span className="oxd-num">{formatDuration(now - new Date(since).getTime())}</span>
    </span>
  );
}
