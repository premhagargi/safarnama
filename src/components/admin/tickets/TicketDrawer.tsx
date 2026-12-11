"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { invalidateTicketDomain } from "@/lib/admin-query";
import { api, ApiError } from "@/lib/client-api";
import { rupees } from "@/lib/format";
import { CrmSlideOver } from "@/components/admin/crm/CrmSlideOver";
import { StatusBadge } from "@/components/admin/crm/StatusBadge";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import { toast } from "sonner";
import type { DeepTicketDetail, TicketMessage, TicketRefund } from "./types";

interface TicketDrawerProps {
  ticketNumber: string | null;
  onClose: () => void;
}

export function TicketDrawer({ ticketNumber, onClose }: TicketDrawerProps) {
  const queryClient = useQueryClient();

  const [prevTicketNumber, setPrevTicketNumber] = useState<string | null>(ticketNumber);
  const [replyBody, setReplyBody] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [sendingReply, setSendingReply] = useState(false);
  const [closing, setClosing] = useState(false);
  const [syncingRefundId, setSyncingRefundId] = useState<string | null>(null);

  if (ticketNumber !== prevTicketNumber) {
    setPrevTicketNumber(ticketNumber);
    setReplyBody("");
    setIsInternalNote(false);
    setActionError(null);
  }

  const {
    data: deepTicket,
    isLoading: loadingDeep,
    error: queryError,
    refetch: refetchDeepTicket,
  } = useQuery({
    queryKey: ["admin", "ticket-detail", ticketNumber],
    queryFn: async () => {
      const res = await api<{ ticket: DeepTicketDetail }>(`/api/admin/tickets/${ticketNumber}`);
      return res.ticket;
    },
    enabled: Boolean(ticketNumber),
  });

  const drawerError =
    actionError ||
    (queryError instanceof ApiError
      ? queryError.message
      : queryError instanceof Error
      ? queryError.message
      : null);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deepTicket || !replyBody.trim()) return;
    setSendingReply(true);
    setActionError(null);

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

      queryClient.setQueryData<DeepTicketDetail | undefined>(
        ["admin", "ticket-detail", deepTicket.ticketNumber],
        (prev) => (prev ? { ...prev, messages: [...prev.messages, res] } : prev)
      );
      setReplyBody("");
      setIsInternalNote(false);
      toast.success(
        isInternalNote ? "Internal Concierge Note Added" : "Response Dispatched to Traveller",
        {
          description: `Logged in Ticket #${deepTicket.ticketNumber} thread.`,
        }
      );
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to post message.";
      setActionError(msg);
      toast.error("Message Send Failed", { description: msg });
    } finally {
      setSendingReply(false);
    }
  };

  const handleUpdateTicketMeta = async (fields: {
    status?: DeepTicketDetail["status"];
    priority?: DeepTicketDetail["priority"];
    resolutionNotes?: string;
  }) => {
    if (!deepTicket) return;
    const isClosingAction = fields.status === "CLOSED";
    if (isClosingAction) setClosing(true);
    setActionError(null);
    try {
      await api(`/api/admin/tickets/${deepTicket.ticketNumber}`, {
        method: "PATCH",
        body: fields,
      });
      queryClient.setQueryData<DeepTicketDetail | undefined>(
        ["admin", "ticket-detail", deepTicket.ticketNumber],
        (prev) => (prev ? { ...prev, ...fields } : prev)
      );
      await Promise.all([
        invalidateTicketDomain(queryClient),
        refetchDeepTicket(),
      ]);
      toast.success(
        isClosingAction ? "Ticket Resolved & Closed" : "Ticket Details Updated",
        {
          description: isClosingAction
            ? `Ticket #${deepTicket.ticketNumber} has been closed.`
            : Object.entries(fields)
                .map(([k, v]) => `${k}: ${v}`)
                .join(" · "),
        }
      );
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to update ticket.";
      setActionError(msg);
      toast.error("Ticket Update Failed", { description: msg });
    } finally {
      if (isClosingAction) setClosing(false);
    }
  };

  const handleCloseTicket = () =>
    handleUpdateTicketMeta({
      status: "CLOSED",
      resolutionNotes: "Closed by operations team",
    });

  const handleSyncRefund = async (refundId: string) => {
    setSyncingRefundId(refundId);
    setActionError(null);
    try {
      await api(`/api/admin/refunds/${refundId}/sync`, { method: "POST" });
      await refetchDeepTicket();
      toast.success("Gateway Reconciled", {
        description: "Latest ARN and refund status acquired.",
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to sync gateway status.";
      setActionError(msg);
      toast.error("Gateway Sync Failed", { description: msg });
    } finally {
      setSyncingRefundId(null);
    }
  };

  const handleInsertRefundInfo = (rf: TicketRefund) => {
    if (!deepTicket) return;
    const speedLabel =
      rf.speed === "optimum" ? "Instant IMPS/UPI" : "Standard 3–5 Day Bank Clearance";
    const text = `Dear ${deepTicket.customerName},\n\nYour refund of ₹${rf.amount.toLocaleString("en-IN")} has been disbursed.\n• Refund Number: ${rf.refundNumber}\n• Gateway Reference: ${rf.gatewayRefundId || "Pending"}\n• Transfer Speed: ${speedLabel}\n• Bank ARN: ${rf.arn || "Generating ARN"}\n\nPlease share this Bank ARN reference with your bank if the amount does not reflect in your account within the standard clearing window.`;
    setReplyBody(text);
  };

  return (
    <CrmSlideOver
      isOpen={Boolean(ticketNumber)}
      onClose={onClose}
      title={deepTicket?.subject || "Support Ticket"}
      subtitle={
        deepTicket?.ticketNumber ? `Ticket ${deepTicket.ticketNumber}` : undefined
      }
      badge={deepTicket?.status ? <StatusBadge status={deepTicket.status} /> : undefined}
      footer={
        deepTicket && deepTicket.status !== "CLOSED" ? (
          <button
            type="button"
            disabled={closing}
            onClick={handleCloseTicket}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            {closing && <Spinner size={12} className="text-slate-600" />}
            <span>{closing ? "Closing…" : "Mark Ticket Closed"}</span>
          </button>
        ) : undefined
      }
    >
      {loadingDeep && (
        <div className="py-16 text-center text-slate-400">
          <Spinner size={24} className="mx-auto mb-2 text-brand-crimson" />
          <p className="text-xs">Loading ticket dossier…</p>
        </div>
      )}

      {drawerError && (
        <div className="rounded-[var(--radius-control)] border border-red-200 bg-red-50 p-3 text-xs text-red-700 mb-4">
          {drawerError}
        </div>
      )}

      {!loadingDeep && deepTicket && (
        <div className="space-y-6 text-xs text-slate-700">
          {/* Guest & Meta Bar */}
          <div className="grid grid-cols-2 gap-4 rounded-[var(--radius-modal)] border border-slate-200 bg-slate-50/50 p-4">
            <div>
              <span className="text-[0.6875rem] text-slate-400 block">Guest</span>
              <p className="font-semibold text-slate-900 mt-0.5">{deepTicket.customerName}</p>
              <p className="text-[0.6875rem] text-slate-500">{deepTicket.customerEmail}</p>
              {deepTicket.customerPhone && (
                <p className="text-[0.6875rem] text-slate-500">{deepTicket.customerPhone}</p>
              )}
            </div>
            <div className="space-y-2">
              <div>
                <label className="text-[0.6875rem] text-slate-400 block">Priority</label>
                <select
                  value={deepTicket.priority}
                  onChange={(e) =>
                    handleUpdateTicketMeta({
                      priority: e.target.value as DeepTicketDetail["priority"],
                    })
                  }
                  className="mt-0.5 w-full rounded-[var(--radius-input)] border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-900 outline-none focus:border-brand-crimson"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>
              <div>
                <label className="text-[0.6875rem] text-slate-400 block">Status</label>
                <select
                  value={deepTicket.status}
                  onChange={(e) =>
                    handleUpdateTicketMeta({
                      status: e.target.value as DeepTicketDetail["status"],
                    })
                  }
                  className="mt-0.5 w-full rounded-[var(--radius-input)] border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-900 outline-none focus:border-brand-crimson"
                >
                  <option value="OPEN">Open</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="WAITING_ON_CUSTOMER">Waiting on Customer</option>
                  <option value="RESOLVED">Resolved</option>
                  <option value="CLOSED">Closed</option>
                </select>
              </div>
            </div>
          </div>

          {/* Linked Booking & Live Refund Dossier */}
          {deepTicket.booking && (
            <div className="rounded-[var(--radius-modal)] border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <div className="flex items-center gap-2">
                  <span className="font-[family-name:var(--font-mono)] font-bold text-xs text-slate-900">
                    {deepTicket.booking.bookingNumber}
                  </span>
                  <StatusBadge status={deepTicket.booking.status} />
                </div>
                <span className="font-semibold text-slate-900 text-xs">
                  {rupees(deepTicket.booking.totalAmount)}
                </span>
              </div>

              <div className="text-xs text-slate-600">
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
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <span className="text-xs font-semibold text-slate-700 block">
                    Disbursed refund &amp; reversal
                  </span>
                  {deepTicket.booking.refunds.map((rf) => (
                    <div
                      key={rf.id}
                      className="rounded-[var(--radius-control)] border border-slate-200 bg-white p-3 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-[family-name:var(--font-mono)] font-bold text-slate-900 text-[0.6875rem]">
                          {rf.refundNumber}
                        </span>
                        <StatusBadge status={rf.status} />
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-slate-500 block text-[0.6875rem]">Disbursed</span>
                          <span className="font-bold text-emerald-700">
                            ₹{rf.amount.toLocaleString("en-IN")}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[0.6875rem]">Speed</span>
                          <span className="inline-flex items-center gap-1 text-slate-900 font-medium">
                            {rf.speed === "optimum" ? (
                              <>
                                <Icon name="zap" size={12} strokeWidth={2} className="text-amber-600" />
                                <span>Instant Payout</span>
                              </>
                            ) : (
                              "Standard Banking"
                            )}
                          </span>
                        </div>
                      </div>

                      {/* ARN & Actions */}
                      <div className="rounded-[var(--radius-input)] border border-slate-200 bg-slate-50 p-2 text-[0.6875rem] space-y-1">
                        <span className="text-slate-500 block">
                          Bank ARN (Acquiring Reference)
                        </span>
                        <p className="font-[family-name:var(--font-mono)] font-bold text-slate-900 text-xs">
                          {rf.arn || "Awaiting Gateway ARN"}
                        </p>
                      </div>

                      {/* Quick action buttons */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={syncingRefundId === rf.id}
                          onClick={() => handleSyncRefund(rf.id)}
                          className="inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-slate-200 bg-white px-2.5 py-1 text-[0.6875rem] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                        >
                          {syncingRefundId === rf.id ? (
                            <Spinner size={10} />
                          ) : (
                            <Icon name="refresh" size={11} />
                          )}
                          <span>Reconcile Gateway ARN</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleInsertRefundInfo(rf)}
                          className="inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-brand-crimson/30 bg-brand-crimson/5 px-2.5 py-1 text-[0.6875rem] font-semibold text-brand-crimson hover:bg-brand-crimson/10 cursor-pointer"
                        >
                          <span>Insert ARN into Reply</span>
                          <Icon name="cornerDownLeft" size={11} strokeWidth={2} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-[var(--radius-control)] border border-slate-200 bg-white p-2.5">
                  <span className="text-[0.6875rem] text-slate-500">
                    No refund has been disbursed for this booking yet.
                  </span>
                  <Link
                    href="/admin/bookings"
                    className="inline-flex items-center gap-1 text-[0.6875rem] font-semibold text-brand-crimson hover:underline"
                  >
                    <span>Open in Bookings</span>
                    <Icon name="arrow" size={12} strokeWidth={2} />
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Messages Thread */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-slate-500">
              Conversation thread ({deepTicket.messages?.length || 0})
            </h4>
            <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
              {deepTicket.messages?.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-[var(--radius-modal)] p-3.5 ${
                    msg.isInternalNote
                      ? "bg-amber-50 border border-amber-200 text-amber-950 ml-4"
                      : msg.senderRole === "ADMIN" || msg.senderRole === "SUPER_ADMIN"
                      ? "bg-slate-100 border border-slate-200 text-slate-900 ml-4"
                      : "bg-white border border-slate-200 text-slate-800 mr-4"
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-black/5 pb-1.5 mb-1.5">
                    <div className="flex items-center gap-1.5">
                      {msg.isInternalNote ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[0.6875rem] text-amber-900">
                          <Icon name="lock" size={12} strokeWidth={2} />
                          <span>Internal staff note</span>
                        </span>
                      ) : (
                        <span className="font-semibold text-[0.6875rem] text-slate-700">
                          {msg.senderRole === "ADMIN" || msg.senderRole === "SUPER_ADMIN"
                            ? "Staff"
                            : msg.senderRole === "SYSTEM"
                            ? "System"
                            : "Customer"}
                        </span>
                      )}
                      {msg.senderName && (
                        <span className="text-[0.6875rem] text-slate-500">
                          · {msg.senderName}
                        </span>
                      )}
                    </div>
                    <span className="text-[0.6875rem] text-slate-400">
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
                    className="rounded border-slate-300 accent-brand-crimson"
                  />
                  <span>Post as internal note (hidden from customer)</span>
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
                className={`w-full rounded-[var(--radius-input)] border p-3 text-xs text-slate-900 outline-none transition-colors ${
                  isInternalNote
                    ? "border-amber-300 bg-amber-50/40 focus:border-amber-500"
                    : "border-slate-200 focus:border-brand-crimson"
                }`}
              />
              <button
                type="submit"
                disabled={sendingReply}
                className={`flex items-center gap-1.5 rounded-[var(--radius-control)] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-60 shadow-xs ml-auto cursor-pointer ${
                  isInternalNote
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-brand-crimson hover:bg-brand-crimson-deep"
                }`}
              >
                {sendingReply && <Spinner size={14} className="text-white" />}
                <span>{isInternalNote ? "Save staff note" : "Send response"}</span>
              </button>
            </form>
          )}
        </div>
      )}
    </CrmSlideOver>
  );
}
