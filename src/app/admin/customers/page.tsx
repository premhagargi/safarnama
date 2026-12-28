"use client";

import { useRouter } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client-api";
import { useListFilters } from "@/lib/admin/use-list-filters";
import type { CustomerListItem, CustomerListResponse } from "@/lib/admin/contracts";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { customerHref } from "@/lib/admin/ui/record-links";
import { isNotFound } from "@/lib/admin/ui/errors";
import { formatCount, formatInr, formatRelative, pluralize } from "@/lib/admin/ui/format";
import { useNow } from "@/lib/admin/ui/use-now";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { Badge } from "@/components/admin/ui/Badge";
import { Button } from "@/components/admin/ui/Button";

type Segment = "all" | "attention" | "upcoming";

const SEGMENTS: Array<{ value: Segment; label: string }> = [
  { value: "all", label: "All customers" },
  { value: "attention", label: "Needs attention" },
  { value: "upcoming", label: "Upcoming trips" },
];

const EMPTY_COPY: Record<Segment, { title: string; description: string }> = {
  all: { title: "No customers found", description: "Customers appear here once they sign up, book or write to us." },
  attention: { title: "Nobody needs attention", description: "No open replies, SLA risks or pending refunds. Nice work." },
  upcoming: { title: "No upcoming trips", description: "No customer has a confirmed trip ahead right now." },
};

function isSegment(value: string): value is Segment {
  return SEGMENTS.some((s) => s.value === value);
}

export default function AdminCustomersPage() {
  const router = useRouter();
  const now = useNow();
  const list = useListFilters({ defaultFilters: { segment: "all" } });
  const segment: Segment = isSegment(list.filters.segment) ? list.filters.segment : "all";

  const params = { q: list.debouncedSearch || undefined, page: list.page, limit: list.pageSize, segment };
  const query = useQuery({
    queryKey: crmKeys.customers(params),
    queryFn: () => {
      const sp = new URLSearchParams({ page: String(list.page), limit: String(list.pageSize), segment });
      if (list.debouncedSearch) sp.set("q", list.debouncedSearch);
      return api<CustomerListResponse>(`/api/admin/customers?${sp.toString()}`);
    },
    placeholderData: keepPreviousData,
  });

  const columns: Column<CustomerListItem>[] = [
    {
      key: "customer",
      header: "Customer",
      render: (c) => (
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 truncate font-medium text-stone-900">
              {c.name ?? "Unnamed guest"}
              {c.needsAttention && (
                <Badge tone="amber" dot>
                  Needs attention
                </Badge>
              )}
            </p>
            <p className="truncate text-xs text-stone-500">{c.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      hideBelow: "lg",
      render: (c) => <span className="oxd-num text-stone-600">{c.phone ?? "—"}</span>,
    },
    {
      key: "trips",
      header: "Trips",
      hideBelow: "sm",
      render: (c) => (
        <div>
          <p className="oxd-num text-stone-800">{pluralize(c.bookings, "booking")}</p>
          {c.upcomingTrips > 0 && <p className="text-xs text-emerald-700">{formatCount(c.upcomingTrips)} upcoming</p>}
        </div>
      ),
    },
    {
      key: "open",
      header: "Open items",
      hideBelow: "md",
      render: (c) =>
        c.openTickets + c.pendingRefunds === 0 ? (
          <span className="text-stone-500">None</span>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {c.openTickets > 0 && <Badge tone="amber">{pluralize(c.openTickets, "ticket")}</Badge>}
            {c.pendingRefunds > 0 && <Badge tone="blue">{pluralize(c.pendingRefunds, "refund")}</Badge>}
          </div>
        ),
    },
    {
      key: "ltv",
      header: "Lifetime value",
      align: "right",
      render: (c) => <span className="oxd-num font-medium text-stone-900">{formatInr(c.lifetimeValue)}</span>,
    },
    {
      key: "activity",
      header: "Last activity",
      align: "right",
      hideBelow: "md",
      render: (c) => (
        <time dateTime={c.lastActivityAt} className="whitespace-nowrap text-stone-500">
          {formatRelative(c.lastActivityAt, now)}
        </time>
      ),
    },
  ];

  const unavailable = isNotFound(query.error);

  return (
    <>
      <PageHeader
        title="Customers"
      />
      <DataTable
        label="Customers"
        phoneRow={(c) => ({
          title: c.name ?? "Unnamed guest",
          aside: c.lifetimeValue > 0 ? formatInr(c.lifetimeValue) : undefined,
          sub: [pluralize(c.bookings, "booking"), c.upcomingTrips > 0 ? `${formatCount(c.upcomingTrips)} upcoming` : null, c.phone ?? c.email]
            .filter(Boolean)
            .join(" · "),
          badge: c.needsAttention ? (
            <Badge tone="amber" dot>
              Needs you
            </Badge>
          ) : undefined,
        })}
        columns={columns}
        rows={query.data?.customers}
        getRowKey={(c) => c.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={unavailable ? null : query.error}
        onRetry={() => query.refetch()}
        onRowClick={(c) => router.push(customerHref(c.id))}
        rowLabel={(c) => `Open ${c.name ?? c.email}`}
        rowClassName={(c) => (c.needsAttention ? "bg-amber-50/40" : undefined)}
        toolbar={
          <ListToolbar
            search={list.searchInput}
            onSearchChange={list.setSearchQuery}
            searchPlaceholder="Search customers"
            searchLabel="Search customers"
            onReset={list.resetFilters}
            scopes={
              <SegmentedControl
                label="Customer segment"
                options={SEGMENTS}
                value={segment}
                onChange={(v) => list.setFilter("segment", v)}
              />
            }
          />
        }
        empty={
          unavailable ? (
            <EmptyState
              icon="customers"
              title="Customer directory isn't available yet"
              description="The customers service hasn't been deployed to this environment."
            />
          ) : list.debouncedSearch ? (
            <EmptyState
              icon="search"
              title={`No customers match “${list.debouncedSearch}”`}
              description="Try an email address, phone number or part of a name."
              action={<Button onClick={list.resetFilters}>Clear search</Button>}
            />
          ) : (
            <EmptyState icon="customers" {...EMPTY_COPY[segment]} />
          )
        }
        pagination={
          query.data && {
            page: query.data.page,
            pageSize: query.data.limit,
            total: query.data.total,
            totalPages: query.data.totalPages,
            onPageChange: list.setPage,
            onPageSizeChange: list.setPageSize,
          }
        }
      />
    </>
  );
}
