"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { BookingStatus } from "@prisma/client";
import { toast } from "sonner";
import { api } from "@/lib/client-api";
import { adminQueryKeys, invalidateBookingDomain, invalidateRefundDomain } from "@/lib/admin-query";
import { useListFilters } from "@/lib/admin/use-list-filters";
import { getStatusMeta } from "@/lib/admin/status";
import { holdsSeats } from "@/lib/booking-status";
import { crmKeys, invalidateCustomerViews } from "@/lib/admin/ui/query-keys";
import { toastError } from "@/lib/admin/error-toast";
import { formatDate, formatInr, formatRelative, pluralize } from "@/lib/admin/ui/format";
import { useNow } from "@/lib/admin/ui/use-now";
import { useOpenParam } from "@/lib/admin/ui/use-open-param";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DownloadButton } from "@/components/admin/ui/DownloadButton";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { ListToolbar } from "@/components/admin/ui/ListToolbar";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { Button } from "@/components/admin/ui/Button";
import { BookingDrawer } from "@/components/admin/bookings/BookingDrawer";
import { RefundModal } from "@/components/admin/bookings/RefundModal";
import { StatusChangeModal, transitionLabel, type StatusChange, type StatusExtras } from "@/components/admin/bookings/StatusChangeModal";
import { useIntentKey } from "@/lib/use-intent-key";
import type { BookingListItem, BookingListResponse, RefundTarget } from "@/components/admin/bookings/types";

const STATUSES: BookingStatus[] = [
  "PENDING",
  "PAYMENT_INITIATED",
  "CONFIRMED",
  "COMPLETED",
  "REFUND_PENDING",
  "REFUNDED",
  "CANCELLED",
  "EXPIRED",
];

/** Says exactly what changed on the booking, money first. */
function announceStatusChange(change: StatusChange, extras?: StatusExtras) {
  const who = change.guestName;
  if (change.to === "CONFIRMED") {
    if (extras?.received) {
      toast.success(`${formatInr(extras.received.amount)} recorded and ${change.bookingNumber} confirmed`, {
        description: `${who}'s ${pluralize(change.travellers, "seat")} stay locked for them.`,
      });
    } else {
      toast.success(`${change.bookingNumber} confirmed for ${who}`, {
        description: extras?.noPaymentReason ? "No payment recorded. Your reason is in the staff notes." : undefined,
      });
    }
    return;
  }
  if (change.to === "CANCELLED") {
    toast.success(`${change.bookingNumber} cancelled for ${who}`, {
      description: holdsSeats(change.from)
        ? `Nothing was paid, so no refund was needed. The ${pluralize(change.travellers, "seat")} are back on sale.`
        : "Nothing was paid, so no refund was needed.",
    });
    return;
  }
  if (change.to === "COMPLETED") {
    toast.success(`${change.bookingNumber} marked as travelled`, { description: who });
    return;
  }
  toast.success(`${change.bookingNumber}: ${getStatusMeta(change.to).label.toLowerCase()}`, { description: who });
}

/** The booking's own number, without the shared OXD-BK-year prefix: enough to tell rows apart. */
const shortRef = (bookingNumber: string) => bookingNumber.replace(/^OXD-BK-\d{4}-/, "#");
/** "Kutch: Salt and Craft · 19 Feb 2027 · from Mumbai" reads as "Kutch · 19 Feb 2027" on a phone. */
const tripLine = (name: string) => {
  const [trip, ...rest] = name.split(" · ");
  const place = trip.split(":")[0];
  const date = rest.find((r) => /\d{4}/.test(r));
  return date ? `${place} · ${date}` : trip;
};

