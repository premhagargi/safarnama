"use client";

import { useMemo, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/client-api";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { getStatusMeta } from "@/lib/admin/status";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { formatRelative } from "@/lib/admin/ui/format";
import { useNow } from "@/lib/admin/ui/use-now";
import { useOpenParam } from "@/lib/admin/ui/use-open-param";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { InvitationDrawer } from "@/components/admin/members/InvitationDrawer";
import { AcceptInvitationModal } from "@/components/admin/members/AcceptInvitationModal";
import { DeclineInvitationModal } from "@/components/admin/members/DeclineInvitationModal";
import type { ClubInvitation } from "@/components/admin/members/types";

const STATUSES = ["NEW", "CONTACTED", "APPROVED", "DECLINED"];

function matches(inv: ClubInvitation, q: string): boolean {
  const needle = q.toLowerCase();
  return [inv.name, inv.phone, inv.email, inv.city, inv.wishlist, inv.passSerial].some((v) => v?.toLowerCase().includes(needle));
}

export default function AdminClubInvitationsPage() {
  const queryClient = useQueryClient();
  const now = useNow();
  const list = useListFilters({ defaultFilters: { status: "all" } });
  const [open, setOpen] = useOpenParam();
  const [accepting, setAccepting] = useState<ClubInvitation | null>(null);
  const [declining, setDeclining] = useState<ClubInvitation | null>(null);
  const status = list.filters.status;

  const query = useQuery({
    queryKey: crmKeys.invitations(status),
    queryFn: () =>
      api<{ invitations: ClubInvitation[]; total: number }>(
        `/api/admin/club/invitations${status !== "all" ? `?status=${encodeURIComponent(status)}` : ""}`
      ),
    placeholderData: keepPreviousData,
  });

  // The invitations endpoint has no search, so filter the loaded list here.
  const rows = useMemo(() => {
    const all = query.data?.invitations;
    if (!all || !list.debouncedSearch) return all;
    return all.filter((inv) => matches(inv, list.debouncedSearch));
  }, [query.data, list.debouncedSearch]);

  const selected = open ? query.data?.invitations.find((i) => i.id === open) ?? null : null;

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin", "club-invitations"] });
  };

  const columns: Column<ClubInvitation>[] = [
    {
      key: "name",
      header: "Applicant",
      render: (inv) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-stone-900">{inv.name}</p>
          <p className="oxd-num truncate text-xs text-stone-500">{inv.phone ?? inv.email ?? "No contact details"}</p>
        </div>
      ),
    },
    {
      key: "wishlist",
      header: "Wants to go",
      hideBelow: "md",
      render: (inv) => (
        <div className="min-w-0">
          <p className="max-w-56 truncate text-stone-700">{inv.wishlist || "—"}</p>
          {inv.city && <p className="truncate text-xs text-stone-500">From {inv.city}</p>}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (inv) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge status={inv.status} />
          {inv.passSerial && <span className="oxd-num text-xs text-stone-500">{inv.passSerial}</span>}
        </div>
      ),
    },
    {
      key: "created",
      header: "Requested",
      align: "right",
      hideBelow: "sm",
      render: (inv) => (
        <time dateTime={inv.createdAt} className="whitespace-nowrap text-stone-500">
          {formatRelative(inv.createdAt, now)}
        </time>
      ),
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      render: (inv) =>
        inv.status === "NEW" || inv.status === "CONTACTED" ? (
          <Button
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setAccepting(inv);
            }}
          >
            Accept
          </Button>
        ) : null,
    },
  ];

  return (
    <>
      <PageHeader
        title="Club invitations"
        actions={
          <ButtonLink href="/admin/members/lookup" icon="search" className="max-sm:hidden">
            Member lookup
          </ButtonLink>
        }
      />
      <DataTable
        label="Club invitation requests"
        phoneRow={(inv) => ({
          title: inv.name,
          sub: [inv.wishlist, inv.city].filter(Boolean).join(" · ") || inv.phone || inv.email || "No details",
          badge: <StatusBadge status={inv.status} />,
          action:
            inv.status === "NEW" || inv.status === "CONTACTED" ? (
              <Button size="sm" onClick={() => setAccepting(inv)}>
                Accept
              </Button>
            ) : undefined,
        })}
        columns={columns}
        rows={rows}
        getRowKey={(inv) => inv.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(inv) => setOpen(inv.id)}
        rowLabel={(inv) => `Open request from ${inv.name}`}
        rowClassName={(inv) => (inv.status === "NEW" ? "bg-amber-50/40" : undefined)}
        toolbar={
          <ListToolbar
            search={list.searchInput}
            onSearchChange={list.setSearchQuery}
            searchPlaceholder="Search invitations"
            searchLabel="Search club requests"
            onReset={list.resetFilters}
            filters={[
              {
                key: "status",
                label: "Status",
                value: status,
                onChange: (v) => list.setFilter("status", v),
                allLabel: "All statuses",
                options: STATUSES.map((s) => ({ value: s, label: getStatusMeta(s).label })),
              },
            ]}
          />
        }
        empty={
          list.debouncedSearch || status !== "all" ? (
            <EmptyState icon="search" title="No requests match these filters" action={<Button onClick={list.resetFilters}>Clear filters</Button>} />
          ) : (
            <EmptyState icon="members" title="No club requests yet" description="Requests from the club page appear here." />
          )
        }
      />

      <InvitationDrawer invitation={selected} onClose={() => setOpen(null)} onAccept={setAccepting} onDecline={setDeclining} />
      <AcceptInvitationModal
        invitation={accepting}
        onClose={() => setAccepting(null)}
        onAccepted={async ({ passSerial, emailSent, targetEmail }) => {
          toast.success(`Pass ${passSerial} issued`, {
            description: emailSent ? `Welcome pack sent to ${targetEmail}.` : "No email was sent. Share the pass number with them yourself.",
          });
          await refresh();
        }}
      />
      <DeclineInvitationModal
        invitation={declining}
        onClose={() => setDeclining(null)}
        onDeclined={async (inv) => {
          toast.success(`${inv.name}'s request declined`);
          setOpen(null);
          await refresh();
        }}
      />
    </>
  );
}
