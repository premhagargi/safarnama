"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client-api";
import type { CustomerDetailResponse } from "@/lib/admin/contracts";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { isNotFound } from "@/lib/admin/ui/errors";
import { formatCount, formatDate, formatInr, humanize, pluralize, whatsappHref } from "@/lib/admin/ui/format";
import { Card } from "@/components/admin/ui/Card";
import { ButtonLink } from "@/components/admin/ui/Button";
import { Badge } from "@/components/admin/ui/Badge";
import { Icon } from "@/components/admin/ui/Icon";
import { Tabs, TabPanel } from "@/components/admin/ui/Tabs";
import { EmptyState, ErrorState } from "@/components/admin/ui/EmptyState";
import { Skeleton, LoadingStatus } from "@/components/admin/ui/Skeleton";
import { CustomerTimeline } from "@/components/admin/customers/CustomerTimeline";
import {
  CustomerInquiries,
  CustomerRefunds,
  CustomerTickets,
  CustomerTrips,
} from "@/components/admin/customers/CustomerRecords";

type Tab = "timeline" | "trips" | "tickets" | "refunds" | "inquiries";

function BackLink() {
  return (
    <Link href="/admin/customers" className="inline-flex items-center gap-1 text-[13px] text-stone-500 hover:text-stone-900">
      <Icon name="arrowLeft" size={14} />
      Customers
    </Link>
  );
}

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery({
    queryKey: crmKeys.customer(id),
    queryFn: () => api<CustomerDetailResponse>(`/api/admin/customers/${encodeURIComponent(id)}`),
    enabled: Boolean(id),
  });

  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <LoadingStatus label="Loading customer" />
        <BackLink />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-6 w-2/3 rounded-md" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  if (query.error || !query.data) {
    return (
      <div className="space-y-6">
        <BackLink />
        <Card>
          {isNotFound(query.error) ? (
            <EmptyState
              icon="customers"
              title="Customer not found"
              description="They may have been merged or removed, or the customer service isn't deployed here yet."
              action={<ButtonLink href="/admin/customers">Back to customers</ButtonLink>}
            />
          ) : (
            <ErrorState title="Couldn't load this customer" error={query.error} onRetry={() => query.refetch()} />
          )}
        </Card>
      </div>
    );
  }

  return <CustomerProfile data={query.data} />;
}

function CustomerProfile({ data }: { data: CustomerDetailResponse }) {
  const [tab, setTab] = useState<Tab>("timeline");
  const { customer, stats } = data;
  const displayName = customer.name ?? customer.email;

  return (
    <div className="space-y-6">
      <BackLink />

      <Card>
        <div className="flex flex-col gap-5 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold tracking-tight text-stone-900">{displayName}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-stone-600">
                <a href={`mailto:${customer.email}`} className="inline-flex items-center gap-1 hover:text-brand-crimson-deep hover:underline">
                  <Icon name="mail" size={13} className="text-stone-500" />
                  {customer.email}
                </a>
                {customer.phone && (
                  <a href={`tel:${customer.phone}`} className="oxd-num inline-flex items-center gap-1 hover:text-brand-crimson-deep hover:underline">
                    <Icon name="phone" size={13} className="text-stone-500" />
                    {customer.phone}
                  </a>
                )}
                {customer.originCity && (
                  <span className="inline-flex items-center gap-1">
                    <Icon name="pin" size={13} className="text-stone-500" />
                    {customer.originCity}
                  </span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <Badge>Customer since {formatDate(customer.createdAt)}</Badge>
                {customer.travelStyle && <Badge tone="accent">{humanize(customer.travelStyle)}</Badge>}
                {stats.openTickets > 0 && (
                  <Badge tone="amber" dot>
                    {formatCount(stats.openTickets)} open {stats.openTickets === 1 ? "ticket" : "tickets"}
                  </Badge>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={`mailto:${customer.email}`} icon="mail" variant="primary">
              Email
            </ButtonLink>
            {customer.phone && (
              <>
                <ButtonLink href={`tel:${customer.phone}`} icon="phone">
                  Call
                </ButtonLink>
                <ButtonLink href={whatsappHref(customer.phone)} external icon="message">
                  WhatsApp
                </ButtonLink>
              </>
            )}
          </div>
        </div>
      </Card>

      <p className="min-h-6 px-1 text-[14px] leading-6 text-stone-700">
        <TripSummary stats={stats} />
      </p>

      <section aria-label="Customer records">
        <Tabs
          idBase="customer"
          label="Customer records"
          value={tab}
          onChange={setTab}
          items={[
            { value: "timeline", label: "Timeline" },
            { value: "trips", label: "Trips", count: data.bookings.length },
            { value: "tickets", label: "Tickets", count: data.tickets.length },
            { value: "refunds", label: "Refunds", count: data.refunds.length },
            { value: "inquiries", label: "Inquiries", count: data.inquiries.length },
          ]}
        />
        <TabPanel idBase="customer" value={tab}>
          {tab === "timeline" && <CustomerTimeline events={data.timeline} />}
          {tab === "trips" && <CustomerTrips bookings={data.bookings} />}
          {tab === "tickets" && <CustomerTickets tickets={data.tickets} />}
          {tab === "refunds" && <CustomerRefunds refunds={data.refunds} />}
          {tab === "inquiries" && <CustomerInquiries inquiries={data.inquiries} email={customer.email} />}
        </TabPanel>
      </section>
    </div>
  );
}

/** The customer's numbers as one plain sentence, e.g. "3 bookings, 1 trip coming up. ₹1,20,000 paid after refunds." */
function TripSummary({ stats }: { stats: CustomerDetailResponse["stats"] }) {
  const upcoming =
    stats.upcomingTrips > 0 ? `, ${pluralize(stats.upcomingTrips, "trip")} coming up` : ", no trip coming up";
  return (
    <>
      <span className="oxd-num font-semibold text-stone-900">{pluralize(stats.bookings, "booking")}</span>
      {upcoming}.{" "}
      <span className="oxd-num font-semibold text-stone-900">{formatInr(stats.lifetimeValue)}</span> paid after refunds
      {stats.totalRefunded > 0 && (
        <>
          , <span className="oxd-num">{formatInr(stats.totalRefunded)}</span> refunded
        </>
      )}
      .
    </>
  );
}
