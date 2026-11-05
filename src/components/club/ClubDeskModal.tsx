"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ORIGINS } from "@/data/origins";
import { Spinner } from "@/components/ui/Spinner";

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

    // Global click listener to intercept clicks on <a href="#join"> or <a href="#status">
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
    // Lock body scroll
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
          payload: {
            source: "club_invitation",
            city,
            destinationWishlist: wishlist,
            travelStyle: style,
            whatsapp: phone.trim(),
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit invitation request.");
      }

      setJoinSuccess(true);
    } catch (err: unknown) {
      setJoinError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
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
    } catch {
      setLookupResult({
        found: false,
        error: "Could not connect to the membership directory. Please check your connection.",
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
      {/* Dimmed backdrop with blur */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
        onClick={closeModal}
        aria-hidden="true"
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-white/10 bg-night-900/95 p-6 text-ivory shadow-2xl backdrop-blur-2xl sm:p-8 animate-in fade-in zoom-in-95 duration-200">
        {/* Close Button */}
        <button
          type="button"
          onClick={closeModal}
          className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full border border-white/10 text-ivory-muted transition-colors hover:border-champagne/40 hover:text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne"
          aria-label="Close dialog"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        {/* Modal Header */}
        <div className="mb-6 pr-8">
          <p className="t-meta text-champagne text-[0.6875rem] uppercase tracking-[0.16em]">
            The ONEX Club Desk
          </p>
          <h2
            id="club-modal-title"
            className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-light text-ivory mt-1"
          >
            {tab === "join" ? "Request an Invitation" : "Check Member Standing"}
          </h2>
        </div>

        {/* Tab Switcher */}
        <div className="mb-6 flex rounded-xl border border-white/10 bg-night-950/60 p-1">
          <button
            type="button"
            onClick={() => setTab("join")}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold uppercase tracking-[0.12em] transition-all duration-200 ${
              tab === "join"
                ? "bg-night-800 text-ivory shadow-xs border border-white/10"
                : "text-ivory-muted hover:text-ivory"
            }`}
          >
            Request Invitation
          </button>
          <button
            type="button"
            onClick={() => setTab("status")}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold uppercase tracking-[0.12em] transition-all duration-200 ${
              tab === "status"
                ? "bg-night-800 text-ivory shadow-xs border border-white/10"
                : "text-ivory-muted hover:text-ivory"
            }`}
          >
            Check Standing
          </button>
        </div>

        {/* TAB 1: Request an Invitation */}
        {tab === "join" && (
          <div>
            {joinSuccess ? (
              <div className="grid gap-5 py-4 text-center">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-champagne/40 bg-champagne/10 text-champagne">
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2}>
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>

                <div className="grid gap-1.5">
                  <h3 className="font-[family-name:var(--font-display)] text-xl font-light text-ivory">
                    Request Received
                  </h3>
                  <p className="text-xs sm:text-sm text-ivory-muted leading-relaxed max-w-sm mx-auto">
                    Thank you, <strong className="text-ivory">{name}</strong>. Our team will review your application for
                    Batch Nº 001 and message your WhatsApp regarding cohort allocation.
                  </p>
                </div>

                <div className="mx-auto rounded-xl border border-white/10 bg-night-950/80 p-4 text-left max-w-sm w-full">
                  <p className="font-[family-name:var(--font-mono)] text-[0.625rem] uppercase tracking-wider text-ivory-muted">
                    Reference
                  </p>
                  <p className="font-[family-name:var(--font-mono)] text-base font-semibold text-champagne">
                    OXD-REQ-{Math.floor(1000 + Math.random() * 9000)}
                  </p>
                  <p className="mt-1 text-xs text-ivory-muted">
                    City: {city.toUpperCase()} · Wishlist: {wishlist}
                  </p>
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="btn btn-primary-night w-full text-xs font-semibold"
                  >
                    Done
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJoinSuccess(false);
                      setName("");
                      setPhone("");
                    }}
                    className="text-xs text-champagne underline underline-offset-4 hover:text-ivory"
                  >
                    Submit another request
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleJoinSubmit} className="grid gap-4">
                <div className="grid gap-1.5">
                  <label htmlFor="j-name" className="t-meta text-[0.6875rem] text-ivory-muted">
                    Full name
                  </label>
                  <input
                    id="j-name"
                    type="text"
                    required
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-11 w-full rounded-xl border border-white/10 bg-night-950/70 px-3.5 text-[16px] text-ivory placeholder:text-ivory-muted/30 outline-none transition-colors focus:border-champagne/60 focus:bg-night-900"
                  />
                </div>

                <div className="grid gap-1.5">
                  <label htmlFor="j-phone" className="t-meta text-[0.6875rem] text-ivory-muted">
                    WhatsApp number (with country code)
                  </label>
                  <input
                    id="j-phone"
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-11 w-full rounded-xl border border-white/10 bg-night-950/70 px-3.5 text-[16px] text-ivory placeholder:text-ivory-muted/30 outline-none transition-colors focus:border-champagne/60 focus:bg-night-900"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <label htmlFor="j-city" className="t-meta text-[0.6875rem] text-ivory-muted">
                      Departure city
                    </label>
                    <select
                      id="j-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="h-11 w-full rounded-xl border border-white/10 bg-night-950/70 px-3 text-[14px] text-ivory outline-none focus:border-champagne/60 focus:bg-night-900"
                    >
                      {ORIGINS.map((o) => (
                        <option key={o.slug} value={o.slug} className="bg-night-900 text-ivory">
                          {o.name}
                        </option>
                      ))}
                      <option value="other" className="bg-night-900 text-ivory">
                        Other Indian City
                      </option>
                      <option value="international" className="bg-night-900 text-ivory">
                        International
                      </option>
                    </select>
                  </div>

                  <div className="grid gap-1.5">
                    <label htmlFor="j-wishlist" className="t-meta text-[0.6875rem] text-ivory-muted">
                      Dream circuit
                    </label>
                    <select
                      id="j-wishlist"
                      value={wishlist}
                      onChange={(e) => setWishlist(e.target.value)}
                      className="h-11 w-full rounded-xl border border-white/10 bg-night-950/70 px-3 text-[14px] text-ivory outline-none focus:border-champagne/60 focus:bg-night-900"
                    >
                      <option value="Spiti & High Passes" className="bg-night-900 text-ivory">
                        Spiti: High Desert
                      </option>
                      <option value="Jaisalmer Desert Nights" className="bg-night-900 text-ivory">
                        Jaisalmer: Desert Nights
                      </option>
                      <option value="Varanasi River & Ritual" className="bg-night-900 text-ivory">
                        Varanasi: River & Ritual
                      </option>
                      <option value="Meghalaya Cloud Forest" className="bg-night-900 text-ivory">
                        Meghalaya: Cloud Forest
                      </option>
                      <option value="Rann Salt & Starlight" className="bg-night-900 text-ivory">
                        Kutch: White Rann
                      </option>
                      <option value="Udaipur Lake House" className="bg-night-900 text-ivory">
                        Udaipur: Lake House
                      </option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <label htmlFor="j-style" className="t-meta text-[0.6875rem] text-ivory-muted">
                    Travel style
                  </label>
                  <select
                    id="j-style"
                    value={style}
                    onChange={(e) => setStyle(e.target.value)}
                    className="h-11 w-full rounded-xl border border-white/10 bg-night-950/70 px-3 text-[14px] text-ivory outline-none focus:border-champagne/60 focus:bg-night-900"
                  >
                    <option value="Slow & Deliberate" className="bg-night-900 text-ivory">
                      Slow & Deliberate (Quiet stays, photography)
                    </option>
                    <option value="Active & High Elevation" className="bg-night-900 text-ivory">
                      Active (Hiking, elevation, remote passes)
                    </option>
                    <option value="Heritage & Stays" className="bg-night-900 text-ivory">
                      Heritage & Culture (Old quarters, regional food)
                    </option>
                  </select>
                </div>

                {joinError && (
                  <p className="rounded-xl bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-300">
                    {joinError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={joinSubmitting}
                  className="btn btn-primary-night mt-2 w-full h-12 flex items-center justify-center gap-2 rounded-xl text-xs font-semibold uppercase tracking-wider disabled:opacity-60"
                >
                  {joinSubmitting ? (
                    <>
                      <Spinner className="h-4 w-4 text-night-900" />
                      <span>Submitting…</span>
                    </>
                  ) : (
                    <span>Submit Request</span>
                  )}
                </button>

                <p className="text-center font-[family-name:var(--font-mono)] text-[0.625rem] text-ivory-muted">
                  Batch Nº 001 invitations are complimentary · No payment required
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
                <label htmlFor="s-phone" className="t-meta text-[0.6875rem] text-ivory-muted">
                  Phone number used during booking
                </label>
                <div className="flex gap-2">
                  <input
                    id="s-phone"
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={lookupPhone}
                    onChange={(e) => setLookupPhone(e.target.value)}
                    className="h-11 flex-1 rounded-xl border border-white/10 bg-night-950/70 px-3.5 text-[16px] text-ivory placeholder:text-ivory-muted/30 outline-none transition-colors focus:border-champagne/60 focus:bg-night-900"
                  />
                  <button
                    type="submit"
                    disabled={lookupLoading}
                    className="btn btn-primary-night h-11 px-5 rounded-xl text-xs font-semibold uppercase tracking-wider flex items-center gap-2 disabled:opacity-60"
                  >
                    {lookupLoading ? <Spinner className="h-4 w-4 text-night-900" /> : "Verify"}
                  </button>
                </div>
                <p className="text-[0.6875rem] text-ivory-muted">
                  Works for all completed tours, vacations, or founding profiles.
                </p>
              </div>
            </form>

            {/* Status Results */}
            {lookupResult && (
              <div className="mt-6">
                {lookupResult.found ? (
                  <div className="overflow-hidden rounded-xl border border-champagne/40 bg-gradient-to-br from-[#2a241b] via-[#1a1712] to-[#0f0d0a] p-5 shadow-lg">
                    <div className="flex items-start justify-between border-b border-champagne/20 pb-3">
                      <div>
                        <p className="font-[family-name:var(--font-mono)] text-[0.625rem] tracking-[0.2em] text-champagne uppercase">
                          Membership Verified
                        </p>
                        <h4 className="mt-0.5 font-[family-name:var(--font-display)] text-lg font-light text-ivory">
                          Welcome back, {lookupResult.firstName}
                        </h4>
                      </div>
                      <span className="rounded-full border border-champagne/40 bg-champagne/10 px-2.5 py-0.5 font-[family-name:var(--font-mono)] text-[0.625rem] text-champagne font-semibold uppercase">
                        {lookupResult.statusLabel}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 py-4 border-b border-champagne/15">
                      <div>
                        <p className="font-[family-name:var(--font-mono)] text-[0.625rem] uppercase tracking-wider text-ivory-muted">
                          Member Number
                        </p>
                        <p className="font-[family-name:var(--font-mono)] text-base font-semibold text-champagne">
                          {lookupResult.memberNumber}
                        </p>
                      </div>
                      <div>
                        <p className="font-[family-name:var(--font-mono)] text-[0.625rem] uppercase tracking-wider text-ivory-muted">
                          Active Credit
                        </p>
                        <p className="font-[family-name:var(--font-mono)] text-base font-semibold text-ivory">
                          {lookupResult.credits}
                        </p>
                      </div>
                    </div>

                    {lookupResult.perks && lookupResult.perks.length > 0 && (
                      <div className="pt-3">
                        <p className="font-[family-name:var(--font-mono)] text-[0.625rem] uppercase tracking-wider text-ivory-muted mb-2">
                          Active Privileges
                        </p>
                        <ul className="grid gap-1.5 text-xs text-ivory/80">
                          {lookupResult.perks.map((p, i) => (
                            <li key={i} className="flex items-center gap-2">
                              <span className="h-1.5 w-1.5 rounded-full bg-champagne" />
                              {p}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-white/10 bg-night-950/60 p-5 text-center">
                    <p className="text-xs sm:text-sm text-ivory-muted">
                      {lookupResult.message || "No membership record found for this number."}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setTab("join");
                        setPhone(lookupPhone);
                      }}
                      className="mt-3 inline-block font-[family-name:var(--font-mono)] text-xs uppercase tracking-wider text-champagne font-semibold hover:underline"
                    >
                      Request an Invitation for Batch Nº 001 →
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
