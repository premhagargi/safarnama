"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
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
import { BookingDocumentsSection } from "@/components/admin/documents/BookingDocumentsSection";
import { Drawer } from "@/components/admin/ui/Drawer";
import { useOpenParam } from "@/lib/admin/ui/use-open-param";
import Link from "next/link";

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
    header: "Passports",
    render: (r) =>
      r.received < r.travellers ? (
        <Badge tone="red">
          {r.received} of {r.travellers} in
        </Badge>
      ) : r.toCheck > 0 ? (
        <Badge tone="amber">{r.toCheck} to check</Badge>
      ) : (
        <Badge tone="green">Checked</Badge>
      ),
  },
  {
    key: "visa",
    header: "Visas",
    render: (r) =>
      r.visaRoute === "NONE" ? (
        <span className="text-xs text-stone-500">Not needed</span>
      ) : !r.visaTracked ? (
        <span className="text-xs text-stone-500">Not tracked yet</span>
      ) : r.visaFromGuest > 0 ? (
        <Badge tone="red">
          {r.travellers - r.visaFromGuest} of {r.travellers} in
        </Badge>
      ) : r.visaForTeam > 0 ? (
        <Badge tone="amber">
          {r.visaForTeam} {r.visaRoute === "TEAM" ? "to do" : "to check"}
        </Badge>
      ) : (
        <Badge tone="green">Ready</Badge>
      ),
  },
  { key: "sent", header: "Last asked", align: "right", hideBelow: "md", render: (r) => <span className="oxd-num text-stone-600">{r.lastSentAt ? formatDate(r.lastSentAt) : "—"}</span> },
];

export default function DocumentsPage() {
  const [open, setOpen] = useOpenParam();
  const list = useListFilters({ defaultFilters: { filter: "all" } });
  const params = { page: list.page, limit: list.pageSize, filter: list.filters.filter, q: list.debouncedSearch || undefined };
  const query = useQuery({ queryKey: crmKeys.documents(params), queryFn: () => documentApi.list(params), placeholderData: keepPreviousData });
  const d = query.data;
  const filtered = list.debouncedSearch !== "" || list.filters.filter !== "all";

  return (
    <div className="grid gap-6">
      <PageHeader title="Travel documents" />
      {d && !d.keyReady && (
        <Callout tone="warning" title="Documents can't be collected yet">
          Set PII_KEY in the server&rsquo;s environment variables, then redeploy.
        </Callout>
      )}
      <DataTable
        label="Travel documents by booking"
        phoneRow={(r) => ({
          title: r.guest,
          aside: <span className="text-[12.5px] font-normal text-stone-500">{formatDate(r.start)}</span>,
          sub: r.trip,
          badge:
            r.received < r.travellers ? (
              <Badge tone="red">
                {r.travellers - r.received} passport{r.travellers - r.received === 1 ? "" : "s"} missing
              </Badge>
            ) : r.toCheck > 0 || r.visaForTeam > 0 ? (
              <Badge tone="amber">To check</Badge>
            ) : r.visaFromGuest > 0 ? (
              <Badge tone="red">Visa missing</Badge>
            ) : (
              <Badge tone="green">Ready</Badge>
            ),
        })}
        columns={COLUMNS}
        rows={d?.rows}
        getRowKey={(r) => r.bookingNumber}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(r) => setOpen(r.bookingNumber)}
        rowLabel={(r) => `Open ${r.guest}'s passports and visas`}
        toolbar={
          <ListToolbar
            search={list.searchInput}
            onSearchChange={list.setSearchQuery}
            searchPlaceholder="Search documents"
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
      <DocumentsDrawer bookingNumber={open} row={d?.rows.find((r) => r.bookingNumber === open)} onClose={() => setOpen(null)} />
    </div>
  );
}

/** Everything for one booking's passports and visas, without leaving this list. */
function DocumentsDrawer({ bookingNumber, row, onClose }: { bookingNumber: string | null; row: DocRow | undefined; onClose: () => void }) {
  return (
    <Drawer
      open={Boolean(bookingNumber)}
      onClose={onClose}
      title={row ? row.guest : <span className="oxd-num">{bookingNumber}</span>}
      subtitle={row ? `${row.trip} · leaves ${formatDate(row.start)}` : undefined}
      footer={
        bookingNumber && (
          <Link href={`/admin/bookings/?open=${encodeURIComponent(bookingNumber)}`} className="text-[13px] font-medium text-stone-700 underline underline-offset-4 hover:text-stone-900">
            Open the full booking
          </Link>
        )
      }
    >
      {bookingNumber && <BookingDocumentsSection bookingNumber={bookingNumber} />}
    </Drawer>
  );
}
