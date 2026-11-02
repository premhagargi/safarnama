"use client";

import React, { useState, useEffect } from "react";
import { Reveal } from "@/components/scroll/primitives";
import { ORIGINS, originName } from "@/data/origins";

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

export function ClubDesk() {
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

  // Check URL hash to switch tab
  useEffect(() => {
    const handleHash = () => {
      if (window.location.hash === "#status") setTab("status");
      else if (window.location.hash === "#join") setTab("join");
    };
    handleHash();
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, []);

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
    } catch (err: any) {
      setJoinError(err.message || "Something went wrong. Please try again.");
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
        error: "Could not connect to the membership directory. Please check your network.",
      });
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <section id="desk" className="surface-paper section border-b border-paper-line" aria-labelledby="desk-h">
      <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.3fr] lg:gap-16">
        <Reveal className="grid content-start gap-4">
          <p data-reveal-item className="t-meta text-brass">
            The Membership Desk
          </p>
          <h2 id="desk-h" data-reveal-item className="t-display-m">
            Join Batch Nº 001, <br />
            <em className="font-normal italic">or verify your standing.</em>
          </h2>
          <p data-reveal-item className="measure text-[1.0625rem] text-ink-muted leading-relaxed">
            Every application for Founding Batch Nº 001 is reviewed directly by our expedition curators.
            If you have already travelled with ONEX, your benefits and ledger credits are already recorded
            under your phone number.
          </p>

          <div data-reveal-item className="mt-4 grid gap-3 border-l-2 border-brass/40 pl-5 text-[0.875rem] text-ink-muted">
            <p>
              <strong className="text-ink">No spam, ever:</strong> Your phone number is only used to coordinate
              your membership, dispatch your brass tag, and send booking priority alerts.
            </p>
          </div>
        </Reveal>

        {/* The Interactive Console Box */}
        <div className="relative overflow-hidden rounded-2xl border border-paper-line bg-white p-6 shadow-sm sm:p-8">
          {/* Dual Tab Switcher */}
          <div className="mb-8 flex rounded-full border border-paper-line bg-paper-50 p-1">
            <button
              id="join"
              type="button"
              onClick={() => {
                setTab("join");
                window.location.hash = "join";
              }}
              className={`flex-1 rounded-full py-2 font-[family-name:var(--font-mono)] text-[0.75rem] uppercase tracking-[0.12em] transition-all duration-200 ${
                tab === "join"
                  ? "bg-night-900 text-ivory font-semibold shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Request an Invitation
            </button>
            <button
              id="status"
              type="button"
              onClick={() => {
                setTab("status");
                window.location.hash = "status";
              }}
              className={`flex-1 rounded-full py-2 font-[family-name:var(--font-mono)] text-[0.75rem] uppercase tracking-[0.12em] transition-all duration-200 ${
                tab === "status"
                  ? "bg-night-900 text-ivory font-semibold shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Check Member Status
            </button>
          </div>

          {/* TAB 1: Request an Invitation */}
          {tab === "join" && (
            <div>
              {joinSuccess ? (
                <div className="grid gap-6 py-4 text-center">
                  <div className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-brass/40 bg-brass/10 text-brass">
                    <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2}>
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>

                  <div className="grid gap-2">
                    <h3 className="font-[family-name:var(--font-display)] text-[1.625rem] font-light text-ink">
                      Invitation Request Received
                    </h3>
                    <p className="text-[0.9375rem] text-ink-muted leading-relaxed max-w-md mx-auto">
                      Thank you, <strong className="text-ink">{name}</strong>. Our expedition team is reviewing
                      your request for Founding Cohort Batch Nº 001. We will reach out via WhatsApp with your allocation details.
                    </p>
                  </div>

                  <div className="mx-auto mt-2 rounded-xl border border-paper-line bg-paper-50 p-4 text-left max-w-sm">
                    <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ink-muted">
                      Application Reference
                    </p>
                    <p className="font-[family-name:var(--font-mono)] text-[1.125rem] font-semibold text-brass">
                      OXD-REQ-{Math.floor(1000 + Math.random() * 9000)}
                    </p>
                    <p className="mt-1 text-[0.75rem] text-ink-muted">
                      City: {city.toUpperCase()} · Wishlist: {wishlist}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setJoinSuccess(false);
                      setName("");
                      setPhone("");
                    }}
                    className="mt-2 text-[0.8125rem] text-brass underline underline-offset-4"
                  >
                    Submit another request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleJoinSubmit} className="grid gap-4.5">
                  <div className="grid gap-1">
                    <label htmlFor="j-name" className="t-meta text-ink-muted">
                      Your full name
                    </label>
                    <input
                      id="j-name"
                      type="text"
                      required
                      placeholder="e.g. Kabir Bedi"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="h-11 rounded-lg border border-paper-line bg-paper-50 px-3.5 text-[0.9375rem] text-ink outline-none transition-colors focus:border-ink/50 focus:bg-white"
                    />
                  </div>

                  <div className="grid gap-1">
                    <label htmlFor="j-phone" className="t-meta text-ink-muted">
                      WhatsApp number (with country code)
                    </label>
                    <input
                      id="j-phone"
                      type="tel"
                      required
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="h-11 rounded-lg border border-paper-line bg-paper-50 px-3.5 text-[0.9375rem] text-ink outline-none transition-colors focus:border-ink/50 focus:bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="grid gap-1">
                      <label htmlFor="j-city" className="t-meta text-ink-muted">
                        Departure city
                      </label>
                      <select
                        id="j-city"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="h-11 rounded-lg border border-paper-line bg-paper-50 px-3 text-[0.875rem] text-ink outline-none focus:border-ink/50 focus:bg-white"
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

                    <div className="grid gap-1">
                      <label htmlFor="j-wishlist" className="t-meta text-ink-muted">
                        Dream Circuit
                      </label>
                      <select
                        id="j-wishlist"
                        value={wishlist}
                        onChange={(e) => setWishlist(e.target.value)}
                        className="h-11 rounded-lg border border-paper-line bg-paper-50 px-3 text-[0.875rem] text-ink outline-none focus:border-ink/50 focus:bg-white"
                      >
                        <option value="Spiti & High Passes">Spiti: High Desert</option>
                        <option value="Jaisalmer Desert Nights">Jaisalmer: Desert Nights</option>
                        <option value="Varanasi River & Ritual">Varanasi: River and Ritual</option>
                        <option value="Meghalaya Cloud Forest">Meghalaya: Cloud Forest</option>
                        <option value="Rann Salt & Starlight">Kutch: White Rann</option>
                        <option value="Udaipur Lake House">Udaipur: Lake House</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-1">
                    <label htmlFor="j-style" className="t-meta text-ink-muted">
                      Travel style & pace
                    </label>
                    <select
                      id="j-style"
                      value={style}
                      onChange={(e) => setStyle(e.target.value)}
                      className="h-11 rounded-lg border border-paper-line bg-paper-50 px-3 text-[0.875rem] text-ink outline-none focus:border-ink/50 focus:bg-white"
                    >
                      <option value="Slow & Deliberate">Slow & Deliberate (Quiet stays, photography)</option>
                      <option value="Active & High Elevation">Active (Hiking, elevation, remote passes)</option>
                      <option value="Heritage & Stays">Heritage & Culture (Old quarters, regional food)</option>
                    </select>
                  </div>

                  {joinError && (
                    <p className="rounded-lg bg-red-50 p-3 text-[0.8125rem] text-red-600 border border-red-200">
                      {joinError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={joinSubmitting}
                    className="btn btn-primary mt-2 w-full text-center"
                  >
                    {joinSubmitting ? "Submitting Application…" : "Submit Invitation Request"}
                  </button>

                  <p className="text-center font-[family-name:var(--font-mono)] text-[0.6875rem] text-ink-muted">
                    Batch Nº 001 invitations are complimentary · No payment requested
                  </p>
                </form>
              )}
            </div>
          )}

          {/* TAB 2: Check Member Status */}
          {tab === "status" && (
            <div>
              <form onSubmit={handleStatusLookup} className="grid gap-4">
                <div className="grid gap-1">
                  <label htmlFor="s-phone" className="t-meta text-ink-muted">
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
                      className="h-11 flex-1 rounded-lg border border-paper-line bg-paper-50 px-3.5 text-[0.9375rem] text-ink outline-none transition-colors focus:border-ink/50 focus:bg-white"
                    />
                    <button
                      type="submit"
                      disabled={lookupLoading}
                      className="btn btn-primary h-11 px-5"
                    >
                      {lookupLoading ? "Looking up…" : "Verify"}
                    </button>
                  </div>
                  <p className="mt-1 text-[0.75rem] text-ink-muted">
                    Works for all completed tours, vacations, or registered founding profiles.
                  </p>
                </div>
              </form>

              {/* Status Lookup Results Card */}
              {lookupResult && (
                <div className="mt-6">
                  {lookupResult.found ? (
                    <div className="overflow-hidden rounded-xl border border-champagne/50 bg-night-900 text-ivory p-6 shadow-md">
                      <div className="flex items-start justify-between border-b border-night-line pb-4">
                        <div>
                          <p className="font-[family-name:var(--font-mono)] text-[0.625rem] tracking-[0.2em] text-champagne uppercase">
                            Membership Verified
                          </p>
                          <h4 className="mt-0.5 font-[family-name:var(--font-display)] text-[1.375rem] font-light">
                            Welcome back, {lookupResult.firstName}
                          </h4>
                        </div>
                        <span className="rounded-full border border-champagne/40 bg-champagne/10 px-2.5 py-0.5 font-[family-name:var(--font-mono)] text-[0.6875rem] text-champagne font-semibold uppercase">
                          {lookupResult.statusLabel}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-4 py-4 border-b border-night-line">
                        <div>
                          <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ivory-muted">
                            Member Number
                          </p>
                          <p className="font-[family-name:var(--font-mono)] text-[1.125rem] font-bold text-champagne">
                            {lookupResult.memberNumber}
                          </p>
                        </div>
                        <div>
                          <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ivory-muted">
                            Active Ledger Credit
                          </p>
                          <p className="font-[family-name:var(--font-mono)] text-[1.125rem] font-bold text-ivory">
                            {lookupResult.credits}
                          </p>
                        </div>
                      </div>

                      {lookupResult.perks && lookupResult.perks.length > 0 && (
                        <div className="pt-4">
                          <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ivory-muted mb-2">
                            Active Privileges
                          </p>
                          <ul className="grid gap-1.5 text-[0.8125rem] text-ivory/80">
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
                    <div className="rounded-xl border border-paper-line bg-paper-50 p-5 text-center">
                      <p className="text-[0.875rem] text-ink-muted">
                        {lookupResult.message || "No membership record found for this number."}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setTab("join");
                          setPhone(lookupPhone);
                        }}
                        className="mt-3 inline-block font-[family-name:var(--font-mono)] text-[0.75rem] uppercase tracking-wider text-brass font-semibold hover:underline"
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
    </section>
  );
}
