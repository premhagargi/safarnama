"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { toastError } from "@/lib/admin/error-toast";
import { api } from "@/lib/client-api";
import { adminQueryKeys, invalidateRefundDomain } from "@/lib/admin-query";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { displayReasonLabel, getStatusMeta, REFUND_REASONS } from "@/lib/admin/status";
import { crmKeys, invalidateCustomerViews } from "@/lib/admin/ui/query-keys";
import { fetchPaymentHealth } from "@/lib/admin/ui/health";
import { formatCount, formatInr, formatRelative } from "@/lib/admin/ui/format";
import { useNow } from "@/lib/admin/ui/use-now";
import { useOpenParam } from "@/lib/admin/ui/use-open-param";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { Button } from "@/components/admin/ui/Button";
import { Stat } from "@/components/admin/ui/Stat";
import { RefundDrawer } from "@/components/admin/refunds/RefundDrawer";
import type { RefundListResponse, RefundRecord, RefundSyncResult } from "@/components/admin/refunds/types";
import { useFeedbackFlash } from "@/lib/admin/ui/use-done-flash";

export default function AdminRefundsPage() {
  const queryClient = useQueryClient();
  const now = useNow();
  const list = useListFilters({ defaultFilters: { status: "all", reason: "all", speed: "all" } });
  const [open, setOpen] = useOpenParam();
  const { status, reason, speed } = list.filters;

  const health = useQuery({
    queryKey: crmKeys.paymentHealth(),
    queryFn: fetchPaymentHealth,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const query = useQuery({
    queryKey: adminQueryKeys.refunds({
      page: list.page,
      limit: list.pageSize,
      status: status !== "all" ? status : undefined,
      reason: reason !== "all" ? reason : undefined,
      speed: speed !== "all" ? speed : undefined,
      q: list.debouncedSearch || undefined,
    }),
    queryFn: () => {
      const sp = new URLSearchParams({ page: String(list.page), limit: String(list.pageSize) });
      if (status !== "all") sp.set("status", status);
      if (reason !== "all") sp.set("reason", reason);
      if (speed !== "all") sp.set("speed", speed);
      if (list.debouncedSearch) sp.set("q", list.debouncedSearch);
      return api<RefundListResponse>(`/api/admin/refunds?${sp.toString()}`);
    },
    placeholderData: keepPreviousData,
  });

  const syncFlash = useFeedbackFlash();
  const sync = useMutation({
    mutationFn: (refund: RefundRecord) =>
      api<RefundSyncResult>(`/api/admin/refunds/${encodeURIComponent(refund.id)}/sync`, { method: "POST" }),
    onSuccess: async (res, refund) => {
      toast.success(`${refund.refundNumber}: ${getStatusMeta(res.status).label.toLowerCase()}`, {
        description: res.arn ? `Bank reference ${res.arn}` : "The bank hasn't assigned a reference yet.",
      });
      await Promise.all([invalidateRefundDomain(queryClient), invalidateCustomerViews(queryClient)]);
      syncFlash.succeed();
    },
    onError: (err) => {
      syncFlash.fail();
      toastError("Couldn't refresh the refund from the gateway", err, { state: "The refund itself is unchanged." });
    },
  });

  const summary = query.data?.summary;
  const gateway = health.data;
  const selected = open ? query.data?.refunds.find((r) => r.refundNumber === open) : undefined;

  const columns: Column<RefundRecord>[] = [
    {
      key: "refund",
      header: "Refund",
      render: (r) => (
        <div className="min-w-0">
          <p className="oxd-num font-medium text-stone-900">{r.refundNumber}</p>
          <p className="truncate text-xs text-stone-500">
            {r.leadName} · <span className="oxd-num">{r.bookingNumber}</span>
          </p>
          {/* On a phone the status sits here, so the amount stays on screen. */}
          <div className="mt-1.5 sm:hidden">
            <StatusBadge status={r.status} />
          </div>
        </div>
      ),
    },
    { key: "status", header: "Status", hideBelow: "sm", render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (r) => (
        <div>
          <p className="oxd-num font-medium text-stone-900">{formatInr(r.amount)}</p>
          {r.deductionAmount > 0 && r.status !== "FAILED" && <p className="oxd-num text-xs text-stone-500">{formatInr(r.deductionAmount)} kept</p>}
        </div>
      ),
    },
    {
      key: "arn",
      header: "Bank reference",
      hideBelow: "md",
      render: (r) => (r.arn ? <span className="oxd-num text-stone-700">{r.arn}</span> : <span className="text-stone-500">Pending</span>),
    },
    { key: "reason", header: "Reason", hideBelow: "lg", render: (r) => <span className="text-stone-600">{displayReasonLabel(r.reason)}</span> },
    {
      key: "created",
      header: "Issued",
      align: "right",
      hideBelow: "sm",
      render: (r) => (
        <time dateTime={r.createdAt} className="whitespace-nowrap text-stone-500">
          {formatRelative(r.createdAt, now)}
        </time>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Refunds"
        description="Every refund with its bank reference. Issue new refunds from the booking so seats and policy are handled."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Refunded in total" value={summary ? formatInr(summary.totalRefundedAmount) : "—"} icon="refunds" />
        <Stat label="Fees retained" value={summary ? formatInr(summary.totalDeductionsRetained) : "—"} icon="invoice" />
        <Stat label="Refunds issued" value={summary ? formatCount(summary.totalRefundsCount) : "—"} icon="checkCircle" />
        <Stat
          label="Payment gateway"
          value={!gateway ? "—" : gateway.ok ? (gateway.mode === "live" ? "Live" : "Test mode") : "Down"}
          tone={!gateway ? "neutral" : gateway.ok ? (gateway.mode === "live" ? "good" : "attention") : "critical"}
          hint={
            gateway &&
            (gateway.ok ? `Webhook ${gateway.webhookSecretConfigured ? "configured" : "not configured"}` : gateway.reason)
          }
          icon="activity"
        />
      </div>

      <DataTable
        label="Refunds"
        columns={columns}
        rows={query.data?.refunds}
        getRowKey={(r) => r.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(r) => setOpen(r.refundNumber)}
        rowLabel={(r) => `Open refund ${r.refundNumber}`}
        rowClassName={(r) => (r.status === "FAILED" ? "bg-red-50/40" : undefined)}
        toolbar={
          <ListToolbar
            search={list.searchInput}
            onSearchChange={list.setSearchQuery}
            searchPlaceholder="Refund or booking number, ARN, guest name or email"
            searchLabel="Search refunds"
            onReset={list.resetFilters}
            filters={[
              {
                key: "status",
                label: "Refund status",
                value: status,
                onChange: (v) => list.setFilter("status", v),
                allLabel: "All statuses",
                options: ["PENDING", "PROCESSED", "FAILED"].map((s) => ({ value: s, label: getStatusMeta(s).label })),
              },
              {
                key: "reason",
                label: "Reason",
                value: reason,
                onChange: (v) => list.setFilter("reason", v),
                allLabel: "All reasons",
                options: REFUND_REASONS.map((r) => ({ value: r, label: displayReasonLabel(r) })),
              },
              {
                key: "speed",
                label: "Speed",
                value: speed,
                onChange: (v) => list.setFilter("speed", v),
                allLabel: "Any speed",
                options: [
                  { value: "optimum", label: "Instant" },
                  { value: "normal", label: "Standard" },
                  { value: "offline", label: "Paid back by hand" },
                ],
              },
            ]}
          />
        }
        empty={
          list.debouncedSearch || status !== "all" || reason !== "all" || speed !== "all" ? (
            <EmptyState
              icon="search"
              title="No refunds match these filters"
              action={<Button onClick={list.resetFilters}>Clear filters</Button>}
            />
          ) : (
            <EmptyState icon="refunds" title="No refunds yet" description="Refunds issued from a booking appear here with their bank reference." />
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

      <RefundDrawer
        refundNumber={open}
        refund={selected}
        loading={query.isLoading}
        syncing={sync.isPending}
        syncDone={syncFlash.done}
        syncFailed={syncFlash.failed}
        onSync={(r) => sync.mutate(r)}
        onClose={() => setOpen(null)}
      />
    </>
  );
}
