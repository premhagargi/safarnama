"use client";

import React, { useState } from "react";
import Link from "next/link";
import { WalletData } from "./types";
import { rupees } from "@/lib/format";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/Spinner";

interface CustomerWalletProps {
  wallet: WalletData | null;
  isLoading: boolean;
}

export function CustomerWallet({ wallet, isLoading }: CustomerWalletProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopyCode = (code: string) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(code);
      setCopiedKey(`code:${code}`);
      toast.success("Coupon Code Copied", { description: `${code} is ready to apply at checkout.` });
      setTimeout(() => setCopiedKey((c) => (c === `code:${code}` ? null : c)), 1800);
    }
  };

  const handleCopyMemberNumber = (num: string) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(num);
      setCopiedKey("member");
      toast.success("Membership Number Copied", { description: num });
      setTimeout(() => setCopiedKey((c) => (c === "member" ? null : c)), 1800);
    }
  };

  if (isLoading || !wallet) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 rounded-3xl border border-dashed border-slate-200 bg-white">
        <Spinner size={24} className="text-indigo-600" />
        <p className="text-xs text-slate-500 font-medium">Consulting journey credit ledger…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="pb-4 border-b border-slate-200/80">
        <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] font-bold uppercase tracking-[0.18em] text-[#C7A86B] block mb-1">
          • ONE-X TRAVEL REWARDS
        </span>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          My Rewards & Journey Credits Dashboard
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          View and manage your ONE-X Travel Rewards — what you’ve earned, redeemed, and what’s ready to apply.
        </p>
      </div>

      {/* 4 Summary Metrics (ORN Rewards inspiration) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-3xs">
          <span className="text-[0.625rem] font-bold uppercase tracking-wider text-slate-400 block">Total Current Balance</span>
          <p className="mt-1 font-mono text-xl font-bold text-slate-900">{rupees(wallet.creditBalance)}</p>
          <span className="text-[0.625rem] text-emerald-600 font-medium">Ready to apply</span>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-3xs">
          <span className="text-[0.625rem] font-bold uppercase tracking-wider text-slate-400 block">Total Earned</span>
          <p className="mt-1 font-mono text-xl font-bold text-slate-900">{rupees(wallet.creditBalance)}</p>
          <span className="text-[0.625rem] text-slate-400 font-medium">Welcome credit</span>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-3xs">
          <span className="text-[0.625rem] font-bold uppercase tracking-wider text-slate-400 block">Total Redeemed</span>
          <p className="mt-1 font-mono text-xl font-bold text-slate-900">{rupees(0)}</p>
          <span className="text-[0.625rem] text-slate-400 font-medium">0 deductions</span>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-3xs">
          <span className="text-[0.625rem] font-bold uppercase tracking-wider text-slate-400 block">Expiring Soon</span>
          <p className="mt-1 font-mono text-xl font-bold text-slate-900">{rupees(0)}</p>
          <span className="text-[0.625rem] text-emerald-600 font-medium">Never expires (Cohort Nº 001)</span>
        </div>
      </div>

      {/* Credit & Standing Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Main Credit Balance Card */}
        <div className="md:col-span-2 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-850 to-slate-800 p-6 sm:p-7 text-white shadow-xl flex flex-col justify-between relative overflow-hidden">
          <div aria-hidden className="absolute -right-8 -bottom-8 w-48 h-48 bg-champagne/10 rounded-full blur-2xl pointer-events-none" />

          <div>
            <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] font-bold uppercase tracking-[0.18em] text-[#C7A86B]">
                  AVAILABLE JOURNEY CREDIT
                </span>
                <p className="text-3xl sm:text-4xl font-extralight tracking-tight font-[family-name:var(--font-display)] text-white mt-1">
                  {rupees(wallet.creditBalance)}
                </p>
              </div>
              <span className="rounded-full bg-[#C7A86B]/20 border border-[#C7A86B]/40 px-3 py-1 text-xs font-semibold text-[#F2E8CF]">
                {wallet.statusLabel}
              </span>
            </div>

            <p className="text-xs text-slate-300 mt-4 leading-relaxed max-w-lg">
              Earn ₹5,000 loyalty credit for each completed expedition. Journey credits are automatically applicable to all hosted group departures and luxury private vacations.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <span>Member ID:</span>
              <span className="font-[family-name:var(--font-mono)] font-bold text-white">
                {wallet.memberNumber}
              </span>
              <button
                type="button"
                onClick={() => handleCopyMemberNumber(wallet.memberNumber)}
                className={`rounded-full border px-2.5 py-0.5 text-[0.625rem] transition-colors cursor-pointer ${
                  copiedKey === "member"
                    ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200 font-semibold"
                    : "border-white/20 text-slate-300 hover:text-white hover:bg-white/10"
                }`}
              >
                {copiedKey === "member" ? "✓ Copied" : "Copy"}
              </button>
            </div>
            <div>
              Expeditions Completed: <strong className="text-white">{wallet.completedTrips}</strong>
            </div>
          </div>
        </div>

        {/* Tier Privileges Summary Card */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Membership Standing
            </span>
            <h3 className="text-xl font-bold text-slate-900 tracking-tight font-[family-name:var(--font-sans)]">
              {wallet.tier}
            </h3>
            <ul className="mt-4 space-y-2 text-xs text-slate-600">
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>Priority booking on fixed-date tours</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>Expedition briefing WhatsApp line</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>Zero-fee departure date shifting</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>Cohorts capped at 8–12 travellers</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Active Promo Vouchers Section */}
      <div className="space-y-3 pt-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
          Available Expedition Vouchers & Promo Codes
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {wallet.coupons.map((c) => (
            <div
              key={c.code}
              className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between hover:border-slate-300 transition-all relative overflow-hidden"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-amber-50 border border-amber-200/80 px-3 py-0.5 text-xs font-bold text-amber-800 font-[family-name:var(--font-mono)]">
                    {c.code}
                  </span>
                  <span className="text-xs font-bold text-emerald-700">
                    {c.discountType === "PERCENT" ? `${c.discountValue}% OFF` : `₹${c.discountValue.toLocaleString("en-IN")} OFF`}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 leading-snug">
                  {c.title}
                </h4>
                {c.description && (
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {c.description}
                  </p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-400 text-[0.6875rem]">
                  {c.minOrderValue ? `Min. ₹${c.minOrderValue.toLocaleString("en-IN")}` : "No minimum"}
                </span>
                <div className="flex items-center gap-2">
                  <Link
                    href="/tours/"
                    className="text-[0.6875rem] font-semibold text-slate-600 hover:text-slate-950"
                  >
                    Browse trips →
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(c.code)}
                    className={`rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      copiedKey === `code:${c.code}`
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-indigo-200 bg-indigo-50/50 text-indigo-700 hover:bg-indigo-100/70"
                    }`}
                  >
                    {copiedKey === `code:${c.code}` ? "✓ Copied" : "Copy Code"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Credit Ledger / History */}
      <div className="space-y-3 pt-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
          Rewards Activity Statement
        </h2>
        <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          {/* Mobile Stacked Statement Rows */}
          <div className="divide-y divide-slate-100 md:hidden">
            {wallet.ledger.map((item) => (
              <div key={item.id} className="p-4 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[0.625rem] font-bold text-emerald-700 uppercase">
                    Earned
                  </span>
                  <span className="font-mono font-bold text-emerald-700">+{rupees(item.amount)}</span>
                </div>
                <p className="font-semibold text-slate-900">{item.title}</p>
                <p className="text-slate-500 text-[0.6875rem]">{item.description}</p>
                <p className="font-mono text-[0.625rem] text-slate-400">
                  {new Date(item.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · Founding Cohort Batch Nº 001
                </p>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[0.6875rem]">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4">Booking ID</th>
                <th className="py-3 px-4">Rewards</th>
                <th className="py-3 px-4">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {wallet.ledger.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/60">
                  <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                    {new Date(item.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[0.625rem] font-bold text-emerald-700 uppercase">
                      Earned
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-900">{item.title}</p>
                    <p className="text-slate-500 text-[0.6875rem]">{item.description}</p>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-400">
                    —
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-emerald-700 whitespace-nowrap">
                    +{rupees(item.amount)}
                  </td>
                  <td className="py-3 px-4 text-slate-600 whitespace-nowrap font-medium text-[0.6875rem]">
                    Founding Cohort Batch Nº 001
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      </div>
    </div>
  );
}
