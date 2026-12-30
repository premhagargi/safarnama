"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client-api";
import { formatDate } from "@/lib/admin/ui/format";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { Badge } from "@/components/admin/ui/Badge";
import { DownloadButton } from "@/components/admin/ui/DownloadButton";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import type { DepartureRow, DepartureState } from "@/lib/admin/departures";
import { DeparturePlanDrawer } from "@/components/admin/departures/DeparturePlanDrawer";

const STATE: Record<DepartureState, { label: string; tone: "green" | "amber" | "red" | "blue" | "neutral" }> = {
  full: { label: "Full", tone: "blue" },
  running: { label: "Will run", tone: "green" },
  below_minimum: { label: "Below minimum", tone: "red" },
  open: { label: "Open", tone: "neutral" },
  past: { label: "Travelled", tone: "neutral" },
};

const range = (d: DepartureRow) => `${formatDate(d.start)} to ${formatDate(d.end)}`;
const seats = (d: DepartureRow) => `${d.sold}${d.held ? ` + ${d.held} unpaid` : ""} of ${d.capacity}`;

function Lists({ d }: { d: DepartureRow }) {
  if (d.bookings === 0) return <span className="text-stone-400">No bookings</span>;
  const base = `/api/admin/departures/${encodeURIComponent(d.id)}/manifest/`;
  return (
    <span className="flex justify-end gap-2">
      <DownloadButton href={base} fallbackName={`${d.tripSlug}-${d.start}-manifest.csv`} what="the traveller list" size="sm">
        Travellers
      </DownloadButton>
      <DownloadButton href={`${base}?as=rooms`} fallbackName={`${d.tripSlug}-${d.start}-rooming.csv`} what="the rooming list" size="sm">
        Rooms
      </DownloadButton>
    </span>
  );
}

/** Every upcoming date: seats sold across its cities, whether it reaches its minimum, and its lists. */
export default function DeparturesPage() {
  const [view, setView] = useState<"upcoming" | "all">("upcoming");
  const [open, setOpen] = useState<DepartureRow | null>(null);
  const query = useQuery({
    queryKey: ["admin", "departures", view] as const,
    queryFn: () => api<{ departures: DepartureRow[] }>(`/api/admin/departures/${view === "all" ? "?past=1" : ""}`),
  });
  const rows = query.data?.departures;
  const below = rows?.filter((d) => d.state === "below_minimum").length ?? 0;

  const columns: Column<DepartureRow>[] = [
    {
      key: "trip",
      header: "Departure",
      render: (d) => (
        <span className="block min-w-0">
          <span className="block truncate font-medium text-stone-900">{d.tripName}</span>
          <span className="block text-xs text-stone-500">{range(d)}</span>
        </span>
      ),
    },
    { key: "cities", header: "From", hideBelow: "md", render: (d) => <span className="text-stone-600">{d.cities.join(", ")}</span> },
    { key: "seats", header: "Seats sold", align: "right", render: (d) => <span className="tabular-nums">{seats(d)}</span> },
    { key: "min", header: "Minimum", align: "right", hideBelow: "lg", render: (d) => <span className="tabular-nums text-stone-600">{d.type === "tour" ? d.minimum : "—"}</span> },
    { key: "state", header: "State", render: (d) => <Badge tone={STATE[d.state].tone} dot>{STATE[d.state].label}</Badge> },
    { key: "lists", header: <span className="sr-only">Lists</span>, align: "right", hideBelow: "sm", render: (d) => <Lists d={d} /> },
  ];

  return (
    <>
      <PageHeader title="Departures" count={rows ? `${rows.length}${below ? `, ${below} below minimum` : ""}` : undefined} />
      <DataTable
        label="Departures"
        columns={columns}
        rows={rows}
        getRowKey={(d) => d.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(d) => setOpen(d)}
        rowLabel={(d) => `Open ${d.tripName}, ${range(d)}`}
        toolbar={
          <SegmentedControl
            label="Which departures"
            value={view}
            onChange={setView}
            options={[
              { value: "upcoming", label: "Upcoming" },
              { value: "all", label: "All" },
            ]}
          />
        }
        empty={<EmptyState title="No departures" description="Trips and their dates live in the trip data." />}
        phoneRow={(d) => ({
          title: d.tripName,
          aside: <span className="tabular-nums">{seats(d)}</span>,
          sub: range(d),
          badge: <Badge tone={STATE[d.state].tone} dot>{STATE[d.state].label}</Badge>,
          action: d.bookings ? <Lists d={d} /> : undefined,
        })}
      />
      <DeparturePlanDrawer departure={open} onClose={() => setOpen(null)} />
    </>
  );
}
