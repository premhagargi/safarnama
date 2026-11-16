"use client";

import React, { useState } from "react";
import { Me } from "@/lib/scout-session";
import { api, ApiError } from "@/lib/client-api";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/Spinner";
import { ORIGINS } from "@/data/origins";

interface CustomerProfileProps {
  user: Me;
  onRefresh: () => void;
}

export function CustomerProfile({ user, onRefresh }: CustomerProfileProps) {
  const [name, setName] = useState(user.name || "");
  const [originCity, setOriginCity] = useState(user.originCity || "delhi");
  const [travelStyle, setTravelStyle] = useState(user.travelStyle || "slow_deliberate");
  const [companyName, setCompanyName] = useState(user.companyName || "");
  const [gstin, setGstin] = useState(user.gstin || "");
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || name.trim().length < 2) {
      toast.error("Name must be at least 2 characters.");
      return;
    }

    if (gstin.trim() && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin.trim())) {
      toast.error("Invalid GSTIN Format", { description: "Must follow 15-character Indian format (e.g. 29AAAAA0000A1Z5)." });
      return;
    }

    setIsSaving(true);
    try {
      await api("/api/user/profile", {
        method: "PATCH",
        body: {
          name: name.trim(),
          originCity,
          travelStyle,
          companyName: companyName.trim() || null,
          gstin: gstin.trim().toUpperCase() || null,
        },
      });
      toast.success("Profile Updated", { description: "Your personal and billing preferences have been saved." });
      onRefresh();
    } catch (err) {
      toast.error("Update Failed", {
        description: err instanceof ApiError ? err.message : "Could not save profile changes.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Title */}
      <div className="pb-4 border-b border-slate-200/80">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          Profile & Preferences
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Manage your verified contact details, default departure origin, and corporate GSTIN billing.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Contact Info Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Personal & Verified Credentials
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Full Legal Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 outline-none focus:border-indigo-600 transition-colors"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Registered Email</label>
              <div className="relative">
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 pr-20 text-xs text-slate-500 outline-none cursor-not-allowed"
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.2 text-[0.625rem] font-bold text-emerald-700 uppercase">
                  Verified
                </span>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Mobile / WhatsApp Number</label>
              <div className="relative">
                <input
                  type="tel"
                  disabled
                  value={user.phone || "Not linked"}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 pr-20 text-xs text-slate-500 outline-none cursor-not-allowed"
                />
                {user.phone && (
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.2 text-[0.625rem] font-bold text-emerald-700 uppercase">
                    Verified
                  </span>
                )}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Account Role</label>
              <input
                type="text"
                disabled
                value={user.role}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-500 outline-none cursor-not-allowed uppercase font-mono"
              />
            </div>
          </div>
        </div>

        {/* Travel Preferences Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Default Departure Origin & Travel Style
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Preferred Home Departure City</label>
              <select
                value={originCity}
                onChange={(e) => setOriginCity(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 outline-none focus:border-indigo-600 bg-white"
              >
                {ORIGINS.map((o) => (
                  <option key={o.slug} value={o.slug}>
                    {o.name}
                  </option>
                ))}
              </select>
              <p className="text-[0.6875rem] text-slate-400 mt-1">
                Prices and flight logistics will pre-filter from this hub.
              </p>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Expedition Pace</label>
              <select
                value={travelStyle}
                onChange={(e) => setTravelStyle(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 outline-none focus:border-indigo-600 bg-white"
              >
                <option value="slow_deliberate">Slow & Deliberate (Immersion)</option>
                <option value="high_altitude">High-Altitude & Mountain Terrain</option>
                <option value="heritage_culture">Heritage, Architecture & Arts</option>
                <option value="desert_safari">Desert Stargazing & Solitude</option>
              </select>
            </div>
          </div>
        </div>

        {/* B2B Corporate Tax Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Corporate B2B Invoicing (Optional)
            </h2>
            <span className="text-[0.6875rem] font-semibold text-slate-400">SAC 998552</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Company / Entity Name</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Acme Ventures Pvt Ltd"
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 outline-none focus:border-indigo-600"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">GSTIN Number</label>
              <input
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="e.g. 29AAAAA0000A1Z5"
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 outline-none focus:border-indigo-600 uppercase font-mono"
              />
            </div>
          </div>
          <p className="text-[0.6875rem] text-slate-400">
            When provided, all future expedition tax receipts and booking confirmations are generated with your corporate GSTIN details for statutory input tax credit.
          </p>
        </div>

        {/* Submit Action */}
        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isSaving && <Spinner size={14} className="text-white" />}
            <span>{isSaving ? "Saving Preferences…" : "Save Profile Changes"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
