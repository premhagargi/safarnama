import type { ServiceHealth } from "@/lib/admin/contracts";
import { Stat } from "@/components/admin/ui/Stat";
import { Callout } from "@/components/admin/ui/Callout";
import { formatCount, formatHours, formatInr } from "@/lib/admin/ui/format";

/** Median first reply at or under this many hours reads as healthy. */
const HEALTHY_FIRST_RESPONSE_HOURS = 4;

const attention = (n: number) => (n > 0 ? "attention" : "good");

/** Top of the dashboard: where customers are waiting on us, each tile linking to the list that fixes it. */
export function ServiceHealthRow({ service }: { service: ServiceHealth }) {
  const allClear =
    service.ticketsAwaitingReply === 0 &&
    service.slaBreached === 0 &&
    service.slaAtRisk === 0 &&
    service.urgentOpen === 0 &&
    service.pendingRefunds === 0 &&
    service.holdsExpiring === 0;

  return (
    <section aria-labelledby="service-health-title" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="service-health-title" className="text-[13px] font-semibold text-stone-900">
          Customer service health
        </h2>
        <p className="text-xs text-stone-500">Live queues · refreshes every minute</p>
      </div>
      {allClear && <Callout tone="success">No customer is waiting on the team right now.</Callout>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <Stat
          label="Waiting on our reply"
          value={formatCount(service.ticketsAwaitingReply)}
          hint="Customer spoke last"
          icon="message"
          tone={attention(service.ticketsAwaitingReply)}
          href="/admin/tickets?view=needs_reply"
          actionLabel="Reply"
        />
        <Stat
          label="First-reply SLA breached"
          value={formatCount(service.slaBreached)}
          hint={`${formatCount(service.slaAtRisk)} more at risk`}
          icon="hourglass"
          tone={service.slaBreached > 0 ? "critical" : attention(service.slaAtRisk)}
          href="/admin/tickets?view=breached"
          actionLabel="Triage"
        />
        <Stat
          label="Urgent tickets open"
          value={formatCount(service.urgentOpen)}
          hint="Priority: urgent"
          icon="alertTriangle"
          tone={service.urgentOpen > 0 ? "critical" : "good"}
          href="/admin/tickets?priority=URGENT"
          actionLabel="Open"
        />
        <Stat
          label="Refunds in flight"
          value={formatCount(service.pendingRefunds)}
          hint={`${formatInr(service.pendingRefundAmount)} owed to guests`}
          icon="refunds"
          tone={attention(service.pendingRefunds)}
          href="/admin/refunds?status=PENDING"
          actionLabel="Track"
        />
        <Stat
          label="Seat holds expiring"
          value={formatCount(service.holdsExpiring)}
          hint="Unpaid, within the hour"
          icon="clock"
          tone={attention(service.holdsExpiring)}
          href="/admin/bookings?status=PENDING"
          actionLabel="Follow up"
        />
        <Stat
          label="Median first reply"
          value={formatHours(service.medianFirstResponseHours)}
          hint="Tickets from the last 30 days"
          icon="zap"
          tone={
            service.medianFirstResponseHours === null
              ? "neutral"
              : service.medianFirstResponseHours <= HEALTHY_FIRST_RESPONSE_HOURS
                ? "good"
                : "attention"
          }
        />
      </div>
    </section>
  );
}
