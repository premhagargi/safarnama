"use client";

import React, { useState, useCallback, useMemo } from "react";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { adminQueryKeys, invalidateTicketDomain } from "@/lib/admin-query";
import { api, ApiError } from "@/lib/client-api";
import { CrmDataTable, Column } from "@/components/admin/crm/CrmDataTable";
import { CrmFilterBar, FilterOption } from "@/components/admin/crm/CrmFilterBar";
import { CrmSlideOver } from "@/components/admin/crm/CrmSlideOver";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import { rupees } from "@/lib/format";
import { toast } from "sonner";

interface TicketMessage {
  id: string;
  senderRole: string;
  senderName: string;
  senderEmail?: string;
  message: string;
  isInternalNote?: boolean;
  createdAt: string;
}

interface TicketRefund {
  id: string;
  refundNumber: string;
  gatewayRefundId: string | null;
  arn: string | null;
  amount: number;
  deductionAmount: number;
  currency: string;
  status: "PENDING" | "PROCESSED" | "FAILED";
  speed: string;
  reason: string;
  adminNotes: string | null;
  policyApplied: string | null;
  seatsRestored: number;
  createdAt: string;
}

interface TicketBooking {
  id: string;
  bookingNumber: string;
  status: string;
  travellers: number;
  leadName: string;
  leadEmail: string;
  leadPhone: string;
  totalAmount: number;
  referralCode?: string | null;
  packageName: string;
  destination: string;
  duration: string;
  createdAt: string;
  payments: Array<{
    status: string;
    amount: number;
    paymentMethod: string | null;
    gatewayPaymentId: string | null;
    gatewayOrderId: string | null;
    createdAt: string;
  }>;
  refunds: TicketRefund[];
}

interface DeepTicketDetail {
  id: string;
  ticketNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  subject: string;
  category: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "OPEN" | "IN_PROGRESS" | "WAITING_ON_CUSTOMER" | "RESOLVED" | "CLOSED";
  assignedTo: string | null;
  resolutionNotes: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  booking: TicketBooking | null;
  messages: TicketMessage[];
}

interface TicketSummaryItem {
  id: string;
  ticketNumber: string;
  customerName: string;
  customerEmail: string;
  subject: string;
  category: string;
  priority: string;
  status: "OPEN" | "RESOLVED" | "CLOSED";
  bookingNumber: string | null;
  bookingTripName: string | null;
  messageCount: number;
  createdAt: string;
}

interface LookupResult {
  query: string;
  totalMatches: number;
  bookings: Array<{
    id: string;
    bookingNumber: string;
    status: string;
    travellers: number;
    leadName: string;
    leadEmail: string;
    leadPhone: string;
    totalAmount: number;
    package: { name: string; destination: string };
    createdAt: string;
    payments: Array<{ id: string; status: string; amount: number; gatewayPaymentId: string | null }>;
    refunds: TicketRefund[];
    tickets: Array<{ ticketNumber: string; subject: string; status: string; priority: string }>;
  }>;
  refunds: Array<{
    id: string;
    refundNumber: string;
    gatewayRefundId: string | null;
    arn: string | null;
    amount: number;
    status: string;
    speed: string;
    bookingNumber: string;
    leadName: string;
    leadEmail: string;
    tripName: string;
    createdAt: string;
  }>;
  tickets: Array<{
    ticketNumber: string;
    subject: string;
    status: string;
    priority: string;
    customerName: string;
    customerEmail: string;
    bookingNumber: string | null;
  }>;
}

