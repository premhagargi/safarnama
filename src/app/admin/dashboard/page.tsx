"use client";

import Link from "next/link";
import { useOverview, type OverviewData } from "@/components/admin/dashboard/use-overview";
import { WaitingPanel } from "@/components/admin/dashboard/WaitingPanel";
import { PipelineBar } from "@/components/admin/dashboard/PipelineBar";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { ButtonLink } from "@/components/admin/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/admin/ui/Card";
import { Figures } from "@/components/admin/ui/Figures";
import { StatusBadge, Badge } from "@/components/admin/ui/Badge";
import { EmptyState, ErrorState } from "@/components/admin/ui/EmptyState";
import { displayKindLabel } from "@/lib/admin/status";
import { formatCount, formatInr, formatShortDate, humanize, pluralize } from "@/lib/admin/ui/format";
import { LoadingArea } from "@/components/admin/ui/Spinner";
import { Callout } from "@/components/admin/ui/Callout";
import { errorMessage } from "@/lib/admin/ui/errors";

const formatTime = (ms: number) => new Date(ms).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export default function AdminDashboardPage() {
  const { data, isLoading, error, refetch, isRefetchError, isFetching, dataUpdatedAt } = useOverview();

  return (
    <>
      <PageHeader title="Dashboard" description="Who is waiting on us first, then how the business is doing." />
      {isLoading ? (
        <LoadingArea label="Loading dashboard" className="min-h-[24rem]" />
      ) : !data ? (
        <Card>
          <ErrorState title="Couldn't load the dashboard" error={error} onRetry={() => refetch()} />
        </Card>
      ) : (
        <>
          {isRefetchError && (
            // The figures below still show; say they are from the last good load and offer a retry.
            <Callout tone="warning" title="Couldn't refresh the dashboard">
              {errorMessage(error)} These figures are from {formatTime(dataUpdatedAt)}.{" "}
              <button
                type="button"
                disabled={isFetching}
                className="font-medium underline underline-offset-2 disabled:no-underline disabled:opacity-60"
                onClick={() => refetch()}
              >
                {isFetching ? "Trying…" : "Try again"}
              </button>
            </Callout>
          )}
          <DashboardContent data={data} />
        </>
      )}
    </>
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
      {data.service && <WaitingPanel service={data.service} />}

      <section aria-labelledby="business-title" className="space-y-3">
        <h2 id="business-title" className="text-[13px] font-semibold text-stone-900">
          Business
        </h2>
        <Figures
          label="Business figures"
          items={[
            {
              label: "Confirmed booking value",
              value: formatInr(data.financials?.grossRevenueInr ?? 0),
              hint: pluralize(bookings?.confirmed ?? 0, "confirmed booking"),
              href: "/admin/bookings?status=CONFIRMED",
            },
            {
              label: "Seats sold",
              value: `${capacity?.loadFactorPct ?? 0}%`,
              hint: `${formatCount(capacity?.seatsOccupied ?? 0)} of ${formatCount(capacity?.totalSeats ?? 0)}, ${formatCount(capacity?.seatsHeld ?? 0)} on hold`,
            },
            {
              label: "Inquiries",
              value: formatCount(inquiries?.total ?? 0),
              hint: `${pluralize(inquiries?.lead ?? 0, "lead")}, ${pluralize(inquiries?.trip ?? 0, "trip request")}`,
              href: "/admin/inquiries",
            },
            {
              label: "Scouts",
              value: formatCount(scouts?.total ?? 0),
              hint: `${pluralize(scouts?.activeReferrals ?? 0, "referral")}, ${pluralize(scouts?.paidRewardsCount ?? 0, "reward")} paid`,
              href: "/admin/scouts",
            },
          ]}
        />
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
              { label: "Completed", value: bookings?.completed ?? 0, color: "bg-emerald-800", href: "/admin/bookings?status=COMPLETED" },
              { label: "Payment processing", value: bookings?.paymentInitiated ?? 0, color: "bg-sky-500", href: "/admin/bookings?status=PAYMENT_INITIATED" },
              { label: "Awaiting payment", value: bookings?.pending ?? 0, color: "bg-amber-500", href: "/admin/bookings?status=PENDING" },
              { label: "Refund pending", value: bookings?.refundPending ?? 0, color: "bg-orange-500", href: "/admin/bookings?status=REFUND_PENDING" },
              { label: "Refunded", value: bookings?.refunded ?? 0, color: "bg-stone-600", href: "/admin/bookings?status=REFUNDED" },
              { label: "Cancelled", value: bookings?.cancelled ?? 0, color: "bg-stone-400", href: "/admin/bookings?status=CANCELLED" },
              { label: "Expired", value: bookings?.expired ?? 0, color: "bg-stone-300", href: "/admin/bookings?status=EXPIRED" },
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
                        <span className="oxd-num">{b.bookingNumber}</span> · {b.packageName ?? humanize(b.circuitSlug)} · {pluralize(b.pax, "seat")}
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
                      <span className="text-xs text-stone-500">{formatShortDate(inq.createdAt)}</span>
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
