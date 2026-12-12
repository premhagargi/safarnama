import Link from "next/link";
import type { ReactNode } from "react";
import type { CustomerDetailResponse } from "@/lib/admin/contracts";
import { bookingHref, refundHref, ticketHref } from "@/lib/admin/ui/record-links";
import { displayCategoryLabel, displayKindLabel, displayReasonLabel } from "@/lib/admin/status";
import { formatDate, formatInr, pluralize } from "@/lib/admin/ui/format";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { Icon } from "@/components/admin/ui/Icon";
import { SlaPill, WaitingSince } from "@/components/admin/tickets/SlaPill";

type Detail = CustomerDetailResponse;

/** A row in a customer's record list. Links open the record's drawer on its list page. */
function RecordRow({
  href,
  title,
  meta,
  aside,
}: {
  href?: string;
  title: ReactNode;
  meta: ReactNode;
  aside: ReactNode;
}) {
  const body = (
    <>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-stone-900">{title}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500">{meta}</div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 text-right">{aside}</div>
      {href && <Icon name="chevronRight" size={14} className="shrink-0 text-stone-300 group-hover:text-stone-500" />}
    </>
  );
  const shell = "group flex items-center gap-3 px-4 py-3 sm:px-5";
  return (
    <li>
      {href ? (
        <Link href={href} className={`${shell} transition-colors hover:bg-stone-50`}>
          {body}
        </Link>
      ) : (
        <div className={shell}>{body}</div>
      )}
    </li>
  );
}

const LIST = "divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200 bg-white";

export function CustomerTrips({ bookings }: { bookings: Detail["bookings"] }) {
  if (bookings.length === 0) return <EmptyState icon="plane" title="No trips booked yet" />;
  return (
    <ul className={LIST}>
      {bookings.map((b) => (
        <RecordRow
          key={b.bookingNumber}
          href={bookingHref(b.bookingNumber)}
          title={
            <>
              {b.packageName}
              <StatusBadge status={b.status} />
            </>
          }
          meta={
            <>
              <span className="oxd-num">{b.bookingNumber}</span>
              <span>{b.destination}</span>
              <span>{pluralize(b.travellers, "traveller")}</span>
              <span>Booked {formatDate(b.createdAt)}</span>
            </>
          }
          aside={
            <>
              <span className="oxd-num text-[13px] font-medium text-stone-900">{formatInr(b.totalAmount)}</span>
              <span className="oxd-num text-xs text-stone-500">
                Paid {formatInr(b.paidAmount)}
                {b.refundedAmount > 0 && <> · Refunded {formatInr(b.refundedAmount)}</>}
              </span>
            </>
          }
        />
      ))}
    </ul>
  );
}

export function CustomerTickets({ tickets }: { tickets: Detail["tickets"] }) {
  if (tickets.length === 0) return <EmptyState icon="support" title="No support tickets" description="This customer hasn't needed help yet." />;
  return (
    <ul className={LIST}>
      {tickets.map((t) => (
        <RecordRow
          key={t.ticketNumber}
          href={ticketHref(t.ticketNumber)}
          title={
            <>
              <span className="truncate">{t.subject}</span>
              <StatusBadge status={t.status} />
            </>
          }
          meta={
            <>
              <span className="oxd-num">{t.ticketNumber}</span>
              <span>{displayCategoryLabel(t.category)}</span>
              {t.bookingNumber && <span className="oxd-num">{t.bookingNumber}</span>}
              <WaitingSince since={t.sla.waitingOnTeamSince} />
            </>
          }
          aside={
            <>
              <StatusBadge status={t.priority} />
              <SlaPill sla={t.sla} />
            </>
          }
        />
      ))}
    </ul>
  );
}

export function CustomerRefunds({ refunds }: { refunds: Detail["refunds"] }) {
  if (refunds.length === 0) return <EmptyState icon="refunds" title="No refunds" />;
  return (
    <ul className={LIST}>
      {refunds.map((r) => (
        <RecordRow
          key={r.refundNumber}
          href={refundHref(r.refundNumber)}
          title={
            <>
              <span className="oxd-num">{r.refundNumber}</span>
              <StatusBadge status={r.status} />
            </>
          }
          meta={
            <>
              <span className="oxd-num">{r.bookingNumber}</span>
              <span>{displayReasonLabel(r.reason)}</span>
              <span>{r.processedAt ? `Processed ${formatDate(r.processedAt)}` : `Issued ${formatDate(r.createdAt)}`}</span>
            </>
          }
          aside={<span className="oxd-num text-[13px] font-medium text-stone-900">{formatInr(r.amount)}</span>}
        />
      ))}
    </ul>
  );
}

export function CustomerInquiries({ inquiries, email }: { inquiries: Detail["inquiries"]; email: string }) {
  if (inquiries.length === 0) return <EmptyState icon="inbox" title="No inquiries" />;
  return (
    <ul className={LIST}>
      {inquiries.map((i) => (
        <RecordRow
          key={i.id}
          href={`/admin/inquiries?q=${encodeURIComponent(email)}&open=${encodeURIComponent(i.id)}`}
          title={
            <>
              {i.subject || displayKindLabel(i.kind)}
              <StatusBadge status={i.status} />
            </>
          }
          meta={
            <>
              <span>{displayKindLabel(i.kind)}</span>
              <span>Received {formatDate(i.createdAt)}</span>
            </>
          }
          aside={null}
        />
      ))}
    </ul>
  );
}
