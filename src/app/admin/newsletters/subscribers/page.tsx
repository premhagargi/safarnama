"use client";

import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { toastError } from "@/lib/admin/error-toast";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { errorMessage } from "@/lib/admin/ui/errors";
import { reportIfSessionExpired } from "@/lib/admin/session-expiry";
import { formatCount, formatDate, formatDateTime } from "@/lib/admin/ui/format";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { Drawer } from "@/components/admin/ui/Drawer";
import { Modal } from "@/components/admin/ui/Modal";
import { DetailList } from "@/components/admin/ui/DetailList";
import { Field, Input } from "@/components/admin/ui/Field";
import { Callout } from "@/components/admin/ui/Callout";
import { subscriberApi } from "@/components/admin/newsletters/api";
import { AddSubscribersDialog } from "@/components/admin/newsletters/AddSubscribersDialog";
import type { Subscriber } from "@/components/admin/newsletters/types";

type Scope = "all" | Subscriber["status"];
const SCOPES: Array<{ value: Scope; label: string }> = [
  { value: "SUBSCRIBED", label: "Subscribed" },
  { value: "UNSUBSCRIBED", label: "Unsubscribed" },
  { value: "BOUNCED", label: "Bounced" },
  { value: "COMPLAINED", label: "Spam reports" },
  { value: "all", label: "All" },
];
const SOURCE: Record<string, string> = { IMPORT: "Added in the CRM", SIGNUP: "Signed up on the site", BOOKING: "Opted in when booking", MEMBER: "Club member" };

