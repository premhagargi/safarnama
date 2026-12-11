"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import { StatusBadge } from "@/components/admin/crm/StatusBadge";
import type { MemberLookupRecord } from "@/components/admin/members/types";

export default function AdminMemberLookupPage() {
  const [phone, setPhone] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<MemberLookupRecord | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) return;

    setLookupLoading(true);
    setLookupResult(null);

    try {
      const res = await fetch("/api/club/status/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.trim() }),
      });
      const data = (await res.json()) as MemberLookupRecord;
      setLookupResult(data);
    } catch {
      setLookupResult({
        found: false,
        error: "Failed to query the membership ledger.",
      });
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Member Phone Lookup</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Verify membership status, active journey credits, and perks by phone number.
          </p>
        </div>
        <Link
          href="/admin/members"
          className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
        >
          <Icon name="arrowLeft" size={14} strokeWidth={2} />
          <span>Club Invitations</span>
        </Link>
      </div>

      <div className="rounded-[var(--radius-modal)] border border-slate-200 bg-white p-6 shadow-xs max-w-xl">
        <h2 className="text-xs font-semibold text-slate-700 mb-3">
          Search membership ledger
        </h2>

        <form onSubmit={handleLookup} className="flex gap-2.5">
          <input
            type="tel"
            required
            placeholder="e.g. +91 98765 43210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="h-10 flex-1 rounded-[var(--radius-input)] border border-slate-200 bg-slate-50/50 px-3.5 text-xs text-slate-900 outline-none focus:border-brand-crimson focus:bg-white"
          />
          <button
            type="submit"
            disabled={lookupLoading}
            className="flex h-10 items-center gap-1.5 rounded-[var(--radius-control)] bg-brand-crimson px-4 text-xs font-semibold text-white hover:bg-brand-crimson-deep disabled:opacity-50 shadow-xs cursor-pointer"
          >
            {lookupLoading ? <Spinner size={14} className="text-white" /> : <span>Verify</span>}
          </button>
        </form>

        <p className="mt-2.5 text-[0.6875rem] text-slate-400">
          Matches any traveller with confirmed bookings, approved club invitations, or registered Founding Cohort profiles.
        </p>
      </div>

      {lookupResult && (
        <div className="max-w-xl">
          {lookupResult.found ? (
            <div className="rounded-[var(--radius-modal)] border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <StatusBadge status="APPROVED" label={lookupResult.statusLabel || "Verified Member"} />
                  <h3 className="mt-2 text-xl font-bold text-slate-900">
                    {lookupResult.firstName}&rsquo;s Member File
                  </h3>
                </div>
                <div className="text-right">
                  <span className="text-[0.6875rem] text-slate-400 block">Member ID</span>
                  <span className="font-[family-name:var(--font-mono)] text-base font-bold text-brand-crimson">
                    {lookupResult.memberNumber}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 rounded-[var(--radius-control)] bg-slate-50 p-4 border border-slate-100">
                <div>
                  <span className="text-[0.6875rem] text-slate-500 block">
                    Active journey credit
                  </span>
                  <span className="text-xl font-bold text-slate-900 mt-0.5 block">
                    {lookupResult.credits}
                  </span>
                </div>
                <div>
                  <span className="text-[0.6875rem] text-slate-500 block">
                    Completed journeys
                  </span>
                  <span className="text-xl font-bold text-slate-900 mt-0.5 block">
                    {lookupResult.completedTrips ?? 0}
                  </span>
                </div>
              </div>

              {lookupResult.perks && lookupResult.perks.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 mb-2">
                    Active member perks
                  </h4>
                  <ul className="space-y-1.5">
                    {lookupResult.perks.map((p, i) => (
                      <li key={i} className="flex items-center gap-2 text-xs text-slate-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-brand-crimson" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-[var(--radius-modal)] border border-slate-200 bg-white p-6 text-center text-slate-500 text-xs">
              <p>{lookupResult.message || lookupResult.error || "No membership record found for this number."}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
