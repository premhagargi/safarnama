"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ORIGINS } from "@/data/origins";
import { Spinner } from "@/components/ui/Spinner";
import { toast } from "sonner";

interface MemberResult {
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

export function openClubDesk(tab: "join" | "status" = "join") {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("open-club-desk", { detail: { tab } }));
  }
}

export function ClubDeskModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState<"join" | "status">("join");

  // Form: Invitation
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("delhi");
  const [wishlist, setWishlist] = useState("Spiti & High Passes");
  const [style, setStyle] = useState("Slow & Deliberate");
  const [joinSubmitting, setJoinSubmitting] = useState(false);
  const [joinSuccess, setJoinSuccess] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  // Form: Status Lookup
  const [lookupPhone, setLookupPhone] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<MemberResult | null>(null);

  const closeModal = useCallback(() => {
    setIsOpen(false);
    if (typeof window !== "undefined") {
      if (window.location.hash === "#join" || window.location.hash === "#status") {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    }
  }, []);

  // Listen for hash changes & custom events & intercept links to #join and #status
  useEffect(() => {
    const checkHash = () => {
      const h = window.location.hash;
      if (h === "#join") {
        setTab("join");
        setIsOpen(true);
      } else if (h === "#status") {
        setTab("status");
        setIsOpen(true);
      }
    };

    checkHash();
    window.addEventListener("hashchange", checkHash);

    const handleCustomOpen = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.tab === "status") {
        setTab("status");
      } else {
        setTab("join");
      }
      setIsOpen(true);
    };
    window.addEventListener("open-club-desk", handleCustomOpen);

    const handleAnchorClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement)?.closest("a");
      if (!target) return;
      const href = target.getAttribute("href");
      if (href === "#join" || href?.endsWith("/club/#join")) {
        e.preventDefault();
        setTab("join");
        setIsOpen(true);
      } else if (href === "#status" || href?.endsWith("/club/#status")) {
        e.preventDefault();
        setTab("status");
        setIsOpen(true);
      }
    };
    document.addEventListener("click", handleAnchorClick);

    return () => {
      window.removeEventListener("hashchange", checkHash);
      window.removeEventListener("open-club-desk", handleCustomOpen);
      document.removeEventListener("click", handleAnchorClick);
    };
  }, []);

  // ESC key to close
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKey);
    const orig = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = orig;
    };
  }, [isOpen, closeModal]);

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setJoinError("Please provide your name and phone number.");
      return;
    }

    setJoinSubmitting(true);
    setJoinError(null);

    try {
      const res = await fetch("/api/inquiries/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "LEAD",
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          payload: {
            source: "club_invitation",
            city,
            destinationWishlist: wishlist,
            travelStyle: style,
            whatsapp: phone.trim(),
            email: email.trim() || undefined,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit invitation request.");
      }

      setJoinSuccess(true);
      toast.success("Invitation Request Received", {
        description: "Our membership desk will review your details and dispatch your pass.",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong. Please try again.";
      setJoinError(msg);
      toast.error("Application Notice", {
        description: msg,
      });
    } finally {
      setJoinSubmitting(false);
    }
  };

  const handleStatusLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupPhone.trim()) return;

    setLookupLoading(true);
    setLookupResult(null);

    try {
      const res = await fetch("/api/club/status/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: lookupPhone.trim() }),
      });

      const data = await res.json();
      setLookupResult(data);
      if (data.found) {
        toast.success("Membership Verified", {
          description: data.statusLabel || "Active club membership on record.",
        });
      } else {
        toast.info("No Active Membership Record", {
          description: "Request an invitation below to join Founding Cohort Batch Nº 001.",
        });
      }
    } catch {
      const fallbackErr = "Could not connect to the membership directory. Please check your connection.";
      setLookupResult({
        found: false,
        error: fallbackErr,
      });
      toast.error("Directory Lookup Failed", {
        description: fallbackErr,
      });
    } finally {
      setLookupLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="club-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      {/* Light Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={closeModal}
        aria-hidden="true"
      />

      {/* Clean White Modal Card */}
      <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl sm:p-8 animate-in fade-in zoom-in-95 duration-150">
        {/* Close Button */}
        <button
          type="button"
          onClick={closeModal}
          className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          aria-label="Close dialog"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        {/* Modal Header */}
        <div className="mb-6 pr-8">
          <p className="text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-slate-500">
            Membership Access
          </p>
          <h2
            id="club-modal-title"
            className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-1"
          >
            {tab === "join" ? "Request Membership" : "Check Membership Status"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            {tab === "join"
              ? "Submit your details to request an invitation to the private members club."
              : "Look up your existing membership records, credits, and journey status."}
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="mb-6 flex rounded-xl border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab("join")}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold uppercase tracking-[0.08em] transition-all duration-150 ${
              tab === "join"
                ? "bg-white text-slate-900 shadow-xs border border-slate-200/80"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Request Invitation
          </button>
          <button
            type="button"
            onClick={() => setTab("status")}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold uppercase tracking-[0.08em] transition-all duration-150 ${
              tab === "status"
                ? "bg-white text-slate-900 shadow-xs border border-slate-200/80"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Check Status
          </button>
        </div>

        {/* TAB 1: Request an Invitation */}
        {tab === "join" && (
          <div>
            {joinSuccess ? (
              <div className="grid gap-5 py-2 text-center">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200">
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2}>
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>

                <div className="grid gap-1">
                  <h3 className="text-lg font-bold text-slate-900">
                    Request Received
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
                    Thank you, <strong className="text-slate-900">{name}</strong>. We have received your inquiry. Our membership team will contact you on WhatsApp with next steps.
                  </p>
                </div>

                <div className="mx-auto rounded-xl border border-slate-200 bg-slate-50 p-4 text-left max-w-sm w-full">
                  <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-500">
                    Reference
                  </p>
                  <p className="font-mono text-base font-bold text-slate-900 mt-0.5">
                    OXD-REQ-{Math.floor(1000 + Math.random() * 9000)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    City: {city.toUpperCase()} · Destination: {wishlist}
                  </p>
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="h-11 w-full rounded-xl bg-slate-900 text-xs font-semibold uppercase tracking-wider text-white hover:bg-slate-800 transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJoinSuccess(false);
                      setName("");
                      setPhone("");
                    }}
                    className="text-xs text-slate-600 underline underline-offset-4 hover:text-slate-900"
                  >
                    Submit another request
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleJoinSubmit} className="grid gap-4">
                <div className="grid gap-1.5">
                  <label htmlFor="j-name" className="text-xs font-semibold text-slate-700">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="j-name"
                    type="text"
                    required
                    placeholder="e.g. Vikramaditya Sharma"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-800 focus:ring-1 focus:ring-slate-800"
                  />
                </div>

                <div className="grid gap-1.5">
                  <label htmlFor="j-phone" className="text-xs font-semibold text-slate-700">
                    WhatsApp Number (with country code) <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="j-phone"
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-800 focus:ring-1 focus:ring-slate-800"
                  />
                </div>

                <div className="grid gap-1.5">
                  <label htmlFor="j-email" className="text-xs font-semibold text-slate-700">
                    Email Address <span className="text-slate-400 font-normal">(for pass & confirmation)</span>
                  </label>
                  <input
                    id="j-email"
                    type="email"
                    placeholder="e.g. vikram@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-800 focus:ring-1 focus:ring-slate-800"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <label htmlFor="j-city" className="text-xs font-semibold text-slate-700">
                      Departure City
                    </label>
                    <select
                      id="j-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-slate-800 focus:ring-1 focus:ring-slate-800"
                    >
                      {ORIGINS.map((o) => (
                        <option key={o.slug} value={o.slug}>
                          {o.name}
                        </option>
                      ))}
                      <option value="other">Other Indian City</option>
                      <option value="international">International</option>
                    </select>
                  </div>

                  <div className="grid gap-1.5">
                    <label htmlFor="j-wishlist" className="text-xs font-semibold text-slate-700">
                      Destination of Interest
                    </label>
                    <select
                      id="j-wishlist"
                      value={wishlist}
                      onChange={(e) => setWishlist(e.target.value)}
                      className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-slate-800 focus:ring-1 focus:ring-slate-800"
                    >
                      <option value="Spiti & High Passes">Spiti: High Desert</option>
                      <option value="Jaisalmer Desert Nights">Jaisalmer: Desert Nights</option>
                      <option value="Varanasi River & Ritual">Varanasi: River & Ritual</option>
                      <option value="Meghalaya Cloud Forest">Meghalaya: Cloud Forest</option>
                      <option value="Rann Salt & Starlight">Kutch: White Rann</option>
                      <option value="Udaipur Lake House">Udaipur: Lake House</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <label htmlFor="j-style" className="text-xs font-semibold text-slate-700">
                    Travel Preference
                  </label>
                  <select
                    id="j-style"
                    value={style}
                    onChange={(e) => setStyle(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-slate-800 focus:ring-1 focus:ring-slate-800"
                  >
                    <option value="Slow & Deliberate">
                      Slow & Leisure (Boutique stays, photography)
                    </option>
                    <option value="Active & High Elevation">
                      Active & Adventure (Hiking, passes, remote trails)
                    </option>
                    <option value="Heritage & Stays">
                      Heritage & Culture (Old quarters, regional food)
                    </option>
                  </select>
                </div>

                {joinError && (
                  <p className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                    {joinError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={joinSubmitting}
                  className="mt-2 h-11 w-full rounded-xl bg-slate-900 text-xs font-semibold uppercase tracking-wider text-white hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {joinSubmitting ? (
                    <>
                      <Spinner size={16} className="text-white" />
                      <span>Submitting…</span>
                    </>
                  ) : (
                    <span>Submit Request</span>
                  )}
                </button>

                <p className="text-center text-[0.6875rem] text-slate-500">
                  Membership inquiries are complimentary · No application fee required
                </p>
              </form>
            )}
          </div>
        )}

        {/* TAB 2: Check Member Status */}
        {tab === "status" && (
          <div>
            <form onSubmit={handleStatusLookup} className="grid gap-4">
              <div className="grid gap-1.5">
                <label htmlFor="s-phone" className="text-xs font-semibold text-slate-700">
                  Phone Number
                </label>
                <div className="flex gap-2">
                  <input
                    id="s-phone"
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={lookupPhone}
                    onChange={(e) => setLookupPhone(e.target.value)}
                    className="h-11 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-slate-800 focus:ring-1 focus:ring-slate-800"
                  />
                  <button
                    type="submit"
                    disabled={lookupLoading}
                    className="h-11 px-5 rounded-xl bg-slate-900 text-xs font-semibold uppercase tracking-wider text-white hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center gap-2"
                  >
                    {lookupLoading ? <Spinner size={14} className="text-white" /> : "Verify"}
                  </button>
                </div>
                <p className="text-[0.6875rem] text-slate-500">
                  Enter the phone number used when booking your tour or membership.
                </p>
              </div>
            </form>

            {/* Status Results */}
            {lookupResult && (
              <div className="mt-6">
                {lookupResult.found ? (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-5 shadow-xs">
                    <div className="flex items-start justify-between border-b border-slate-200 pb-3">
                      <div>
                        <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-500">
                          Membership Record
                        </p>
                        <h4 className="mt-0.5 text-base font-bold text-slate-900">
                          {lookupResult.firstName}
                        </h4>
                      </div>
                      <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-white uppercase">
                        {lookupResult.statusLabel}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 py-4 border-b border-slate-200">
                      <div>
                        <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-500">
                          Member ID
                        </p>
                        <p className="font-mono text-base font-bold text-slate-900 mt-0.5">
                          {lookupResult.memberNumber}
                        </p>
                      </div>
                      <div>
                        <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-500">
                          Active Credits
                        </p>
                        <p className="font-mono text-base font-bold text-slate-900 mt-0.5">
                          {lookupResult.credits}
                        </p>
                      </div>
                    </div>

                    {lookupResult.perks && lookupResult.perks.length > 0 && (
                      <div className="pt-3">
                        <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-500 mb-2">
                          Active Benefits
                        </p>
                        <ul className="grid gap-1.5 text-xs text-slate-700">
                          {lookupResult.perks.map((p, i) => (
                            <li key={i} className="flex items-center gap-2">
                              <span className="h-1.5 w-1.5 rounded-full bg-slate-900" />
                              {p}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
                    <p className="text-xs sm:text-sm text-slate-600">
                      {lookupResult.message || "No membership record found for this number."}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setTab("join");
                        setPhone(lookupPhone);
                      }}
                      className="mt-3 inline-block text-xs uppercase tracking-wider font-semibold text-slate-900 hover:underline"
                    >
                      Request an Invitation →
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
