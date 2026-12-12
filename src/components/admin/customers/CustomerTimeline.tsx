import Link from "next/link";
import type { CustomerTimelineEvent, CustomerTimelineKind } from "@/lib/admin/contracts";
import { cn } from "@/lib/admin/ui/cn";
import { formatDateTime } from "@/lib/admin/ui/format";
import { Icon, type AdminIconName } from "@/components/admin/ui/Icon";
import { EmptyState } from "@/components/admin/ui/EmptyState";

const KIND: Record<CustomerTimelineKind, { icon: AdminIconName; ring: string; label: string }> = {
  account: { icon: "user", ring: "bg-stone-100 text-stone-600", label: "Account" },
  booking: { icon: "plane", ring: "bg-sky-50 text-sky-700", label: "Booking" },
  payment: { icon: "bookings", ring: "bg-emerald-50 text-emerald-700", label: "Payment" },
  refund: { icon: "refunds", ring: "bg-amber-50 text-amber-700", label: "Refund" },
  ticket: { icon: "ticket", ring: "bg-rose-50 text-brand-crimson-deep", label: "Ticket" },
  message: { icon: "message", ring: "bg-violet-50 text-violet-700", label: "Message" },
  inquiry: { icon: "inbox", ring: "bg-stone-100 text-stone-600", label: "Inquiry" },
};

/** Everything that happened with this customer, newest first. */
export function CustomerTimeline({ events }: { events: CustomerTimelineEvent[] }) {
  if (events.length === 0) {
    return <EmptyState icon="activity" title="No activity yet" description="Bookings, messages and refunds will show up here." />;
  }
  const sorted = [...events].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  return (
    <ol className="relative space-y-1">
      {sorted.map((event, index) => {
        const kind = KIND[event.kind];
        const content = (
          <>
            <p className="text-[13px] font-medium text-stone-900">{event.title}</p>
            {event.detail && <p className="mt-0.5 text-[13px] text-stone-600">{event.detail}</p>}
            <p className="mt-1 text-xs text-stone-500">
              {kind.label} · <time dateTime={event.at}>{formatDateTime(event.at)}</time>
            </p>
          </>
        );
        return (
          <li key={`${event.at}-${index}`} className="relative flex gap-3 pb-1">
            {index < sorted.length - 1 && (
              <span className="absolute left-[15px] top-9 bottom-0 w-px bg-stone-200" aria-hidden="true" />
            )}
            <span className={cn("relative z-[1] mt-1.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ring-4 ring-white", kind.ring)}>
              <Icon name={kind.icon} size={15} />
            </span>
            {event.href ? (
              <Link
                href={event.href}
                className="group min-w-0 flex-1 rounded-lg px-3 py-2 transition-colors hover:bg-stone-50"
              >
                {content}
              </Link>
            ) : (
              <div className="min-w-0 flex-1 px-3 py-2">{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
