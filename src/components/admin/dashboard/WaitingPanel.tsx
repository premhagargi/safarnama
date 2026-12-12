import type { ServiceHealth } from "@/lib/admin/contracts";
import { ButtonLink } from "@/components/admin/ui/Button";
import { Icon, type AdminIconName } from "@/components/admin/ui/Icon";
import { cn } from "@/lib/admin/ui/cn";
import { formatCount, formatHours, formatInr } from "@/lib/admin/ui/format";

type Severity = "critical" | "attention";

type WaitingItem = {
  key: string;
  severity: Severity;
  icon: AdminIconName;
  count: number;
  text: string;
  hint?: string;
  href: string;
  action: string;
};

const ICON_TONE: Record<Severity, string> = {
  critical: "text-red-700",
  attention: "text-amber-700",
};

const is = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Builds the list of things a guest is waiting on, most pressing first. Zero counts are left out. */
export function waitingItems(s: ServiceHealth): WaitingItem[] {
  const items: WaitingItem[] = [];
  if (s.slaBreached > 0) {
    items.push({
      key: "breached",
      severity: "critical",
      icon: "hourglass",
      count: s.slaBreached,
      text: `${is(s.slaBreached, "ticket is", "tickets are")} past the first-reply target`,
      hint: s.slaAtRisk > 0 ? `${formatCount(s.slaAtRisk)} more ${is(s.slaAtRisk, "is", "are")} close to it.` : undefined,
      href: "/admin/tickets?view=breached",
      action: "Triage",
    });
  }
  if (s.urgentOpen > 0) {
    items.push({
      key: "urgent",
      severity: "critical",
      icon: "alertTriangle",
      count: s.urgentOpen,
      text: `urgent ${is(s.urgentOpen, "ticket is", "tickets are")} open`,
      href: "/admin/tickets?priority=URGENT",
      action: "Open",
    });
  }
  if (s.ticketsAwaitingReply > 0) {
    items.push({
      key: "reply",
      severity: "attention",
      icon: "message",
      count: s.ticketsAwaitingReply,
      text: `${is(s.ticketsAwaitingReply, "guest is", "guests are")} waiting on our reply`,
      hint: "They wrote last.",
      href: "/admin/tickets?view=needs_reply",
      action: "Reply",
    });
  }
  if (s.slaBreached === 0 && s.slaAtRisk > 0) {
    items.push({
      key: "at-risk",
      severity: "attention",
      icon: "hourglass",
      count: s.slaAtRisk,
      text: `${is(s.slaAtRisk, "ticket is", "tickets are")} close to the first-reply target`,
      href: "/admin/tickets?view=breached",
      action: "Look",
    });
  }
  if (s.holdsExpiring > 0) {
    items.push({
      key: "holds",
      severity: "attention",
      icon: "clock",
      count: s.holdsExpiring,
      text: `unpaid seat ${is(s.holdsExpiring, "hold expires", "holds expire")} within the hour`,
      href: "/admin/bookings?status=PENDING",
      action: "Follow up",
    });
  }
  if (s.pendingRefunds > 0) {
    items.push({
      key: "refunds",
      severity: "attention",
      icon: "refunds",
      count: s.pendingRefunds,
      text: `${is(s.pendingRefunds, "refund is", "refunds are")} still with the bank`,
      hint: `${formatInr(s.pendingRefundAmount)} owed to guests.`,
      href: "/admin/refunds?status=PENDING",
      action: "Track",
    });
  }
  return items;
}

function replyLine(hours: number | null): string {
  if (hours === null) return "No replies to measure in the last 30 days.";
  return `Median first reply over the last 30 days: ${formatHours(hours)}.`;
}

/**
 * The one focus of Home: who is waiting on the team. Each line is a plain
 * sentence with its own action; the most pressing line gets the primary button.
 */
export function WaitingPanel({ service }: { service: ServiceHealth }) {
  const items = waitingItems(service);

  return (
    <section
      aria-labelledby="waiting-title"
      className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-[0_1px_2px_rgb(28_25_23/0.04)]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 pb-2 pt-4 sm:px-5">
        <h2 id="waiting-title" className="text-base font-semibold tracking-tight text-stone-900">
          {items.length === 0 ? "Nobody is waiting on the team" : "Waiting on us"}
        </h2>
        <p className="text-xs text-stone-600">{replyLine(service.medianFirstResponseHours)}</p>
      </div>

      {items.length === 0 ? (
        <p className="flex items-center gap-2 px-4 pb-4 text-[13px] text-stone-600 sm:px-5">
          <Icon name="checkCircle" filled size={16} className="text-emerald-600" />
          Every ticket has a reply, no refund is stuck and no seat hold is about to lapse.
        </p>
      ) : (
        <ul className="divide-y divide-stone-100 border-t border-stone-100">
          {items.map((item, i) => (
            <li key={item.key} className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <Icon name={item.icon} size={18} filled={i === 0} className={cn("shrink-0", ICON_TONE[item.severity])} />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] text-stone-800">
                  <span className="oxd-num font-semibold text-stone-950">{formatCount(item.count)}</span> {item.text}
                </p>
                {item.hint && <p className="text-xs text-stone-600">{item.hint}</p>}
              </div>
              <ButtonLink
                href={item.href}
                size="sm"
                variant={i === 0 ? "primary" : "secondary"}
                iconRight="chevronRight"
                className="shrink-0"
              >
                {item.action}
              </ButtonLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