export default function SubscribersPage() {
  const qc = useQueryClient();
  const list = useListFilters({ defaultFilters: { status: "SUBSCRIBED" } });
  const status = list.filters.status as Scope;
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const params = { page: list.page, limit: list.pageSize, status: status === "all" ? undefined : status, q: list.debouncedSearch || undefined };
  const query = useQuery({ queryKey: crmKeys.subscribers(params), queryFn: () => subscriberApi.list(params), placeholderData: keepPreviousData });
  const counts = query.data?.counts;
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin", "subscribers"] });
    void qc.invalidateQueries({ queryKey: crmKeys.newsletterAudience() });
  };
  const open = query.data?.subscribers.find((s) => s.id === openId) ?? null;
  const filtered = list.debouncedSearch !== "" || status !== "SUBSCRIBED";

  const columns: Column<Subscriber>[] = [
    {
      key: "who",
      header: "Subscriber",
      render: (s) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-stone-900">{s.name || s.email}</p>
          {s.name && <p className="truncate text-xs text-stone-500">{s.email}</p>}
        </div>
      ),
    },
    { key: "status", header: "Status", render: (s) => <StatusBadge status={s.status} /> },
    { key: "source", header: "Joined from", hideBelow: "md", render: (s) => <span className="text-stone-700">{SOURCE[s.source] ?? s.source}</span> },
    { key: "since", header: "Since", hideBelow: "sm", render: (s) => <span className="oxd-num text-stone-600">{formatDate(s.consentAt ?? s.createdAt)}</span> },
  ];

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Subscribers"
        count={counts ? formatCount(counts.SUBSCRIBED) : undefined}
        actions={
          <>
            <ButtonLink href="/admin/newsletters" variant="secondary" icon="mail" className="max-sm:hidden">
              Newsletters
            </ButtonLink>
            <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>
              Add people
            </Button>
          </>
        }
      />

      <DataTable
        label="Subscribers"
        phoneRow={(s) => ({
          title: s.name || s.email,
          sub: [s.name ? s.email : null, SOURCE[s.source] ?? s.source].filter(Boolean).join(" · "),
          badge: s.status === "SUBSCRIBED" ? undefined : <StatusBadge status={s.status} />,
        })}
        columns={columns}
        rows={query.data?.subscribers}
        getRowKey={(s) => s.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(s) => setOpenId(s.id)}
        rowLabel={(s) => `Open ${s.email}`}
        toolbar={
          <ListToolbar
            search={list.searchInput}
            onSearchChange={list.setSearchQuery}
            searchPlaceholder="Search subscribers"
            searchLabel="Search subscribers"
            onReset={list.resetFilters}
            scopes={
              <SegmentedControl
                label="Show"
                value={status}
                onChange={(v) => list.setFilter("status", v)}
                options={SCOPES.map((s) => ({
                  ...s,
                  count: !counts ? undefined : s.value === "all" ? Object.values(counts).reduce((a, b) => a + b, 0) : counts[s.value],
                }))}
              />
            }
          />
        }
        empty={
          filtered ? (
            <EmptyState icon="search" title="Nobody matches" action={<Button onClick={list.resetFilters}>Show subscribers</Button>} />
          ) : (
            <EmptyState
              icon="customers"
              title="No subscribers yet"
              description="People who tick the newsletter box on the site or when booking land here. You can also add people who asked in person."
              action={
                <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>
                  Add people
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

      <AddSubscribersDialog open={adding} onClose={() => setAdding(false)} onAdded={refresh} />
      <SubscriberDrawer subscriber={open} onClose={() => setOpenId(null)} onChanged={refresh} />
    </div>
  );
}

function SubscriberDrawer({ subscriber: s, onClose, onChanged }: { subscriber: Subscriber | null; onClose: () => void; onChanged: () => void }) {
  const [busy, setBusy] = useState<null | "status" | "erase">(null);
  const [comeBack, setComeBack] = useState(false);
  const [note, setNote] = useState("");
  const [erasing, setErasing] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const reset = () => {
    setComeBack(false);
    setNote("");
    setFailure(null);
  };
  const close = () => {
    if (busy) return;
    reset();
    onClose();
  };

  const setStatus = async (status: "SUBSCRIBED" | "UNSUBSCRIBED") => {
    if (!s || busy) return;
    setBusy("status");
    setFailure(null);
    try {
      await subscriberApi.setStatus(s.id, status, status === "SUBSCRIBED" ? note.trim() : undefined);
      toast.success(status === "SUBSCRIBED" ? `${s.email} is subscribed again` : `${s.email} unsubscribed`, {
        description: status === "SUBSCRIBED" ? "Their consent note is saved." : "They won't get newsletters from now on.",
      });
      reset();
      onChanged();
    } catch (e) {
      reportIfSessionExpired(e);
      setFailure(errorMessage(e, status === "SUBSCRIBED" ? "They weren't added back. Try again." : "They weren't unsubscribed. Try again."));
    } finally {
      setBusy(null);
    }
  };

  const erase = async () => {
    if (!s || busy) return;
    setBusy("erase");
    try {
      await subscriberApi.erase(s.id);
      toast.success(`${s.email} erased`, { description: "Their address and send history are gone." });
      setErasing(false);
      reset();
      onChanged();
      onClose();
    } catch (e) {
      toastError(`Couldn't erase ${s.email}`, e, { state: "Nothing was erased.", ifUnsure: "The answer was lost on the way back, so they may be erased. Refresh the list to check." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Drawer
        open={s !== null}
        onClose={close}
        title={s?.name || s?.email || ""}
        subtitle={s?.name ? s.email : undefined}
        badge={s && <StatusBadge status={s.status} />}
        footer={
          s && (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <Button variant="danger-soft" icon="trash" onClick={() => setErasing(true)} disabled={busy !== null}>
                Erase
              </Button>
              {s.status === "SUBSCRIBED" ? (
                <Button variant="secondary" loading={busy === "status"} onClick={() => setStatus("UNSUBSCRIBED")}>
                  Unsubscribe
                </Button>
              ) : s.status === "UNSUBSCRIBED" && !comeBack ? (
                <Button variant="secondary" onClick={() => setComeBack(true)}>
                  Add back
                </Button>
              ) : s.status === "UNSUBSCRIBED" ? (
                <Button variant="primary" loading={busy === "status"} disabled={!note.trim()} onClick={() => setStatus("SUBSCRIBED")}>
                  Add back
                </Button>
              ) : null}
            </div>
          )
        }
      >
        {s && (
          <div className="grid gap-5">
            <DetailList
              columns={1}
              items={[
                { label: "Joined from", value: SOURCE[s.source] ?? s.source },
                { label: "Consent", value: s.consentAt ? `${formatDateTime(s.consentAt)}${s.consentNote ? ` · ${s.consentNote}` : ""}` : "Not recorded" },
                ...(s.unsubscribedAt ? [{ label: "Unsubscribed", value: formatDateTime(s.unsubscribedAt) }] : []),
                { label: "Club account", value: s.userId ? "Yes, linked to their account" : "No" },
              ]}
            />
            {(s.status === "BOUNCED" || s.status === "COMPLAINED") && (
              <Callout tone="warning">
                {s.status === "BOUNCED" ? "Their address didn't take our email, so we don't send to it." : "They marked a newsletter as spam, so we don't send to them."} This can&apos;t be
                undone from here.
              </Callout>
            )}
            {comeBack && s.status === "UNSUBSCRIBED" && (
              <Field label="How did they ask to come back?" hint="Saved as the record of their consent.">
                {(control) => <Input {...control} data-autofocus value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Replied to our email on 12 Dec" />}
              </Field>
            )}
            <div className="min-h-5" aria-live="assertive">
              {failure && <Callout tone="danger">{failure}</Callout>}
            </div>
          </div>
        )}
      </Drawer>
      <Modal
        open={erasing}
        busy={busy === "erase"}
        onClose={() => setErasing(false)}
        size="sm"
        tone="danger"
        title="Erase this subscriber?"
        description="Their address and every record of what we sent them go for good. Use this when someone asks to be forgotten. To just stop emails, unsubscribe them instead."
        footer={
          <>
            <Button variant="ghost" onClick={() => setErasing(false)} disabled={busy === "erase"}>
              Keep them
            </Button>
            <Button variant="danger" loading={busy === "erase"} onClick={erase}>
              Erase
            </Button>
          </>
        }
      />
    </>
  );
}
