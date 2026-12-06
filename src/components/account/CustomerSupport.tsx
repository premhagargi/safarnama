"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CustomerTicket } from "./types";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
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
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-paper-line">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
            Concierge Support & Chat Threads
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            Track trip inquiries, departure adjustments, and speak directly with your coordinator.
          </p>
        </div>
        <Link
          href="/support"
          className="inline-flex items-center gap-2 rounded-full bg-crimson px-5 py-2.5 text-xs font-semibold text-ivory hover:bg-crimson-deep transition-colors"
        >
          <span>+ Raise New Request</span>
        </Link>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 rounded-3xl border border-dashed border-paper-line bg-paper-0">
          <Spinner size={24} className="text-crimson" />
          <p className="text-xs text-ink-muted font-medium">Checking concierge channels…</p>
        </div>
      ) : tickets.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center rounded-3xl border border-paper-line bg-paper-0 p-8">
          <div className="h-12 w-12 rounded-2xl bg-crimson/10 border border-crimson/20 flex items-center justify-center text-crimson mb-4">
            <Icon name="chat" size={24} strokeWidth={1.8} />
          </div>
          <h3 className="text-base font-bold text-ink">No active support threads</h3>
          <p className="text-xs text-ink-muted max-w-sm mt-1 mb-6">
            Need flight coordination, itinerary advice, or departure support? Send a direct note to our team.
          </p>
          <Link
            href="/support"
            className="rounded-full bg-crimson px-5 py-2.5 text-xs font-semibold text-ivory hover:bg-crimson-deep transition-colors"
          >
            Open Concierge Ticket
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {tickets.map((t) => {
            const isOpen = t.status === "OPEN" || t.status === "IN_PROGRESS";
            const statusBadge = isOpen
              ? "bg-warn-paper/10 text-warn-paper border-warn-paper/25"
              : "bg-ok-paper/10 text-ok-paper border-ok-paper/25";

            return (
              <div
                key={t.id}
                className="rounded-3xl border border-paper-line bg-paper-0 p-5 sm:p-6 hover:border-ink-muted/60 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.6875rem] font-bold uppercase tracking-wider border ${statusBadge}`}>
                      {t.status.replace("_", " ")}
                    </span>
                    <span className="text-paper-line">·</span>
                    <div className="flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-xs text-ink-soft font-semibold">
                      <span>{t.ticketNumber}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyTicket(t.ticketNumber)}
                        className={`rounded-full border px-2.5 py-0.5 text-[0.625rem] transition-colors cursor-pointer ${
                          copiedTicket === t.ticketNumber
                            ? "border-ok-paper/30 bg-ok-paper/10 text-ok-paper font-semibold"
                            : "border-paper-line text-ink-muted hover:bg-paper-50"
                        }`}
                        title="Copy ticket number"
                      >
                        {copiedTicket === t.ticketNumber ? "✓ Copied" : "Copy"}
                      </button>
                    </div>
                    {t.bookingNumber && (
                      <>
                        <span className="text-paper-line">·</span>
                        <span className="text-xs text-ink-muted">
                          Booking: <strong className="font-mono text-ink">{t.bookingNumber}</strong>
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-ink tracking-tight">
                    {t.subject}
                  </h3>

                  {t.lastMessage && (
                    <p className="text-xs text-ink-muted line-clamp-1">
                      <strong className="text-ink-soft">{t.lastMessage.senderName}: </strong>
                      {t.lastMessage.message}
                    </p>
                  )}

                  <p className="text-[0.6875rem] text-ink-muted">
                    Opened on {new Date(t.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    {t.assignedTo ? ` · Concierge Lead: ${t.assignedTo}` : ""}
                  </p>
                </div>

                <div className="flex items-center justify-end sm:flex-col sm:items-end gap-2">
                  <Link
                    href={`/support/${encodeURIComponent(t.ticketNumber)}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-night-900 px-4.5 py-2 text-xs font-semibold text-ivory hover:bg-night-800 transition-colors"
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
