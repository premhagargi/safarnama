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
      <div className="flex flex-col items-center justify-center py-20 gap-3 rounded-3xl border border-dashed border-paper-line bg-paper-0">
        <Spinner size={24} className="text-crimson" />
        <p className="text-xs text-ink-muted font-medium">Loading travel credits…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="pb-4 border-b border-paper-line">
        <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] font-bold uppercase tracking-[0.18em] text-crimson block mb-1">
          ONE-X TRAVEL REWARDS
        </span>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
          My Rewards & Journey Credits Dashboard
        </h1>
        <p className="text-xs sm:text-sm text-ink-muted mt-1">
          View and manage your ONE-X Travel Rewards — what you’ve earned, redeemed, and what’s ready to apply.
        </p>
      </div>

      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-3xl border border-paper-line bg-paper-0 p-4">
          <span className="text-[0.625rem] font-bold uppercase tracking-wider text-ink-muted block">Total Current Balance</span>
          <p className="mt-1 font-price text-xl font-bold text-ink">{rupees(wallet.creditBalance)}</p>
          <span className="text-[0.625rem] text-ok-paper font-medium">Ready to apply</span>
        </div>
        <div className="rounded-3xl border border-paper-line bg-paper-0 p-4">
          <span className="text-[0.625rem] font-bold uppercase tracking-wider text-ink-muted block">Total Earned</span>
          <p className="mt-1 font-price text-xl font-bold text-ink">{rupees(wallet.creditBalance)}</p>
          <span className="text-[0.625rem] text-ink-muted font-medium">Welcome credit</span>
        </div>
        <div className="rounded-3xl border border-paper-line bg-paper-0 p-4">
          <span className="text-[0.625rem] font-bold uppercase tracking-wider text-ink-muted block">Total Redeemed</span>
          <p className="mt-1 font-price text-xl font-bold text-ink">{rupees(0)}</p>
          <span className="text-[0.625rem] text-ink-muted font-medium">0 deductions</span>
        </div>
        <div className="rounded-3xl border border-paper-line bg-paper-0 p-4">
          <span className="text-[0.625rem] font-bold uppercase tracking-wider text-ink-muted block">Expiring Soon</span>
          <p className="mt-1 font-price text-xl font-bold text-ink">{rupees(0)}</p>
          <span className="text-[0.625rem] text-ok-paper font-medium">Never expires (Cohort Nº 001)</span>
        </div>
      </div>

      {/* Credit & Standing Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Main Credit Balance Card */}
        <div className="md:col-span-2 rounded-3xl bg-gradient-to-br from-night-900 to-night-800 border border-night-line p-6 sm:p-7 text-ivory shadow-lg flex flex-col justify-between relative overflow-hidden">
          <div aria-hidden className="absolute -right-8 -bottom-8 w-48 h-48 bg-crimson/15 rounded-full blur-2xl pointer-events-none" />

          <div>
            <div className="flex items-center justify-between gap-4 border-b border-ivory/10 pb-4">
              <div>
                <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] font-bold uppercase tracking-[0.18em] text-champagne">
                  AVAILABLE JOURNEY CREDIT
                </span>
                <p className="text-3xl sm:text-4xl font-semibold tracking-tight font-price text-ivory mt-1">
                  {rupees(wallet.creditBalance)}
                </p>
              </div>
              <span className="rounded-full bg-crimson/20 border border-crimson/40 px-3 py-1 text-xs font-semibold text-ivory">
                {wallet.statusLabel}
              </span>
            </div>

            <p className="text-xs text-ivory-muted mt-4 leading-relaxed max-w-lg">
              Earn ₹5,000 loyalty credit for each completed expedition. Journey credits are automatically applicable to all hosted group departures and private trips.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-ivory/10 flex flex-wrap items-center justify-between gap-3 text-xs text-ivory-muted">
            <div className="flex items-center gap-2">
              <span>Member ID:</span>
              <span className="font-[family-name:var(--font-mono)] font-bold text-ivory">
                {wallet.memberNumber}
              </span>
              <button
                type="button"
                onClick={() => handleCopyMemberNumber(wallet.memberNumber)}
                className={`rounded-full border px-2.5 py-0.5 text-[0.625rem] transition-colors cursor-pointer ${
                  copiedKey === "member"
                    ? "border-ok-dark/50 bg-ok-dark/20 text-ivory font-semibold"
                    : "border-ivory/20 text-ivory-muted hover:text-ivory hover:bg-ivory/10"
                }`}
              >
                {copiedKey === "member" ? "✓ Copied" : "Copy"}
              </button>
            </div>
            <div>
              Expeditions Completed: <strong className="text-ivory">{wallet.completedTrips}</strong>
            </div>
          </div>
        </div>

        {/* Tier Privileges Summary Card */}
        <div className="rounded-3xl border border-paper-line bg-paper-0 p-6 flex flex-col justify-between">
          <div>
            <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-ink-muted block mb-1">
              Membership Standing
            </span>
            <h3 className="text-xl font-bold text-ink tracking-tight font-[family-name:var(--font-sans)]">
              {wallet.tier}
            </h3>
            <ul className="mt-4 space-y-2 text-xs text-ink-soft">
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-ok-paper" />
                <span>Priority booking on fixed-date tours</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-ok-paper" />
                <span>Direct coordinator group updates</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-ok-paper" />
                <span>Zero-fee departure date shifting</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-ok-paper" />
                <span>Cohorts capped at 10–20 travellers</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Active Promo Vouchers Section */}
      <div className="space-y-3 pt-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
          Available Expedition Vouchers & Promo Codes
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {wallet.coupons.map((c) => (
            <div
              key={c.code}
              className="rounded-3xl border border-paper-line bg-paper-0 p-5 flex flex-col justify-between hover:border-ink-muted/60 transition-all relative overflow-hidden"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-crimson/10 border border-crimson/25 px-3 py-0.5 text-xs font-bold text-crimson-deep font-[family-name:var(--font-mono)]">
                    {c.code}
                  </span>
                  <span className="text-xs font-bold text-ok-paper">
                    {c.discountType === "PERCENT" ? `${c.discountValue}% OFF` : `₹${c.discountValue.toLocaleString("en-IN")} OFF`}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-ink leading-snug">
                  {c.title}
                </h4>
                {c.description && (
                  <p className="text-xs text-ink-muted leading-relaxed">
                    {c.description}
                  </p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-paper-line flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-ink-muted text-[0.6875rem]">
                  {c.minOrderValue ? `Min. ₹${c.minOrderValue.toLocaleString("en-IN")}` : "No minimum"}
                </span>
                <div className="flex items-center gap-2">
                  <Link
                    href="/tours/"
                    className="text-[0.6875rem] font-semibold text-ink-soft hover:text-ink"
                  >
                    Browse trips →
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(c.code)}
                    className={`rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      copiedKey === `code:${c.code}`
                        ? "border-ok-paper/30 bg-ok-paper/10 text-ok-paper"
                        : "border-crimson/25 bg-crimson/5 text-crimson-deep hover:bg-crimson/10"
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
        <h2 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
          Rewards Activity Statement
        </h2>
        <div className="rounded-3xl border border-paper-line bg-paper-0 overflow-hidden">
          {/* Mobile Stacked Statement Rows */}
          <div className="divide-y divide-paper-line md:hidden">
            {wallet.ledger.map((item) => (
              <div key={item.id} className="p-4 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full bg-ok-paper/10 border border-ok-paper/25 px-2 py-0.5 text-[0.625rem] font-bold text-ok-paper uppercase">
                    Earned
                  </span>
                  <span className="font-price font-bold text-ok-paper">+{rupees(item.amount)}</span>
                </div>
                <p className="font-semibold text-ink">{item.title}</p>
                <p className="text-ink-muted text-[0.6875rem]">{item.description}</p>
                <p className="font-mono text-[0.625rem] text-ink-muted">
                  {new Date(item.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · Founding Cohort Batch Nº 001
                </p>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-xs">
            <thead className="bg-paper-50 border-b border-paper-line text-ink-muted font-semibold uppercase tracking-wider text-[0.6875rem]">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4">Booking ID</th>
                <th className="py-3 px-4">Rewards</th>
                <th className="py-3 px-4">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-line/70">
              {wallet.ledger.map((item) => (
                <tr key={item.id} className="hover:bg-paper-50/60">
                  <td className="py-3 px-4 font-mono text-ink-muted whitespace-nowrap">
                    {new Date(item.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center rounded-full bg-ok-paper/10 border border-ok-paper/25 px-2 py-0.5 text-[0.625rem] font-bold text-ok-paper uppercase">
                      Earned
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-ink">{item.title}</p>
                    <p className="text-ink-muted text-[0.6875rem]">{item.description}</p>
                  </td>
                  <td className="py-3 px-4 font-mono text-ink-muted">
                    —
                  </td>
                  <td className="py-3 px-4 font-price font-bold text-ok-paper whitespace-nowrap">
                    +{rupees(item.amount)}
                  </td>
                  <td className="py-3 px-4 text-ink-soft whitespace-nowrap font-medium text-[0.6875rem]">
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
