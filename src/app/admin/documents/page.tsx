"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { formatDate } from "@/lib/admin/ui/format";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { Badge } from "@/components/admin/ui/Badge";
import { Button } from "@/components/admin/ui/Button";
import { Callout } from "@/components/admin/ui/Callout";
import { documentApi, type DocRow } from "@/components/admin/documents/api";

const COLUMNS: Column<DocRow>[] = [
  {
    key: "guest",
    header: "Booking",
    render: (r) => (
      <div className="min-w-0">
        <p className="truncate font-medium text-stone-900">{r.guest}</p>
        <p className="truncate text-xs text-stone-500">{r.trip}</p>
      </div>
    ),
  },
  { key: "start", header: "Leaves", hideBelow: "sm", render: (r) => <span className="oxd-num text-stone-700">{formatDate(r.start)}</span> },
  {
    key: "received",
    header: "Documents",
    render: (r) =>
      r.received < r.travellers ? (
        <Badge tone="red">
          {r.received} of {r.travellers}
        </Badge>
      ) : r.toCheck > 0 ? (
        <Badge tone="amber">{r.toCheck} to check</Badge>
      ) : (
        <Badge tone="green">All checked</Badge>
      ),
  },
  { key: "sent", header: "Last asked", align: "right", hideBelow: "md", render: (r) => <span className="oxd-num text-stone-600">{r.lastSentAt ? formatDate(r.lastSentAt) : "—"}</span> },
];

export default function DocumentsPage() {
  const router = useRouter();
  const list = useListFilters({ defaultFilters: { filter: "all" } });
  const params = { page: list.page, limit: list.pageSize, filter: list.filters.filter, q: list.debouncedSearch || undefined };
  const query = useQuery({ queryKey: crmKeys.documents(params), queryFn: () => documentApi.list(params), placeholderData: keepPreviousData });
  const d = query.data;
  const filtered = list.debouncedSearch !== "" || list.filters.filter !== "all";

  return (
    <div className="grid gap-6">
      <PageHeader title="Travel documents" description="Upcoming trips that need passports or ID, soonest first." />
      {d && !d.keyReady && (
        <Callout tone="warning" title="Documents can't be collected yet">
          Set PII_KEY in the server&rsquo;s environment variables, then redeploy.
        </Callout>
      )}
      <DataTable
        label="Travel documents by booking"
        columns={COLUMNS}
        rows={d?.rows}
        getRowKey={(r) => r.bookingNumber}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        onRowClick={(r) => router.push(`/admin/bookings/?q=${encodeURIComponent(r.bookingNumber)}`)}
        rowLabel={(r) => `Open ${r.guest}'s booking`}
        toolbar={
          <ListToolbar
            search={list.searchInput}
            onSearchChange={list.setSearchQuery}
            searchPlaceholder="Guest, trip or booking number"
            searchLabel="Search documents"
            onReset={list.resetFilters}
            scopes={
              <SegmentedControl
                label="Show"
                value={list.filters.filter}
                onChange={(v) => list.setFilter("filter", v)}
                options={[
                  { value: "all", label: "All", count: d?.counts.all },
                  { value: "missing", label: "Missing", count: d?.counts.missing },
                  { value: "check", label: "To check", count: d?.counts.check },
                ]}
              />
            }
          />
        }
        empty={
          filtered ? (
            <EmptyState icon="search" title="Nothing here" action={<Button onClick={list.resetFilters}>Show all</Button>} />
          ) : (
            <EmptyState icon="lock" title="No documents needed right now" description="Confirmed trips abroad show up here. For a trip in India, open the booking and ask for ID." />
          )
        }
        pagination={d && { page: d.page, pageSize: d.limit, total: d.total, totalPages: d.totalPages, onPageChange: list.setPage, onPageSizeChange: list.setPageSize }}
      />
    </div>
  );
}
