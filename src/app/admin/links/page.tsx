"use client";

import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { toastError } from "@/lib/admin/error-toast";
import { formatCount, formatDate } from "@/lib/admin/ui/format";
import { LINK_MEDIUMS, sourceLabel, withUtms } from "@/lib/campaign-sources";
import { QrCode } from "@/components/scouts/QrCode";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { Badge } from "@/components/admin/ui/Badge";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { CopyButton } from "@/components/admin/ui/CopyButton";
import { Drawer } from "@/components/admin/ui/Drawer";
import { DetailList, DrawerSection } from "@/components/admin/ui/DetailList";
import { NewLinkDialog } from "@/components/admin/campaigns/NewLinkDialog";
import { campaignApi, type CampaignLinkRow } from "@/components/admin/campaigns/api";

// Links use the address the CRM is open on, so they work before and after the domain moves.
const shortUrl = (l: CampaignLinkRow) => `${window.location.origin}/go/${l.code}/`;
const mediumLabel = (m: string) => LINK_MEDIUMS.find((x) => x.value === m)?.label ?? m;

const COLUMNS: Column<CampaignLinkRow>[] = [
  {
    key: "name",
    header: "Link",
    render: (l) => (
      <div className="min-w-0">
        <p className="truncate font-medium text-stone-900">{l.name}</p>
        <p className="truncate text-xs text-stone-500">
          /go/{l.code} opens {l.path}
        </p>
      </div>
    ),
  },
  { key: "campaign", header: "Campaign", hideBelow: "md", render: (l) => <span className="text-stone-700">{l.campaign}</span> },
  { key: "source", header: "Shared on", hideBelow: "sm", render: (l) => <span className="text-stone-700">{sourceLabel(l.source)}</span> },
  { key: "clicks", header: "Clicks", align: "right", render: (l) => <span className="oxd-num font-medium text-stone-900">{formatCount(l.clicks)}</span> },
  { key: "created", header: "Made", align: "right", hideBelow: "lg", render: (l) => <span className="oxd-num text-stone-600">{formatDate(l.createdAt)}</span> },
];

export default function CampaignLinksPage() {
  const qc = useQueryClient();
  const list = useListFilters({ defaultFilters: { state: "active" } });
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const params = { page: list.page, limit: list.pageSize, state: list.filters.state, q: list.debouncedSearch || undefined };
  const query = useQuery({ queryKey: crmKeys.campaignLinks(params), queryFn: () => campaignApi.links(params), placeholderData: keepPreviousData });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "campaign-links"] });
  const open = query.data?.links.find((l) => l.id === openId) ?? null;
  const filtered = list.debouncedSearch !== "" || list.filters.state !== "active";

  const setArchived = async (l: CampaignLinkRow) => {
    if (busy) return;
    setBusy(true);
    try {
      await campaignApi.setArchived(l.id, !l.archived);
      toast.success(l.archived ? `${l.name} is back on the list` : `${l.name} archived`, {
        description: l.archived ? undefined : "Anyone who still has the link can open it.",
      });
      setOpenId(null);
      await refresh();
    } catch (e) {
      toastError(l.archived ? `Couldn't put ${l.name} back on the list` : `Couldn't archive ${l.name}`, e, { state: "The link is unchanged." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Campaign links"
        actions={
          <>
            <ButtonLink href="/admin/campaigns" variant="secondary" icon="activity" className="max-sm:hidden">
              Results
            </ButtonLink>
            <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
              New link
            </Button>
          </>
        }
      />

      <DataTable
        label="Campaign links"
        phoneRow={(l) => ({
          title: l.name,
          aside: `${formatCount(l.clicks)} ${l.clicks === 1 ? "click" : "clicks"}`,
          sub: `${sourceLabel(l.source)} · /go/${l.code}`,
        })}
        columns={COLUMNS}
        rows={query.data?.links}
        getRowKey={(l) => l.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(l) => setOpenId(l.id)}
        rowLabel={(l) => `Open ${l.name}`}
        toolbar={
          <ListToolbar
            search={list.searchInput}
            onSearchChange={list.setSearchQuery}
            searchPlaceholder="Search links"
            searchLabel="Search links"
            onReset={list.resetFilters}
            scopes={
              <SegmentedControl
                label="Show"
                value={list.filters.state}
                onChange={(v) => list.setFilter("state", v)}
                options={[
                  { value: "active", label: "In use" },
                  { value: "archived", label: "Archived" },
                ]}
              />
            }
          />
        }
        empty={
          filtered ? (
            <EmptyState icon="search" title="No links here" action={<Button onClick={list.resetFilters}>Show links in use</Button>} />
          ) : (
            <EmptyState
              icon="link"
              title="Make your first link"
              description="Start with the one in your Instagram profile. Every visit and booking it brings is counted from then on."
              action={
                <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
                  New link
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

      <NewLinkDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={async (id) => {
          setCreating(false);
          toast.success("Link ready to share", { description: "Copy it or download the QR code below." });
          list.resetFilters();
          await refresh();
          setOpenId(id);
        }}
      />

      <Drawer
        open={open !== null}
        onClose={() => setOpenId(null)}
        title={open?.name ?? ""}
        subtitle={open ? `Made ${formatDate(open.createdAt)}` : undefined}
        badge={open?.archived ? <Badge>Archived</Badge> : undefined}
        footer={
          open && (
            <Button variant="secondary" icon="archive" loading={busy} onClick={() => setArchived(open)}>
              {open.archived ? "Use again" : "Archive"}
            </Button>
          )
        }
      >
        {open && (
          <div className="space-y-3">
            <DrawerSection title="Share this">
              <div className="grid gap-4">
                <div className="flex items-center justify-between gap-3 rounded-lg bg-stone-50 py-2 pl-3 pr-2">
                  <span className="min-w-0 break-all text-[13px] font-medium text-stone-900">{shortUrl(open)}</span>
                  <CopyButton value={shortUrl(open)} label="Copy" what="Link" />
                </div>
                <QrCode value={shortUrl(open)} size={176} name={`onex-${open.code}`} />
              </div>
            </DrawerSection>
            <DrawerSection title="So far">
              <DetailList
                items={[
                  { label: "Clicks", value: formatCount(open.clicks) },
                  { label: "Visits", value: formatCount(open.visits) },
                ]}
              />
            </DrawerSection>
            <DrawerSection title="Details">
              <DetailList
                items={[
                  { label: "Campaign", value: open.campaign },
                  { label: "Version", value: open.content ?? "—" },
                  { label: "Shared on", value: sourceLabel(open.source) },
                  { label: "As a", value: mediumLabel(open.medium) },
                  { label: "Opens", value: open.path, wide: true },
                  {
                    label: "Full address, for ad tools that won't take a short link",
                    wide: true,
                    value: (
                      <span className="flex items-start justify-between gap-2">
                        <span className="min-w-0 break-all text-xs">{`${window.location.origin}${withUtms(open.path, open)}`}</span>
                        <CopyButton value={`${window.location.origin}${withUtms(open.path, open)}`} what="Full address" />
                      </span>
                    ),
                  },
                ]}
              />
            </DrawerSection>
          </div>
        )}
      </Drawer>
    </div>
  );
}
