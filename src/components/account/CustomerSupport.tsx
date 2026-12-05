"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CustomerTicket } from "./types";
import { Spinner } from "@/components/ui/Spinner";
import { toast } from "sonner";

interface CustomerSupportProps {
  tickets: CustomerTicket[];
  isLoading: boolean;
  onRefresh: () => void;
}

export function CustomerSupport({ tickets, isLoading, onRefresh }: CustomerSupportProps) {
  const [copiedTicket, setCopiedTicket] = useState<string | null>(null);

  const handleCopyTicket = (ticketNumber: string) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(ticketNumber);
      setCopiedTicket(ticketNumber);
      toast.success("Ticket Number Copied", { description: ticketNumber });
      setTimeout(() => setCopiedTicket((c) => (c === ticketNumber ? null : c)), 1800);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Concierge Support & Chat Threads
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Track private route inquiries, departure adjustments, and speak directly with your expedition designer.
          </p>
        </div>
        <Link
          href="/support"
          className="inline-flex items-center gap-2 rounded-full bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
        >
          <span>+ Raise New Request</span>
        </Link>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 rounded-3xl border border-dashed border-slate-200 bg-white">
          <Spinner size={24} className="text-indigo-600" />
          <p className="text-xs text-slate-500 font-medium">Checking concierge channels…</p>
        </div>
      ) : tickets.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center rounded-3xl border border-slate-200 bg-white p-8 shadow-xs">
          <div className="h-12 w-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mb-4">
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <h3 className="text-base font-bold text-slate-900">No active support threads</h3>
          <p className="text-xs text-slate-500 max-w-sm mt-1 mb-6">
            Need flight assistance, itinerary tailoring, or emergency on-trip assistance? Our dedicated desk is standing by.
          </p>
          <Link
            href="/support"
            className="rounded-full bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
          >
            Open Concierge Ticket
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {tickets.map((t) => {
            const isOpen = t.status === "OPEN" || t.status === "IN_PROGRESS";
            const statusBadge = isOpen
              ? "bg-amber-50 text-amber-700 border-amber-200"
              : "bg-emerald-50 text-emerald-700 border-emerald-200";

            return (
              <div
                key={t.id}
                className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs hover:border-slate-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.6875rem] font-bold uppercase tracking-wider border ${statusBadge}`}>
                      {t.status.replace("_", " ")}
                    </span>
                    <span className="text-slate-300">·</span>
                    <div className="flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-xs text-slate-600 font-semibold">
                      <span>{t.ticketNumber}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyTicket(t.ticketNumber)}
                        className={`rounded-full border px-2.5 py-0.5 text-[0.625rem] transition-colors cursor-pointer ${
                          copiedTicket === t.ticketNumber
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold"
                            : "border-slate-200 text-slate-500 hover:bg-slate-50"
                        }`}
                        title="Copy ticket number"
                      >
                        {copiedTicket === t.ticketNumber ? "✓ Copied" : "Copy"}
                      </button>
                    </div>
                    {t.bookingNumber && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="text-xs text-slate-500">
                          Booking: <strong className="font-mono text-slate-700">{t.bookingNumber}</strong>
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-slate-900 tracking-tight">
                    {t.subject}
                  </h3>

                  {t.lastMessage && (
                    <p className="text-xs text-slate-500 line-clamp-1">
                      <strong className="text-slate-700">{t.lastMessage.senderName}: </strong>
                      {t.lastMessage.message}
                    </p>
                  )}

                  <p className="text-[0.6875rem] text-slate-400">
                    Opened on {new Date(t.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    {t.assignedTo ? ` · Concierge Lead: ${t.assignedTo}` : ""}
                  </p>
                </div>

                <div className="flex items-center justify-end sm:flex-col sm:items-end gap-2">
                  <Link
                    href={`/support/${encodeURIComponent(t.ticketNumber)}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors shadow-2xs"
                  >
                    <span>Open Thread</span>
                    <span>→</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
