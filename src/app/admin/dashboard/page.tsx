"use client";

import Link from "next/link";
import { useOverview, type OverviewData } from "@/components/admin/dashboard/use-overview";
import { ServiceHealthRow } from "@/components/admin/dashboard/ServiceHealthRow";
import { PipelineBar } from "@/components/admin/dashboard/PipelineBar";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { ButtonLink } from "@/components/admin/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/admin/ui/Card";
import { Stat } from "@/components/admin/ui/Stat";
import { StatusBadge, Badge } from "@/components/admin/ui/Badge";
import { EmptyState, ErrorState } from "@/components/admin/ui/EmptyState";
import { Skeleton, LoadingStatus } from "@/components/admin/ui/Skeleton";
import { displayKindLabel } from "@/lib/admin/status";
import { formatCount, formatInr, formatShortDate, humanize, pluralize } from "@/lib/admin/ui/format";

export default function AdminDashboardPage() {
  const { data, isLoading, error, refetch } = useOverview();

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Who is waiting on us first, then how the business is doing."
        actions={
          <ButtonLink href="/admin/tickets?view=needs_reply" variant="primary" icon="support">
            Open support queue
          </ButtonLink>
        }
      />
      {isLoading ? (
        <DashboardSkeleton />
      ) : error || !data ? (
        <Card>
          <ErrorState title="Couldn't load the dashboard" error={error} onRetry={() => refetch()} />
        </Card>
      ) : (
        <DashboardContent data={data} />
      )}
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <LoadingStatus label="Loading dashboard" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-[104px] rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[104px] rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}

function DashboardContent({ data }: { data: OverviewData }) {
  const bookings = data.financials?.bookings;
  const capacity = data.capacity;
  const inquiries = data.inquiries;
  const scouts = data.scouts;
  const recentBookings = data.recent?.bookings ?? [];
  const recentInquiries = data.recent?.inquiries ?? [];

  return (
    <div className="space-y-8">
      {data.service && <ServiceHealthRow service={data.service} />}

      <section aria-labelledby="business-title" className="space-y-3">
        <h2 id="business-title" className="text-[13px] font-semibold text-stone-900">
          Business
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label="Confirmed booking value"
            value={formatInr(data.financials?.grossRevenueInr ?? 0)}
            hint={pluralize(bookings?.confirmed ?? 0, "confirmed booking")}
            icon="bookings"
            href="/admin/bookings?status=CONFIRMED"
          />
          <Stat
            label="Seats sold"
            value={`${capacity?.loadFactorPct ?? 0}%`}
            hint={`${formatCount(capacity?.seatsOccupied ?? 0)} of ${formatCount(capacity?.totalSeats ?? 0)} · ${formatCount(capacity?.seatsHeld ?? 0)} on hold`}
            icon="plane"
          />
          <Stat
            label="Inquiries"
            value={formatCount(inquiries?.total ?? 0)}
            hint={`${formatCount(inquiries?.lead ?? 0)} leads · ${formatCount(inquiries?.trip ?? 0)} trip requests`}
            icon="inbox"
            href="/admin/inquiries"
          />
          <Stat
            label="Scout network"
            value={formatCount(scouts?.total ?? 0)}
            hint={`${formatCount(scouts?.activeReferrals ?? 0)} referrals · ${formatCount(scouts?.paidRewardsCount ?? 0)} rewards paid`}
            icon="scouts"
            href="/admin/scouts"
          />
        </div>
      </section>

      <Card aria-labelledby="pipeline-title">
        <CardHeader
          id="pipeline-title"
          title="Booking pipeline"
          description={`${formatCount(bookings?.total ?? 0)} bookings all time`}
        />
        <CardBody>
          <PipelineBar
            segments={[
              { label: "Confirmed", value: bookings?.confirmed ?? 0, color: "bg-emerald-500", href: "/admin/bookings?status=CONFIRMED" },
              { label: "Payment processing", value: bookings?.paymentInitiated ?? 0, color: "bg-sky-500", href: "/admin/bookings?status=PAYMENT_INITIATED" },
              { label: "Awaiting payment", value: bookings?.pending ?? 0, color: "bg-amber-500", href: "/admin/bookings?status=PENDING" },
              { label: "Cancelled", value: bookings?.cancelled ?? 0, color: "bg-stone-400", href: "/admin/bookings?status=CANCELLED" },
            ]}
          />
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card aria-labelledby="recent-bookings-title">
          <CardHeader
            id="recent-bookings-title"
            title="Latest bookings"
            action={<ButtonLink href="/admin/bookings" variant="ghost" size="sm" iconRight="chevronRight">All bookings</ButtonLink>}
          />
          {recentBookings.length === 0 ? (
            <EmptyState icon="bookings" title="No bookings yet" />
          ) : (
            <ul className="divide-y divide-stone-100">
              {recentBookings.slice(0, 5).map((b) => (
                <li key={b.id}>
                  <Link
                    href={`/admin/bookings?q=${encodeURIComponent(b.bookingNumber)}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-stone-50 sm:px-5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-stone-900">{b.guestName}</p>
                      <p className="truncate text-xs text-stone-500">
                        <span className="oxd-num">{b.bookingNumber}</span> · {humanize(b.circuitSlug)} · {pluralize(b.pax, "seat")}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="oxd-num text-[13px] font-medium text-stone-900">{formatInr(b.totalAmountInr)}</span>
                      <StatusBadge status={b.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card aria-labelledby="recent-inquiries-title">
          <CardHeader
            id="recent-inquiries-title"
            title="Latest inquiries"
            action={<ButtonLink href="/admin/inquiries" variant="ghost" size="sm" iconRight="chevronRight">All inquiries</ButtonLink>}
          />
          {recentInquiries.length === 0 ? (
            <EmptyState icon="inbox" title="No inquiries yet" />
          ) : (
            <ul className="divide-y divide-stone-100">
              {recentInquiries.slice(0, 5).map((inq) => (
                <li key={inq.id}>
                  <Link
                    href={`/admin/inquiries?q=${encodeURIComponent(inq.phone !== "—" ? inq.phone : inq.name)}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-stone-50 sm:px-5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-stone-900">{inq.name}</p>
                      <p className="truncate text-xs text-stone-500">{inq.email ?? inq.phone}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Badge>{displayKindLabel(inq.kind)}</Badge>
                      <span className="text-xs text-stone-400">{formatShortDate(inq.createdAt)}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
