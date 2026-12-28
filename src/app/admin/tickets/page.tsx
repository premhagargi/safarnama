"use client";

import { useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { TicketSla } from "@/lib/admin/contracts";
import { adminQueryKeys } from "@/lib/admin-query";
import { api } from "@/lib/client-api";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { displayCategoryLabel, getStatusMeta } from "@/lib/admin/status";
import { slaRank } from "@/lib/admin/ui/sla";
import { formatCount, formatRelative } from "@/lib/admin/ui/format";
import { useNow } from "@/lib/admin/ui/use-now";
import { useOpenParam } from "@/lib/admin/ui/use-open-param";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { Button } from "@/components/admin/ui/Button";
import { Figures } from "@/components/admin/ui/Figures";
import { SlaPill, WaitingSince } from "@/components/admin/tickets/SlaPill";
import { TicketDrawer } from "@/components/admin/tickets/TicketDrawer";
import { GuestInspectorModal } from "@/components/admin/tickets/GuestInspectorModal";
import type { TicketListResponse, TicketSummaryItem } from "@/components/admin/tickets/types";

type View = "all" | "needs_reply" | "breached";

const STATUSES = ["OPEN", "IN_PROGRESS", "WAITING_ON_CUSTOMER", "RESOLVED", "CLOSED"];
const PRIORITIES = ["URGENT", "HIGH", "MEDIUM", "LOW"];

const VIEW_MATCH: Record<View, (sla: TicketSla) => boolean> = {
  all: () => true,
  needs_reply: (sla) => Boolean(sla.waitingOnTeamSince),
  breached: (sla) => sla.state === "breached" && !sla.firstResponseAt,
};

function isView(value: string): value is View {
  return value === "all" || value === "needs_reply" || value === "breached";
}

export default function AdminTicketsPage() {
  const now = useNow();
  const list = useListFilters({ defaultFilters: { view: "all", status: "all", priority: "all" } });
  const [open, setOpen] = useOpenParam();
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const view: View = isView(list.filters.view) ? list.filters.view : "all";
  const { status, priority } = list.filters;

  const query = useQuery({
    queryKey: adminQueryKeys.tickets({
      page: list.page,
      limit: list.pageSize,
      view: view !== "all" ? view : undefined,
      status: status !== "all" ? status : undefined,
      priority: priority !== "all" ? priority : undefined,
      q: list.debouncedSearch || undefined,
    }),
    queryFn: () => {
      const sp = new URLSearchParams({ page: String(list.page), limit: String(list.pageSize) });
      if (view !== "all") sp.set("view", view);
      if (status !== "all") sp.set("status", status);
      if (priority !== "all") sp.set("priority", priority);
      if (list.debouncedSearch) sp.set("q", list.debouncedSearch);
      return api<TicketListResponse>(`/api/admin/tickets?${sp.toString()}`);
    },
    placeholderData: keepPreviousData,
  });

  // The server filters and orders by SLA; repeat it here so the queue reads right on every page.
  const rows = useMemo(() => {
    const tickets = query.data?.tickets;
    if (!tickets) return undefined;
    const matching = view === "all" ? tickets : tickets.filter((t) => !t.sla || VIEW_MATCH[view](t.sla));
    return matching
      .map((t, i) => ({ t, i }))
      .sort((a, b) => slaRank(a.t.sla) - slaRank(b.t.sla) || a.i - b.i)
      .map(({ t }) => t);
  }, [query.data, view]);

  const summary = query.data?.summary;
  const stats = query.data?.stats;

  const columns: Column<TicketSummaryItem>[] = [
    {
      key: "ticket",
      header: "Ticket",
      render: (t) => (
        <div className="min-w-0 max-w-[13rem] sm:max-w-sm">
          <p className="truncate font-medium text-stone-900">{t.subject}</p>
          <p className="truncate text-xs text-stone-500">
            <span className="oxd-num">{t.ticketNumber}</span> · {t.customerName} · {displayCategoryLabel(t.category)}
          </p>
        </div>
      ),
    },
    {
      key: "sla",
      header: "First reply",
      render: (t) => (
        <div className="flex flex-col items-start gap-1">
          <SlaPill sla={t.sla} />
          <WaitingSince since={t.sla?.waitingOnTeamSince ?? null} />
          {!t.sla && <span className="text-stone-500">—</span>}
        </div>
      ),
    },
    {
      key: "priority",
      header: "Priority",
      hideBelow: "sm",
      render: (t) =>
        t.priority === "URGENT" || t.priority === "HIGH" ? (
          <StatusBadge status={t.priority} />
        ) : (
          <span className="text-stone-500">{getStatusMeta(t.priority).label}</span>
        ),
    },
    { key: "status", header: "Status", hideBelow: "md", render: (t) => <StatusBadge status={t.status} /> },
    {
      key: "booking",
      header: "Booking",
      hideBelow: "lg",
      render: (t) =>
        t.bookingNumber ? (
          <div className="min-w-0 max-w-60">
            <p className="oxd-num text-stone-700">{t.bookingNumber}</p>
            {t.bookingTripName && <p className="truncate text-xs text-stone-500">{t.bookingTripName}</p>}
          </div>
        ) : (
          <span className="text-stone-500">—</span>
        ),
    },
    {
      key: "updated",
      header: "Updated",
      align: "right",
      hideBelow: "md",
      render: (t) => (
        <time dateTime={t.updatedAt} className="whitespace-nowrap text-stone-500">
          {formatRelative(t.updatedAt, now)}
        </time>
      ),
    },
  ];

  const views = [
    { value: "all" as const, label: "All" },
    { value: "needs_reply" as const, label: "Needs reply", count: summary?.awaitingReply },
    { value: "breached" as const, label: "SLA breached", count: summary?.slaBreached },
  ];

  const filtered = list.debouncedSearch || status !== "all" || priority !== "all";

  return (
    <>
      <PageHeader
        title="Support desk"
        actions={
          <Button icon="search" onClick={() => setInspectorOpen(true)}>
            Find by reference
          </Button>
        }
      />

      {/* Phones get the same counts on the queue tabs below, so the figures stay off them. */}
      {(summary || stats) && (
        <div className="hidden sm:block">
        <Figures
          label="Support desk today"
          items={[
            ...(summary
              ? [
                  { label: "Waiting on our reply", value: formatCount(summary.awaitingReply), tone: summary.awaitingReply > 0 ? ("attention" as const) : undefined },
                  { label: "First reply late", value: formatCount(summary.slaBreached), tone: summary.slaBreached > 0 ? ("critical" as const) : undefined },
                ]
              : []),
            ...(stats
              ? [
                  { label: "Urgent and open", value: formatCount(stats.urgent), tone: stats.urgent > 0 ? ("critical" as const) : undefined },
                  { label: "Resolved today", value: formatCount(stats.resolvedToday) },
                ]
              : []),
          ]}
        />
        </div>
      )}

      <DataTable
        label="Support tickets"
        phoneRow={(t) => ({
          title: t.subject,
          aside: (
            <time dateTime={t.updatedAt} className="text-[12.5px] font-normal text-stone-500">
              {formatRelative(t.updatedAt, now)}
            </time>
          ),
          sub: `${t.customerName} · ${displayCategoryLabel(t.category)}`,
          badge: t.sla?.waitingOnTeamSince || t.sla?.state === "breached" ? <SlaPill sla={t.sla} /> : <StatusBadge status={t.status} />,
        })}
        columns={columns}
        rows={rows}
        getRowKey={(t) => t.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(t) => setOpen(t.ticketNumber)}
        rowLabel={(t) => `Open ticket ${t.ticketNumber}: ${t.subject}`}
        rowClassName={(t) =>
          slaRank(t.sla) === 0 ? "bg-red-50/50" : slaRank(t.sla) <= 2 ? "bg-amber-50/40" : undefined
        }
        toolbar={
          <ListToolbar
            search={list.searchInput}
            onSearchChange={list.setSearchQuery}
            searchPlaceholder="Search tickets"
            searchLabel="Search tickets"
            onReset={list.resetFilters}
            scopes={
              <SegmentedControl label="Ticket queue" options={views} value={view} onChange={(v) => list.setFilter("view", v)} />
            }
            filters={[
              {
                key: "status",
                label: "Ticket status",
                value: status,
                onChange: (v) => list.setFilter("status", v),
                allLabel: "All statuses",
                options: STATUSES.map((s) => ({ value: s, label: getStatusMeta(s).label })),
              },
              {
                key: "priority",
                label: "Priority",
                value: priority,
                onChange: (v) => list.setFilter("priority", v),
                allLabel: "All priorities",
                options: PRIORITIES.map((p) => ({ value: p, label: getStatusMeta(p).label })),
              },
            ]}
          />
        }
        empty={
          filtered ? (
            <EmptyState
              icon="search"
              title="No tickets match these filters"
              action={<Button onClick={list.resetFilters}>Clear filters</Button>}
            />
          ) : view === "all" ? (
            <EmptyState icon="support" title="No tickets yet" description="Guest requests from the site and email land here." />
          ) : (
            <EmptyState
              icon="checkCircle"
              title={view === "needs_reply" ? "Nobody is waiting on us" : "No SLA breaches"}
              description="Every guest has had a timely reply."
            />
          )
        }
        pagination={
          query.data && {
            page: query.data.page,
            pageSize: query.data.limit,
            total: query.data.total,
            totalPages: query.data.pages,
            onPageChange: list.setPage,
            onPageSizeChange: list.setPageSize,
          }
        }
      />

      <TicketDrawer ticketNumber={open} onClose={() => setOpen(null)} />
      <GuestInspectorModal open={inspectorOpen} onClose={() => setInspectorOpen(false)} />
    </>
  );
}