export default function AdminBookingsPage() {
  const queryClient = useQueryClient();
  const now = useNow();
  const list = useListFilters({ defaultFilters: { status: "all" } });
  const [open, setOpen] = useOpenParam();
  const [statusChange, setStatusChange] = useState<StatusChange | null>(null);
  const [refundTarget, setRefundTarget] = useState<RefundTarget | null>(null);

  const status = list.filters.status;
  const query = useQuery({
    queryKey: adminQueryKeys.bookings({
      page: list.page,
      limit: list.pageSize,
      status: status !== "all" ? status : undefined,
      q: list.debouncedSearch || undefined,
    }),
    queryFn: () => {
      const sp = new URLSearchParams({ page: String(list.page), limit: String(list.pageSize) });
      if (status !== "all") sp.set("status", status);
      if (list.debouncedSearch) sp.set("q", list.debouncedSearch);
      return api<BookingListResponse>(`/api/admin/bookings?${sp.toString()}`);
    },
    placeholderData: keepPreviousData,
  });

  const refreshAfterChange = async (bookingNumber: string) => {
    await Promise.all([
      invalidateBookingDomain(queryClient),
      invalidateCustomerViews(queryClient),
      queryClient.invalidateQueries({ queryKey: crmKeys.bookingDetail(bookingNumber) }),
      queryClient.invalidateQueries({ queryKey: ["admin", "whatsapp"] }),
    ]);
  };

  const statusIntent = useIntentKey();
  const changeStatus = useMutation({
    mutationFn: ({ change, extras }: { change: StatusChange; extras?: StatusExtras }) => {
      const body = { status: change.to, ...extras };
      return api(`/api/admin/bookings/${encodeURIComponent(change.bookingNumber)}`, {
        method: "PATCH",
        body,
        idempotencyKey: statusIntent.keyFor({ bookingNumber: change.bookingNumber, ...body }),
      });
    },
    onSuccess: async (_data, { change, extras }) => {
      statusIntent.reset();
      announceStatusChange(change, extras);
      setStatusChange(null);
      await refreshAfterChange(change.bookingNumber);
    },
    onError: (err, { change, extras }) =>
      toastError(
        extras?.received
          ? `Couldn't record ${formatInr(extras.received.amount)} on ${change.bookingNumber}`
          : `Couldn't ${transitionLabel(change.to).toLowerCase()} ${change.bookingNumber}`,
        err,
        {
          state: `Nothing changed: it's still ${getStatusMeta(change.from).label.toLowerCase()}.`,
          ifUnsure: extras?.received
            ? "The answer was lost on the way back, so the payment may be recorded. Press the button again to find out: it won't be recorded twice."
            : "The answer was lost on the way back, so it may have gone through. Press the button again to find out: it won't happen twice.",
        }
      ),
  });

  const columns: Column<BookingListItem>[] = [
    {
      key: "booking",
      header: "Booking",
      render: (b) => (
        <div className="min-w-0">
          <p className="oxd-num font-medium text-stone-900">{b.bookingNumber}</p>
          <p className="truncate text-xs text-stone-500">{b.package?.name ?? b.packageName}</p>
        </div>
      ),
    },
    {
      key: "guest",
      header: "Lead guest",
      render: (b) => (
        <div className="min-w-0">
          <p className="truncate text-stone-800">{b.guestName}</p>
          <p className="truncate text-xs text-stone-500">{b.guestEmail}</p>
        </div>
      ),
    },
    { key: "status", header: "Status", render: (b) => <StatusBadge status={b.status} /> },
    {
      key: "pax",
      header: "Guests",
      align: "right",
      hideBelow: "md",
      render: (b) => <span className="oxd-num text-stone-700">{b.pax}</span>,
    },
    {
      key: "amount",
      header: "Value",
      align: "right",
      render: (b) => <span className="oxd-num font-medium text-stone-900">{formatInr(b.totalAmountInr)}</span>,
    },
    {
      key: "created",
      header: "Booked",
      align: "right",
      hideBelow: "lg",
      render: (b) => (
        <time dateTime={b.createdAt} title={formatDate(b.createdAt)} className="whitespace-nowrap text-stone-500">
          {formatRelative(b.createdAt, now)}
        </time>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Bookings"
        actions={
          <DownloadButton href="/api/admin/bookings/export/" fallbackName="onex-bookings.csv" what="the bookings export">
            Export CSV
          </DownloadButton>
        }
      />
      <DataTable
        label="Bookings"
        columns={columns}
        rows={query.data?.bookings}
        getRowKey={(b) => b.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(b) => setOpen(b.bookingNumber)}
        rowLabel={(b) => `Open booking ${b.bookingNumber}`}
        phoneRow={(b) => ({
          title: b.guestName,
          aside: formatInr(b.totalAmountInr),
          sub: (
            <>
              <span className="oxd-num">{shortRef(b.bookingNumber)}</span> · {tripLine(b.package?.name ?? b.packageName)}
            </>
          ),
          badge: <StatusBadge status={b.status} />,
        })}
        rowClassName={(b) => (b.bookingNumber === open ? "bg-stone-50" : undefined)}
        toolbar={
          <ListToolbar
            search={list.searchInput}
            onSearchChange={list.setSearchQuery}
            searchPlaceholder="Search bookings"
            searchLabel="Search bookings"
            onReset={list.resetFilters}
            filters={[
              {
                key: "status",
                label: "Booking status",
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
            <EmptyState
              icon="search"
              title="No bookings match these filters"
              description="Try a booking number, the guest's email, or clear the status filter."
              action={<Button onClick={list.resetFilters}>Clear filters</Button>}
            />
          ) : (
            <EmptyState icon="bookings" title="No bookings yet" description="Reservations appear here the moment a guest checks out." />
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

      <BookingDrawer
        bookingNumber={open}
        onClose={() => setOpen(null)}
        onRequestStatus={setStatusChange}
        onRequestRefund={setRefundTarget}
      />
      <StatusChangeModal
        change={statusChange}
        pending={changeStatus.isPending}
        onConfirm={(change, extras) => changeStatus.mutate({ change, extras })}
        onClose={() => setStatusChange(null)}
      />
      <RefundModal
        target={refundTarget}
        onClose={() => setRefundTarget(null)}
        onCompleted={async (result) => {
          await Promise.all([
            refreshAfterChange(result.booking.bookingNumber),
            invalidateRefundDomain(queryClient),
          ]);
        }}
      />
    </>
  );
}
