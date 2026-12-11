"use client";

import React, { useState } from "react";
import { api, ApiError } from "@/lib/client-api";
import { rupees } from "@/lib/format";
import { StatusBadge } from "@/components/admin/crm/StatusBadge";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import type { LookupResult } from "./types";

interface GuestInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GuestInspectorModal({ isOpen, onClose }: GuestInspectorModalProps) {
  const [inspectorQuery, setInspectorQuery] = useState("");
  const [inspectorSearching, setInspectorSearching] = useState(false);
  const [inspectorResults, setInspectorResults] = useState<LookupResult | null>(null);
  const [inspectorError, setInspectorError] = useState<string | null>(null);

  if (!isOpen) return null;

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="relative w-full max-w-2xl rounded-[var(--radius-modal)] border border-slate-200 bg-white p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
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
            onClick={onClose}
            aria-label="Close inspector"
            className="rounded-[var(--radius-control)] p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <form onSubmit={handleRunInspector} className="flex gap-2">
          <input
            type="text"
            required
            placeholder="Search by OXD-BK-..., OXD-RF-..., pay_..., rfnd_..., ARN, or guest email…"
            value={inspectorQuery}
            onChange={(e) => setInspectorQuery(e.target.value)}
            className="flex-1 rounded-[var(--radius-input)] border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-brand-crimson"
          />
          <button
            type="submit"
            disabled={inspectorSearching}
            className="rounded-[var(--radius-control)] bg-brand-crimson px-4 py-2.5 text-xs font-semibold text-white hover:bg-brand-crimson-deep disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
          >
            {inspectorSearching && <Spinner size={14} className="text-white" />}
            <span>Inspect</span>
          </button>
        </form>

        {inspectorError && (
          <div className="rounded-[var(--radius-control)] border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {inspectorError}
          </div>
        )}

        {/* Results Area */}
        {inspectorResults && inspectorResults.totalMatches > 0 && (
          <div className="space-y-4 pt-2">
            {inspectorResults.bookings.map((b) => (
              <div
                key={b.id}
                className="rounded-[var(--radius-modal)] border border-slate-200 bg-slate-50/60 p-4 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-[family-name:var(--font-mono)] font-bold text-sm text-slate-900">
                      {b.bookingNumber}
                    </span>
                    <StatusBadge status={b.status} />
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
                  <div className="rounded-[var(--radius-control)] border border-slate-200 bg-white p-3 space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 block">
                      Disbursed refund
                    </span>
                    {b.refunds.map((rf) => (
                      <div key={rf.id} className="flex items-center justify-between text-xs">
                        <div>
                          <span className="font-[family-name:var(--font-mono)] font-bold text-slate-900">
                            {rf.refundNumber}
                          </span>{" "}
                          ·{" "}
                          <span className="text-emerald-700 font-bold">
                            ₹{rf.amount.toLocaleString("en-IN")}
                          </span>{" "}
                          ({rf.speed === "optimum" ? "Instant" : "Standard"})
                        </div>
                        <div>
                          <span className="text-slate-500">ARN: </span>
                          <strong className="font-[family-name:var(--font-mono)] text-slate-900">
                            {rf.arn || "Pending ARN"}
                          </strong>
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
  );
}