export default function AdminTicketsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  // Slide-over drawer state
  const [selectedTicketNumber, setSelectedTicketNumber] = useState<string | null>(null);
  const [deepTicket, setDeepTicket] = useState<DeepTicketDetail | null>(null);
  const [loadingDeep, setLoadingDeep] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  // Message composer state
  const [replyBody, setReplyBody] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [closing, setClosing] = useState(false);
  const [syncingRefundId, setSyncingRefundId] = useState<string | null>(null);
  const [copiedArnToast, setCopiedArnToast] = useState(false);

  // 360° Inspector Modal state
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [inspectorQuery, setInspectorQuery] = useState("");
  const [inspectorSearching, setInspectorSearching] = useState(false);
  const [inspectorResults, setInspectorResults] = useState<LookupResult | null>(null);
  const [inspectorError, setInspectorError] = useState<string | null>(null);

  const { data: ticketsResponse, isLoading, isFetching, refetch } = useQuery({
    queryKey: adminQueryKeys.tickets({
      page,
      limit: pageSize,
      status: statusFilter !== "all" ? statusFilter : undefined,
      priority: priorityFilter !== "all" ? priorityFilter : undefined,
      q: searchQuery.trim() || undefined,
    }),
    queryFn: async () => {
      const sp = new URLSearchParams();
      sp.set("page", String(page));
      sp.set("limit", String(pageSize));
      if (statusFilter !== "all") sp.set("status", statusFilter);
      if (priorityFilter !== "all") sp.set("priority", priorityFilter);
      if (searchQuery.trim()) sp.set("q", searchQuery.trim());
      const res = await api<{
        total?: number;
        pages?: number;
        page?: number;
        limit?: number;
        tickets?: TicketSummaryItem[];
        items?: TicketSummaryItem[];
      }>(`/api/admin/tickets?${sp.toString()}`);
      return res;
    },
    placeholderData: keepPreviousData,
  });

  const tickets: TicketSummaryItem[] = ticketsResponse?.tickets || ticketsResponse?.items || [];
  const totalRecords = ticketsResponse?.total ?? tickets.length;
  const totalPages = ticketsResponse?.pages ?? Math.max(1, Math.ceil(totalRecords / pageSize));

  // Deep ticket fetcher
  const fetchDeepTicket = useCallback(async (ticketNumber: string) => {
    setLoadingDeep(true);
    setDrawerError(null);
    try {
      const res = await api<{ ticket: DeepTicketDetail }>(`/api/admin/tickets/${ticketNumber}`);
      setDeepTicket(res.ticket);
    } catch (err) {
      setDrawerError(err instanceof ApiError ? err.message : "Failed to load ticket details");
    } finally {
      setLoadingDeep(false);
    }
  }, []);

  const handleOpenTicketDrawer = (ticket: TicketSummaryItem) => {
    setSelectedTicketNumber(ticket.ticketNumber);
    fetchDeepTicket(ticket.ticketNumber);
  };

  const handleCloseDrawer = () => {
    setSelectedTicketNumber(null);
    setDeepTicket(null);
    setReplyBody("");
    setIsInternalNote(false);
    setDrawerError(null);
  };

  // Send reply or internal note
  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deepTicket || !replyBody.trim()) return;
    setSendingReply(true);
    setDrawerError(null);

    try {
      const res = await api<TicketMessage>(
        `/api/admin/tickets/${deepTicket.ticketNumber}/messages`,
        {
          body: {
            message: replyBody.trim(),
            isInternalNote,
            senderName: "Operations Concierge",
          },
        }
      );

      setDeepTicket((prev) =>
        prev
          ? {
              ...prev,
              messages: [...prev.messages, res],
            }
          : null
      );
      setReplyBody("");
      setIsInternalNote(false);
      toast.success(isInternalNote ? "Internal Concierge Note Added" : "Response Dispatched to Traveler", {
        description: `Logged in Ticket #${deepTicket.ticketNumber} thread.`,
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to post message.";
      setDrawerError(msg);
      toast.error("Message Send Failed", { description: msg });
    } finally {
      setSendingReply(false);
    }
  };

  // Close ticket
  const handleCloseTicket = async () => {
    if (!deepTicket) return;
    setClosing(true);
    setDrawerError(null);

    try {
      await api(`/api/admin/tickets/${deepTicket.ticketNumber}/close`, {
        body: { resolutionNotes: "Closed by operations team" },
      });
      setDeepTicket((prev) => (prev ? { ...prev, status: "CLOSED" } : null));
      await invalidateTicketDomain(queryClient);
      toast.success("Ticket Resolved & Closed", {
        description: `Ticket #${deepTicket.ticketNumber} has been resolved.`,
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to close ticket.";
      setDrawerError(msg);
      toast.error("Ticket Close Failed", { description: msg });
    } finally {
      setClosing(false);
    }
  };

  // Update status or priority
  const handleUpdateTicketMeta = async (fields: {
    status?: DeepTicketDetail["status"];
    priority?: DeepTicketDetail["priority"];
  }) => {
    if (!deepTicket) return;
    try {
      await api(`/api/admin/tickets/${deepTicket.ticketNumber}`, {
        method: "PATCH",
        body: fields,
      });
      setDeepTicket((prev) => (prev ? { ...prev, ...fields } : null));
      await invalidateTicketDomain(queryClient);
      toast.success("Ticket Details Updated", {
        description: Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join(" · "),
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to update ticket.";
      setDrawerError(msg);
      toast.error("Ticket Update Failed", { description: msg });
    }
  };

  // Reconcile Live Bank ARN via Razorpay
  const handleSyncRefund = async (refundId: string) => {
    setSyncingRefundId(refundId);
    setDrawerError(null);
    try {
      await api(`/api/admin/refunds/${refundId}/sync`, { method: "POST" });
      if (deepTicket) {
        await fetchDeepTicket(deepTicket.ticketNumber);
      }
      toast.success("Gateway Reconciled", {
        description: "Latest ARN and refund status acquired.",
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to sync gateway status.";
      setDrawerError(msg);
      toast.error("Gateway Sync Failed", { description: msg });
    } finally {
      setSyncingRefundId(null);
    }
  };

  // Quick insert refund info into reply
  const handleInsertRefundInfo = (rf: TicketRefund) => {
    if (!deepTicket) return;
    const speedLabel = rf.speed === "optimum" ? "Instant IMPS/UPI" : "Standard 3–5 Day Bank Clearance";
    const text = `Dear ${deepTicket.customerName},\n\nYour refund of ₹${rf.amount.toLocaleString("en-IN")} has been disbursed.\n• Refund Number: ${rf.refundNumber}\n• Gateway Reference: ${rf.gatewayRefundId || "Pending"}\n• Transfer Speed: ${speedLabel}\n• Bank ARN: ${rf.arn || "Generating ARN"}\n\nPlease share this Bank ARN reference with your bank if the amount does not reflect in your account within the standard clearing window.`;
    setReplyBody(text);
  };

  // Run 360° Status Inspector Search
  const handleRunInspector = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = inspectorQuery.trim();
    if (!q) return;

    setInspectorSearching(true);
    setInspectorError(null);
    try {
      const res = await api<LookupResult>(`/api/admin/lookup?q=${encodeURIComponent(q)}`);
      setInspectorResults(res);
      if (res.totalMatches === 0) {
        setInspectorError("No bookings, refunds, or tickets found matching this query.");
      }
    } catch (err) {
      setInspectorError(err instanceof ApiError ? err.message : "Status search failed.");
    } finally {
      setInspectorSearching(false);
    }
  };

  const filterOptions: FilterOption[] = [
    {
      key: "status",
      label: "Status",
      value: statusFilter,
      onChange: (val) => {
        setStatusFilter(val);
        setPage(1);
      },
      options: [
        { label: "Open", value: "OPEN" },
        { label: "Resolved", value: "RESOLVED" },
        { label: "Closed", value: "CLOSED" },
      ],
    },
    {
      key: "priority",
      label: "Priority",
      value: priorityFilter,
      onChange: (val) => {
        setPriorityFilter(val);
        setPage(1);
      },
      options: [
        { label: "Urgent", value: "URGENT" },
        { label: "High", value: "HIGH" },
        { label: "Medium", value: "MEDIUM" },
        { label: "Low", value: "LOW" },
      ],
    },
  ];

  const columns: Column<TicketSummaryItem>[] = [
    {
      key: "ticketNumber",
      header: "Ticket #",
      sortable: true,
      render: (row) => (
        <div>
          <span className="font-mono font-bold text-slate-900 tracking-wider text-xs">
            {row.ticketNumber}
          </span>
          <p className="text-[0.6875rem] text-slate-400 font-mono">
            {new Date(row.createdAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
            })}
          </p>
        </div>
      ),
    },
    {
      key: "subject",
      header: "Subject & Guest",
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900 text-xs truncate max-w-[240px]">{row.subject}</p>
          <p className="text-[0.6875rem] text-slate-500 font-mono truncate max-w-[200px]">
            {row.customerName} ({row.customerEmail})
          </p>
        </div>
      ),
    },
    {
      key: "bookingNumber",
      header: "Linked Booking",
      render: (row) =>
        row.bookingNumber ? (
          <div>
            <span className="rounded bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 font-mono text-[0.6875rem] font-bold text-indigo-700">
              {row.bookingNumber}
            </span>
            {row.bookingTripName && (
              <p className="text-[0.6875rem] text-slate-400 truncate max-w-[150px] mt-0.5">
                {row.bookingTripName}
              </p>
            )}
          </div>
        ) : (
          <span className="text-slate-400 text-xs">—</span>
        ),
    },
    {
      key: "category",
      header: "Category",
      sortable: true,
      render: (row) => (
        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[0.6875rem] font-medium text-slate-700 capitalize">
          {row.category.toLowerCase().replace(/_/g, " ")}
        </span>
      ),
    },
    {
      key: "priority",
      header: "Priority",
      sortable: true,
      render: (row) => {
        const pColors: Record<string, string> = {
          URGENT: "bg-rose-50 text-rose-700 border-rose-200 font-bold",
          HIGH: "bg-amber-50 text-amber-700 border-amber-200",
          MEDIUM: "bg-blue-50 text-blue-700 border-blue-200",
          LOW: "bg-slate-100 text-slate-700 border-slate-200",
        };
        return (
          <span
            className={`inline-block rounded border px-1.5 py-0.2 font-mono text-[0.625rem] uppercase ${
              pColors[row.priority] || "bg-slate-100 text-slate-700"
            }`}
          >
            {row.priority}
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      render: (row) => {
        const sColors: Record<string, string> = {
          OPEN: "bg-emerald-50 text-emerald-700 border-emerald-200",
          RESOLVED: "bg-blue-50 text-blue-700 border-blue-200",
          CLOSED: "bg-slate-100 text-slate-600 border-slate-200",
        };
        return (
          <span
            className={`inline-block rounded-md border px-2 py-0.5 font-mono text-[0.6875rem] font-semibold uppercase ${
              sColors[row.status] || "bg-slate-100 text-slate-600"
            }`}
          >
            {row.status}
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Support Desk</h1>
          <p className="text-xs text-slate-500">
            Guest assistance dispatch, itinerary modification tickets, and live payment/refund reconciliation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* 360° Inspector Button */}
          <button
            type="button"
            onClick={() => setIsInspectorOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 shadow-2xs cursor-pointer"
          >
            <Icon name="search" size={14} />
            <span>360° Guest &amp; Refund Inspector</span>
          </button>

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs cursor-pointer disabled:opacity-60"
          >
            {isFetching ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      <CrmFilterBar
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setPage(1);
        }}
        searchPlaceholder="Filter tickets by number, subject, user email, booking reference…"
        filters={filterOptions}
        onResetFilters={() => {
          setSearchQuery("");
          setStatusFilter("all");
          setPriorityFilter("all");
          setPage(1);
        }}
      />

      <CrmDataTable
        columns={columns}
        data={tickets}
        keyField="id"
        isLoading={isLoading}
        emptyMessage="No support tickets found matching the selected filters."
        onRowClick={(row) => handleOpenTicketDrawer(row)}
        serverPagination={{
          page,
          pageSize,
          total: totalRecords,
          totalPages,
          onPageChange: (p) => setPage(p),
          onPageSizeChange: (s) => {
            setPageSize(s);
            setPage(1);
          },
        }}
      />

      {/* ── Slide-over Ticket Thread Drawer ────────────────────── */}
      <CrmSlideOver
        isOpen={Boolean(selectedTicketNumber)}
        onClose={handleCloseDrawer}
        title={deepTicket?.subject || "Support Ticket"}
        subtitle={deepTicket?.ticketNumber ? `Ticket: ${deepTicket.ticketNumber}` : undefined}
        badge={
          deepTicket?.status ? (
            <span
              className={`rounded-md border px-2 py-0.5 text-[0.6875rem] font-bold uppercase ${
                deepTicket.status === "OPEN"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : deepTicket.status === "CLOSED"
                  ? "bg-slate-100 text-slate-600 border-slate-200"
                  : "bg-blue-50 text-blue-700 border-blue-200"
              }`}
            >
              {deepTicket.status}
            </span>
          ) : undefined
        }
        footer={
          deepTicket && deepTicket.status !== "CLOSED" ? (
            <button
              type="button"
              disabled={closing}
              onClick={handleCloseTicket}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              {closing ? "Closing…" : "Mark Ticket Closed"}
            </button>
          ) : undefined
        }
      >
        {loadingDeep && (
          <div className="py-16 text-center text-slate-400">
            <Spinner size={24} className="mx-auto mb-2 text-indigo-600" />
            <p className="text-xs">Loading deep guest dossier…</p>
          </div>
        )}

        {drawerError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 mb-4">
            {drawerError}
          </div>
        )}

        {!loadingDeep && deepTicket && (
          <div className="space-y-6 text-xs text-slate-700">
            {/* Guest & Meta Bar */}
            <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
              <div>
                <span className="text-[0.6875rem] text-slate-400 block font-mono">Guest</span>
                <p className="font-semibold text-slate-900 mt-0.5">{deepTicket.customerName}</p>
                <p className="text-[0.6875rem] text-slate-500 font-mono">{deepTicket.customerEmail}</p>
                {deepTicket.customerPhone && (
                  <p className="text-[0.6875rem] text-slate-500 font-mono">{deepTicket.customerPhone}</p>
                )}
              </div>
              <div className="space-y-2">
                <div>
                  <span className="text-[0.6875rem] text-slate-400 block font-mono">Priority</span>
                  <select
                    value={deepTicket.priority}
                    onChange={(e) =>
                      handleUpdateTicketMeta({
                        priority: e.target.value as DeepTicketDetail["priority"],
                      })
                    }
                    className="mt-0.5 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-900 outline-none"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </div>
                <div>
                  <span className="text-[0.6875rem] text-slate-400 block font-mono">Status</span>
                  <select
                    value={deepTicket.status}
                    onChange={(e) =>
                      handleUpdateTicketMeta({
                        status: e.target.value as DeepTicketDetail["status"],
                      })
                    }
                    className="mt-0.5 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-900 outline-none"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="IN_PROGRESS">IN PROGRESS</option>
                    <option value="WAITING_ON_CUSTOMER">WAITING ON CUSTOMER</option>
                    <option value="RESOLVED">RESOLVED</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </div>
              </div>
            </div>

            {/* ── Linked Booking & Live Refund Dossier ─────────────── */}
            {deepTicket.booking && (
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-indigo-100 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs text-indigo-950">
                      {deepTicket.booking.bookingNumber}
                    </span>
                    <span className="rounded bg-indigo-100 px-1.5 py-0.2 font-mono text-[0.625rem] font-bold text-indigo-800 uppercase">
                      {deepTicket.booking.status}
                    </span>
                  </div>
                  <span className="font-semibold text-indigo-950 text-xs">
                    {rupees(deepTicket.booking.totalAmount)}
                  </span>
                </div>

                <div className="text-[0.75rem] text-slate-600">
                  <p className="font-medium text-slate-900">
                    {deepTicket.booking.packageName} · {deepTicket.booking.destination} ({deepTicket.booking.duration})
                  </p>
                  <p className="text-[0.6875rem] text-slate-500 mt-0.5">
                    {deepTicket.booking.travellers} traveller(s) · Booked on{" "}
                    {new Date(deepTicket.booking.createdAt).toLocaleDateString("en-IN")}
                  </p>
                </div>

                {/* Refund Status & Bank ARN Box */}
                {deepTicket.booking.refunds && deepTicket.booking.refunds.length > 0 ? (
                  <div className="space-y-2 pt-2 border-t border-indigo-100">
                    <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-purple-900 block">
                      Disbursed Refund &amp; Reversal
                    </span>
                    {deepTicket.booking.refunds.map((rf) => (
                      <div
                        key={rf.id}
                        className="rounded-lg border border-purple-200 bg-purple-50/80 p-3 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-purple-950 text-[0.6875rem]">
                            {rf.refundNumber}
                          </span>
                          <span className="rounded bg-purple-200 px-1.5 py-0.2 text-[0.625rem] font-bold text-purple-900 uppercase">
                            {rf.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[0.6875rem] font-mono">
                          <div>
                            <span className="text-purple-700 block">Disbursed:</span>
                            <span className="font-bold text-emerald-700 font-sans text-xs">
                              ₹{rf.amount.toLocaleString("en-IN")}
                            </span>
                          </div>
                          <div>
                            <span className="text-purple-700 block">Speed:</span>
                            <span className="text-purple-950 font-sans">
                              {rf.speed === "optimum" ? "⚡ Instant Payout" : "Standard Banking"}
                            </span>
                          </div>
                        </div>

                        {/* ARN & Actions */}
                        <div className="rounded border border-purple-200 bg-white p-2 text-[0.6875rem] space-y-1">
                          <span className="text-slate-400 block font-mono">Bank ARN (Acquiring Reference)</span>
                          <p className="font-mono font-bold text-slate-900 text-xs">
                            {rf.arn || "Awaiting Gateway ARN"}
                          </p>
                        </div>

                        {/* Quick action buttons */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={syncingRefundId === rf.id}
                            onClick={() => handleSyncRefund(rf.id)}
                            className="inline-flex items-center gap-1 rounded border border-purple-300 bg-white px-2 py-1 text-[0.6875rem] font-semibold text-purple-800 hover:bg-purple-100 cursor-pointer disabled:opacity-50"
                          >
                            {syncingRefundId === rf.id ? (
                              <Spinner size={10} />
                            ) : (
                              <Icon name="refresh" size={10} />
                            )}
                            <span>Reconcile Gateway ARN</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleInsertRefundInfo(rf)}
                            className="rounded border border-purple-300 bg-purple-100 px-2 py-1 text-[0.6875rem] font-semibold text-purple-900 hover:bg-purple-200 cursor-pointer"
                          >
                            Insert ARN into Reply ↵
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-2.5">
                    <span className="text-[0.6875rem] text-slate-500">
                      No refund has been disbursed for this booking yet.
                    </span>
                    <a
                      href="/admin/bookings"
                      className="text-[0.6875rem] font-semibold text-indigo-600 hover:underline"
                    >
                      Open in Bookings →
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* Messages Thread */}
            <div className="space-y-3">
              <h4 className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400">
                Conversation Thread ({deepTicket.messages?.length || 0})
              </h4>
              <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                {deepTicket.messages?.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl p-3.5 ${
                      msg.isInternalNote
                        ? "bg-amber-50 border border-amber-200 text-amber-950 ml-4"
                        : msg.senderRole === "ADMIN" || msg.senderRole === "SUPER_ADMIN"
                        ? "bg-indigo-50 border border-indigo-100 text-indigo-950 ml-4"
                        : "bg-slate-50 border border-slate-200 text-slate-800 mr-4"
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-black/5 pb-1.5 mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-[0.6875rem] uppercase">
                          {msg.isInternalNote ? "🔒 Internal Staff Note" : msg.senderRole}
                        </span>
                        {msg.senderName && (
                          <span className="text-[0.625rem] text-slate-500 font-sans">
                            · {msg.senderName}
                          </span>
                        )}
                      </div>
                      <span className="text-[0.625rem] text-slate-400 font-mono">
                        {new Date(msg.createdAt).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Reply Composer */}
            {deepTicket.status !== "CLOSED" && (
              <form onSubmit={handleSendReply} className="space-y-2 pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between text-[0.6875rem]">
                  <label className="flex items-center gap-1.5 cursor-pointer text-slate-600">
                    <input
                      type="checkbox"
                      checked={isInternalNote}
                      onChange={(e) => setIsInternalNote(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <span>Post as Internal Note (hidden from customer)</span>
                  </label>
                </div>

                <textarea
                  rows={3}
                  required
                  placeholder={
                    isInternalNote
                      ? "Write an internal operational note for concierge staff…"
                      : "Type a response to this traveller (supports pasting Bank ARN)…"
                  }
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  className={`w-full rounded-xl border p-3 text-xs text-slate-900 outline-none transition-colors ${
                    isInternalNote
                      ? "border-amber-300 bg-amber-50/40 focus:border-amber-500"
                      : "border-slate-200 focus:border-indigo-600"
                  }`}
                />
                <button
                  type="submit"
                  disabled={sendingReply}
                  className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-60 shadow-xs ml-auto cursor-pointer ${
                    isInternalNote ? "bg-amber-600 hover:bg-amber-700" : "bg-indigo-600 hover:bg-indigo-700"
                  }`}
                >
                  {sendingReply && <Spinner size={14} className="text-white" />}
                  <span>{isInternalNote ? "Save Staff Note" : "Send Response"}</span>
                </button>
              </form>
            )}
          </div>
        )}
      </CrmSlideOver>

      {/* ── 360° Guest & Status Inspector Modal ─────────────────── */}
      {isInspectorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            onClick={() => setIsInspectorOpen(false)}
          />

          <div className="relative w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  360° Guest, Booking &amp; Refund Inspector
                </h3>
                <p className="text-xs text-slate-500">
                  Instantly verify any Booking Reference, Refund Number, Bank ARN, Razorpay ID, or Email.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsInspectorOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <form onSubmit={handleRunInspector} className="flex gap-2">
              <input
                type="text"
                autoFocus
                required
                placeholder="Search by OXD-BK-..., OXD-RF-..., pay_..., rfnd_..., ARN, or guest email…"
                value={inspectorQuery}
                onChange={(e) => setInspectorQuery(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-indigo-600 font-mono"
              />
              <button
                type="submit"
                disabled={inspectorSearching}
                className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                {inspectorSearching && <Spinner size={14} className="text-white" />}
                <span>Inspect</span>
              </button>
            </form>

            {inspectorError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {inspectorError}
              </div>
            )}

            {/* Results Area */}
            {inspectorResults && inspectorResults.totalMatches > 0 && (
              <div className="space-y-4 pt-2">
                {/* Bookings Match */}
                {inspectorResults.bookings.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3 text-xs"
                  >
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm text-slate-900">
                          {b.bookingNumber}
                        </span>
                        <span className="rounded bg-indigo-100 px-1.5 py-0.2 font-mono text-[0.625rem] font-bold text-indigo-800 uppercase">
                          {b.status}
                        </span>
                      </div>
                      <span className="font-semibold text-slate-900">{rupees(b.totalAmount)}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-slate-600">
                      <div>
                        <span>Guest:</span>
                        <p className="font-semibold text-slate-900">
                          {b.leadName} ({b.leadEmail})
                        </p>
                      </div>
                      <div>
                        <span>Expedition:</span>
                        <p className="font-semibold text-slate-900">
                          {b.package.name} ({b.package.destination})
                        </p>
                      </div>
                    </div>

                    {/* Refunds inside booking */}
                    {b.refunds.length > 0 && (
                      <div className="rounded-lg border border-purple-200 bg-purple-50 p-3 space-y-1.5">
                        <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-purple-900 block">
                          Disbursed Refund
                        </span>
                        {b.refunds.map((rf) => (
                          <div key={rf.id} className="flex items-center justify-between font-mono text-[0.6875rem]">
                            <div>
                              <span className="font-bold text-purple-950">{rf.refundNumber}</span> ·{" "}
                              <span className="text-emerald-700 font-bold font-sans">
                                ₹{rf.amount.toLocaleString("en-IN")}
                              </span>{" "}
                              ({rf.speed === "optimum" ? "Instant" : "Standard"})
                            </div>
                            <div>
                              <span>ARN: </span>
                              <strong className="text-slate-900">{rf.arn || "Pending ARN"}</strong>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
