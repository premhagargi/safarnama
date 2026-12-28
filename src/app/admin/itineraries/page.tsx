"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { formatInr, formatRelative, formatShortDate } from "@/lib/admin/ui/format";
import { useNow } from "@/lib/admin/ui/use-now";
import type { ItineraryListItem, ItineraryStatus } from "@/lib/itinerary/types";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { Button } from "@/components/admin/ui/Button";
import { NewItineraryDialog } from "@/components/admin/itineraries/NewItineraryDialog";
import { itineraryApi } from "@/components/admin/itineraries/api";
import { ITINERARY_STATUS_LABEL } from "@/components/admin/itineraries/labels";

type Scope = "active" | ItineraryStatus;
const SCOPES: Array<{ value: Scope; label: string }> = [
  { value: "active", label: "All" },
  { value: "CHANGES_REQUESTED", label: "Changes asked" },
  { value: "DRAFT", label: "Drafts" },
  { value: "SENT", label: "With guest" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "ARCHIVED", label: "Archived" },
];

export default function ItinerariesPage() {
  const router = useRouter();
  const sp = useSearchParams();
  const now = useNow();
  const inquiryId = sp.get("inquiry") ?? undefined;
  const [creating, setCreating] = useState(Boolean(inquiryId));
  const list = useListFilters({ defaultFilters: { status: "active" } });
  const status = list.filters.status as Scope;

  const params = { page: list.page, limit: list.pageSize, status: status === "active" ? undefined : status, q: list.debouncedSearch || undefined };
  const query = useQuery({ queryKey: crmKeys.itineraries(params), queryFn: () => itineraryApi.list(params), placeholderData: keepPreviousData });
  const counts = query.data?.counts;

  const columns: Column<ItineraryListItem>[] = [
    {
      key: "title",
      header: "Itinerary",
      render: (it) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-stone-900">{it.title}</p>
          <p className="truncate text-xs text-stone-500">{it.customerName || it.customerEmail || "No guest yet"}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (it) => (
        <div>
          <StatusBadge status={it.status} label={ITINERARY_STATUS_LABEL[it.status]} />
          <p className="oxd-num mt-1 whitespace-nowrap text-xs text-stone-500">
            {it.respondedAt ? `Answered ${formatRelative(it.respondedAt, now)}` : it.lastViewedAt ? `Opened ${formatRelative(it.lastViewedAt, now)}` : it.sentAt ? "Not opened yet" : " "}
          </p>
        </div>
      ),
    },
    {
      key: "trip",
      header: "Trip",
      hideBelow: "md",
      render: (it) => (
        <span className="oxd-num whitespace-nowrap text-stone-600">
          {it.days} {it.days === 1 ? "day" : "days"}
          {it.startDate ? ` · from ${formatShortDate(it.startDate)}` : ""}
        </span>
      ),
    },
    {
      key: "price",
      header: "Price",
      align: "right",
      hideBelow: "sm",
      render: (it) => <span className="oxd-num text-stone-700">{it.priceTotal === null ? "–" : formatInr(it.priceTotal)}</span>,
    },
    {
      key: "updated",
      header: "Edited",
      align: "right",
      hideBelow: "lg",
      render: (it) => (
        <time dateTime={it.updatedAt} className="whitespace-nowrap text-stone-500">
          {formatRelative(it.updatedAt, now)}
        </time>
      ),
    },
  ];

  const filtered = Boolean(list.debouncedSearch) || status !== "active";
  const activeCount = counts ? counts.DRAFT + counts.SENT + counts.CHANGES_REQUESTED + counts.ACCEPTED + counts.DECLINED : undefined;

  return (
    <>
      <PageHeader
        title="Itineraries"
        actions={
          <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
            New itinerary
          </Button>
        }
      />

      <DataTable
        label="Itineraries"
        phoneRow={(it) => ({
          title: it.title,
          aside: it.priceTotal === null ? undefined : formatInr(it.priceTotal),
          sub: [it.customerName || it.customerEmail || "No guest yet", `${it.days} ${it.days === 1 ? "day" : "days"}`].join(" · "),
          badge: <StatusBadge status={it.status} label={ITINERARY_STATUS_LABEL[it.status]} />,
        })}
        columns={columns}
        rows={query.data?.itineraries}
        getRowKey={(it) => it.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(it) => router.push(`/admin/itineraries/${it.id}`)}
        rowLabel={(it) => `Open ${it.title}`}
        toolbar={
          <ListToolbar
            search={list.searchInput}
            onSearchChange={list.setSearchQuery}
            searchPlaceholder="Search itineraries"
            searchLabel="Search itineraries"
            onReset={list.resetFilters}
            scopes={
              <SegmentedControl
                label="Show"
                value={status}
                onChange={(v) => list.setFilter("status", v)}
                options={SCOPES.map((s) => ({ ...s, count: !counts ? undefined : s.value === "active" ? activeCount : counts[s.value] }))}
              />
            }
          />
        }
        empty={
          filtered ? (
            <EmptyState icon="search" title="Nothing here with these filters" action={<Button onClick={list.resetFilters}>Show all</Button>} />
          ) : (
            <EmptyState
              icon="route"
              title="Plan a trip for one guest"
              description="Start from a trip we run and tailor the days, or start blank. The guest gets a link to accept or ask for changes."
              action={
                <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
                  New itinerary
                </Button>
              }
            />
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

      <NewItineraryDialog
        open={creating}
        inquiryId={inquiryId}
        onClose={() => {
          setCreating(false);
          if (inquiryId) router.replace("/admin/itineraries");
        }}
      />
    </>
  );
}
