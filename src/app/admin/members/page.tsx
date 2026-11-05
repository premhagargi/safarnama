"use client";

import React, { useState } from "react";
import { Spinner } from "@/components/ui/Spinner";

interface MemberRecord {
  found: boolean;
  firstName?: string;
  tier?: string;
  memberNumber?: string;
  credits?: string;
  completedTrips?: number;
  statusLabel?: string;
  perks?: string[];
  message?: string;
  error?: string;
}

export default function AdminMembersPage() {
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<MemberRecord | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) return;

    setLoading(true);
    setResult(null);

    try {
      const res = await fetch("/api/club/status/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.trim() }),
      });
      const data = await res.json();
      setResult(data);
    } catch {
      setResult({
        found: false,
        error: "Failed to query the membership ledger.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Members & Ledger 360</h1>
        <p className="text-xs text-slate-500">
          Verify active Club tier standings, journey credit balances, and member perks by phone.
        </p>
      </div>

      {/* Member Lookup Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs max-w-xl">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">
          Member Phone Lookup
        </h3>

        <form onSubmit={handleLookup} className="flex gap-2.5">
          <input
            type="tel"
            required
            placeholder="e.g. +91 98765 43210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="h-10 flex-1 rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 text-xs text-slate-900 outline-none focus:border-indigo-600 focus:bg-white font-mono"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex h-10 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 shadow-xs"
          >
            {loading ? <Spinner size={14} className="text-white" /> : "Verify"}
          </button>
        </form>

        <p className="mt-2 text-[0.6875rem] text-slate-400">
          Matches any traveller with confirmed bookings or registered Founding Cohort profiles.
        </p>
      </div>

      {/* Lookup Result View */}
      {result && (
        <div className="max-w-xl">
          {result.found ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-md space-y-5">
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[0.6875rem] font-bold text-emerald-700 uppercase font-mono">
                    {result.statusLabel || "Verified Member"}
                  </span>
                  <h3 className="mt-2 text-xl font-bold text-slate-900">
                    {result.firstName}&rsquo;s Member File
                  </h3>
                </div>
                <div className="text-right">
                  <span className="text-[0.6875rem] text-slate-400 uppercase tracking-wider font-mono block">
                    Member ID
                  </span>
                  <span className="font-[family-name:var(--font-mono)] text-base font-bold text-indigo-600">
                    {result.memberNumber}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 border border-slate-100">
                <div>
                  <span className="text-[0.6875rem] text-slate-400 uppercase font-mono block">
                    Active Journey Credit
                  </span>
                  <span className="text-xl font-bold text-slate-900 font-mono mt-0.5 block">
                    {result.credits}
                  </span>
                </div>
                <div>
                  <span className="text-[0.6875rem] text-slate-400 uppercase font-mono block">
                    Completed Journeys
                  </span>
                  <span className="text-xl font-bold text-slate-900 font-mono mt-0.5 block">
                    {result.completedTrips}
                  </span>
                </div>
              </div>

              {result.perks && result.perks.length > 0 && (
                <div>
                  <h4 className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Active Member Perks
                  </h4>
                  <ul className="space-y-1.5">
                    {result.perks.map((p, i) => (
                      <li key={i} className="flex items-center gap-2 text-xs text-slate-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-500 text-xs">
              <p>{result.message || result.error || "No membership record found for this number."}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
