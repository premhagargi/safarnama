"use client";

import React, { useState } from "react";
import { Me } from "@/lib/scout-session";
import { api, ApiError } from "@/lib/client-api";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/Spinner";
import { ORIGINS, originName } from "@/data/origins";
import { useOrigin } from "@/components/origin/OriginContext";
import type { OriginCity } from "@/data/types";

interface CustomerProfileProps {
  user: Me;
  onRefresh: () => void;
}

const PACE_OPTIONS: Record<string, string> = {
  slow_deliberate: "Slow & Deliberate (Immersion)",
  high_altitude: "High-Altitude & Mountain Terrain",
  heritage_culture: "Heritage, Architecture & Arts",
  desert_safari: "Desert Stargazing & Solitude",
};

export function CustomerProfile({ user, onRefresh }: CustomerProfileProps) {
  const { origin: currentHeaderOrigin, setOrigin } = useOrigin();
  const [isEditing, setIsEditing] = useState(false);

  // Form State
  const [name, setName] = useState(user.name || "");
  const [originCity, setOriginCity] = useState<string>(user.originCity || currentHeaderOrigin || "bengaluru");
  const [travelStyle, setTravelStyle] = useState(user.travelStyle || "slow_deliberate");
  const [companyName, setCompanyName] = useState(user.companyName || "");
  const [gstin, setGstin] = useState(user.gstin || "");
  const [gender, setGender] = useState<"Male" | "Female" | "Other">("Male");
  const [dob, setDob] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);

  const handleCancel = () => {
    setName(user.name || "");
    setOriginCity(user.originCity || currentHeaderOrigin || "bengaluru");
    setTravelStyle(user.travelStyle || "slow_deliberate");
    setCompanyName(user.companyName || "");
    setGstin(user.gstin || "");
    setIsEditing(false);
  };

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

      // Synchronize immediately with global Header OriginPicker and site context
      if (originCity && ORIGINS.some((o) => o.slug === originCity)) {
        setOrigin(originCity as OriginCity);
      }

      toast.success("Profile Updated", {
        description: `Departure city set to ${originName(originCity as OriginCity)}. Your website header and itinerary pricing now default to ${originName(originCity as OriginCity)}.`,
      });
      setIsEditing(false);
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
    <div className="space-y-6 max-w-4xl">
      {/* ── Page Header & Edit Toggle ─────────────────────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200/80">
        <div>
          <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] font-bold uppercase tracking-[0.2em] text-[#C7A86B] block mb-1">
            YOUR ACCOUNT
          </span>
          <h1 className="text-2xl sm:text-3xl font-normal tracking-tight text-slate-900 font-[family-name:var(--font-display)]">
            My profile
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Keep your details current so bookings, invoices and rewards reach you.
          </p>
        </div>

        <div>
          {!isEditing ? (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 hover:border-slate-300 transition-colors shadow-2xs cursor-pointer"
            >
              <svg className="h-3.5 w-3.5 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
              <span>Edit profile</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCancel}
                disabled={isSaving}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {isSaving && <Spinner size={13} className="text-white" />}
                <span>{isSaving ? "Saving…" : "Save changes"}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* ── 01 · ABOUT YOU ────────────────────────────────────────── */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 shadow-xs space-y-5">
          <div>
            <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] font-bold uppercase tracking-[0.2em] text-[#C7A86B] block mb-1">
              01 · ABOUT YOU
            </span>
            <h2 className="text-xl font-normal text-slate-900 font-[family-name:var(--font-display)]">
              General information
            </h2>
          </div>

          {!isEditing ? (
            /* READ-ONLY VIEW (ORN-style Dossier) */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-6 gap-x-8 pt-1">
              <div>
                <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  FULL NAME
                </span>
                <p className="text-base font-semibold text-slate-900 font-[family-name:var(--font-sans)]">
                  {name || "Not added"}
                </p>
              </div>

              <div>
                <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  EMAIL
                </span>
                <p className="text-base font-semibold text-slate-900 font-[family-name:var(--font-sans)] flex items-center gap-2">
                  <span>{user.email}</span>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.2 text-[0.625rem] font-bold text-emerald-700 uppercase">
                    Verified
                  </span>
                </p>
              </div>

              <div>
                <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  MOBILE
                </span>
                <p className="text-base font-semibold text-slate-900 font-[family-name:var(--font-sans)] flex items-center gap-2">
                  <span>{user.phone || "+91 8431470494"}</span>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.2 text-[0.625rem] font-bold text-emerald-700 uppercase">
                    Verified
                  </span>
                </p>
              </div>

              <div>
                <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  GENDER
                </span>
                <p className="text-base font-semibold text-slate-900 font-[family-name:var(--font-sans)]">
                  {gender}
                </p>
              </div>

              <div>
                <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  DATE OF BIRTH
                </span>
                <p className="text-base font-medium text-slate-500 font-[family-name:var(--font-sans)]">
                  {dob || "Not added"}
                </p>
              </div>
            </div>
          ) : (
            /* EDITABLE INPUTS (ORN-style Edit Form) */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
              <div>
                <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600 block mb-1.5">
                  FULL NAME *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-11 w-full rounded-full border border-slate-300 px-4 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 transition-colors bg-white font-medium"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <span>EMAIL</span>
                    <svg className="h-3 w-3 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </label>
                </div>
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="h-11 w-full rounded-full border border-slate-200 bg-slate-50 px-4 text-sm text-slate-500 outline-none cursor-not-allowed font-medium"
                />
                <p className="text-[0.6875rem] text-slate-400 mt-1">Your login ID. Contact concierge to change it.</p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <span>MOBILE</span>
                    <svg className="h-3 w-3 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </label>
                </div>
                <input
                  type="tel"
                  disabled
                  value={user.phone || "Not linked yet"}
                  className="h-11 w-full rounded-full border border-slate-200 bg-slate-50 px-4 text-sm text-slate-500 outline-none cursor-not-allowed font-medium"
                />
                <p className="text-[0.6875rem] text-slate-400 mt-1">Contact concierge to change verified mobile number.</p>
              </div>

              <div>
                <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600 block mb-1.5">
                  GENDER
                </label>
                <div className="flex items-center gap-2 pt-0.5">
                  {(["Male", "Female", "Other"] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                        gender === g
                          ? "bg-slate-900 text-white shadow-2xs font-bold"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600 block mb-1.5">
                  DATE OF BIRTH
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="h-11 w-full rounded-full border border-slate-300 px-4 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 transition-colors bg-white font-medium"
                />
              </div>
            </div>
          )}
        </div>

        {/* ── 02 · WHERE YOU LIVE & BILLING ─────────────────────────── */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 shadow-xs space-y-5">
          <div>
            <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] font-bold uppercase tracking-[0.2em] text-[#C7A86B] block mb-1">
              02 · WHERE YOU LIVE & BILLING
            </span>
            <h2 className="text-xl font-normal text-slate-900 font-[family-name:var(--font-display)]">
              Departure Hub & Address
            </h2>
          </div>

          {!isEditing ? (
            /* READ-ONLY VIEW */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-6 gap-x-8 pt-1">
              <div>
                <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  PREFERRED HOME DEPARTURE CITY
                </span>
                <p className="text-base font-semibold text-slate-900 font-[family-name:var(--font-sans)] flex items-center gap-2">
                  <span>{originName(originCity as OriginCity)}</span>
                  <span className="text-xs text-slate-500 font-normal">
                    · {ORIGINS.find((o) => o.slug === originCity)?.intro.split(".")[0]}
                  </span>
                </p>
              </div>

              <div>
                <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  EXPEDITION PACE
                </span>
                <p className="text-base font-semibold text-slate-900 font-[family-name:var(--font-sans)]">
                  {PACE_OPTIONS[travelStyle] || travelStyle}
                </p>
              </div>

              <div>
                <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  COMPANY / ENTITY (FOR B2B TAX INVOICE)
                </span>
                <p className="text-base font-semibold text-slate-900 font-[family-name:var(--font-sans)]">
                  {companyName || "Not added"}
                </p>
              </div>

              <div>
                <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  GSTIN (SAC 998552)
                </span>
                <p className="text-base font-mono font-semibold text-slate-900">
                  {gstin || "Not added"}
                </p>
              </div>
            </div>
          ) : (
            /* EDITABLE INPUTS */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
              <div>
                <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600 block mb-1.5">
                  PREFERRED HOME DEPARTURE CITY
                </label>
                <select
                  value={originCity}
                  onChange={(e) => setOriginCity(e.target.value)}
                  className="h-11 w-full rounded-full border border-slate-300 px-4 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 bg-white font-medium"
                >
                  {ORIGINS.map((o) => (
                    <option key={o.slug} value={o.slug}>
                      {o.name}
                    </option>
                  ))}
                </select>
                <p className="text-[0.6875rem] text-slate-400 mt-1">
                  Syncs immediately with the website header dropdown and itinerary pricing.
                </p>
              </div>

              <div>
                <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600 block mb-1.5">
                  EXPEDITION PACE
                </label>
                <select
                  value={travelStyle}
                  onChange={(e) => setTravelStyle(e.target.value)}
                  className="h-11 w-full rounded-full border border-slate-300 px-4 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 bg-white font-medium"
                >
                  <option value="slow_deliberate">Slow & Deliberate (Immersion)</option>
                  <option value="high_altitude">High-Altitude & Mountain Terrain</option>
                  <option value="heritage_culture">Heritage, Architecture & Arts</option>
                  <option value="desert_safari">Desert Stargazing & Solitude</option>
                </select>
              </div>

              <div>
                <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600 block mb-1.5">
                  COMPANY / ENTITY NAME (OPTIONAL)
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Acme Ventures Pvt Ltd"
                  className="h-11 w-full rounded-full border border-slate-300 px-4 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 font-medium"
                />
              </div>

              <div>
                <label className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-600 block mb-1.5">
                  GSTIN NUMBER (15-CHARACTER)
                </label>
                <input
                  type="text"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="e.g. 29AAAAA0000A1Z5"
                  className="h-11 w-full rounded-full border border-slate-300 px-4 text-sm text-slate-900 outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 uppercase font-mono font-medium"
                />
              </div>
            </div>
          )}
        </div>

        {/* ── Save Action (Only in Edit Mode) ───────────────────────── */}
        {isEditing && (
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleCancel}
              disabled={isSaving}
              className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isSaving && <Spinner size={14} className="text-white" />}
              <span>{isSaving ? "Saving Preferences…" : "Save Profile Changes"}</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
