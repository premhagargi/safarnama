"use client";

import { ConsentCheck } from "@/components/legal/ConsentCheck";
import React, { useState, useEffect, useCallback } from "react";
import { ORIGINS } from "@/data/origins";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { toast } from "sonner";
import { fetchJsonWithTimeout, submitInquiry, guestMessage } from "@/lib/client-api";
import { useOrigin } from "@/components/origin/OriginContext";
import { useSession } from "@/lib/scout-session";
import { useFormCheck } from "@/lib/form-check";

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
  const { origin } = useOrigin();
  const { me } = useSession();
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState<"join" | "status">("join");
  const joinCheck = useFormCheck();
  const lookupCheck = useFormCheck();

  // Form: Invitation
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState<string>(origin);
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

  // Pre-fill city from OriginContext and contact details from active session
  useEffect(() => {
    setCity(origin);
  }, [origin]);

  useEffect(() => {
    if (!me) return;
    if (me.name) setName((prev) => prev || me.name || "");
    if (me.phone) {
      setPhone((prev) => prev || me.phone || "");
      setLookupPhone((prev) => prev || me.phone || "");
    }
    if (me.email) setEmail((prev) => prev || me.email || "");
  }, [me]);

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

  const handleJoinSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!joinCheck.check(e.currentTarget)) return;
    if (!name.trim() || !phone.trim()) {
      setJoinError("Please provide your name and phone number.");
      return;
    }

    setJoinSubmitting(true);
    setJoinError(null);

    try {
      await submitInquiry({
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
      });

      setJoinSuccess(true);
      toast.success("Invitation request received", {
        description: "We'll message you on WhatsApp about next steps.",
      });
    } catch (err: unknown) {
      const msg = guestMessage(err, "That didn't go through. Try again.");
      setJoinError(msg);
      toast.error("Request not sent", {
        description: msg,
      });
    } finally {
      setJoinSubmitting(false);
    }
  };

  const handleStatusLookup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!lookupCheck.check(e.currentTarget)) return;
    if (!lookupPhone.trim()) return;

    setLookupLoading(true);
    setLookupResult(null);

    try {
      const data = await fetchJsonWithTimeout<MemberResult>("/api/club/status/", {
        method: "POST",
        body: { phone: lookupPhone.trim() },
      });
      setLookupResult(data);
      if (data.found) {
        toast.success("Membership verified", {
          description: data.statusLabel || "Active club membership on record.",
        });
      } else {
        toast.info("No membership found", {
          description: "Request an invitation below to join Founding Cohort Batch Nº 001.",
        });
      }
    } catch (err) {
      const fallbackErr =
        guestMessage(err, "Could not connect to the membership directory. Please check your connection.");
      setLookupResult({
        found: false,
        error: fallbackErr,
      });
      toast.error("Couldn't check membership", {
        description: fallbackErr,
      });
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      size="md"
      labelledBy="club-modal-title"
      busy={joinSubmitting || lookupLoading}
    >
      {/* Modal Header */}
      <div className="mb-6">
        <p className="t-label text-crimson">
          Membership Access
        </p>
        <h2
          id="club-modal-title"
          className="t-title-l text-ink mt-1"
        >
          {tab === "join" ? "Request Membership" : "Check Membership Status"}
        </h2>
        <p className="t-body-sm text-ink-muted mt-1">
          {tab === "join"
            ? "Submit your details to request an invitation to the private members club."
            : "Look up your existing membership records, credits, and journey status."}
        </p>
      </div>

      {/* Tab Switcher */}
      <div className="mb-6 flex rounded-full border border-paper-line bg-paper-100 p-1">
        <button
          type="button"
          onClick={() => setTab("join")}
          className={`flex-1 rounded-full py-2 t-label transition-all duration-quick cursor-pointer ${
            tab === "join"
              ? "bg-paper-0 text-ink shadow-xs border border-paper-line"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          Request Invitation
        </button>
        <button
          type="button"
          onClick={() => setTab("status")}
          className={`flex-1 rounded-full py-2 t-label transition-all duration-quick cursor-pointer ${
            tab === "status"
              ? "bg-paper-0 text-ink shadow-xs border border-paper-line"
              : "text-ink-muted hover:text-ink"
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
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-ok-paper/10 text-ok-paper border border-ok-paper/25">
                <Icon name="check" size={24} strokeWidth={2} />
              </div>

              <div className="grid gap-1">
                <h3 className="t-title text-ink">
                  Request received
                </h3>
                <p className="t-body-sm text-ink-soft max-w-sm mx-auto">
                  Thank you, <strong className="text-ink">{name}</strong>. We've got your request and will message you on WhatsApp about next steps.
                </p>
              </div>

              <div className="mx-auto rounded-2xl border border-paper-line bg-paper-50 p-4 text-left max-w-sm w-full">
                <p className="t-meta text-ink-muted">
                  What you sent
                </p>
                <p className="mt-1 t-body-sm text-ink-soft">
                  {city ? <>City: {city} · </> : null}Wishlist: {wishlist || "Not given"}
                </p>
              </div>

              <div className="flex flex-col gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="h-11 w-full rounded-full bg-ink t-label text-ivory hover:bg-ink-soft transition-colors cursor-pointer"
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
                  className="t-body-sm text-ink-muted underline underline-offset-4 hover:text-ink cursor-pointer"
                >
                  Submit another request
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleJoinSubmit} onChange={joinCheck.clear} noValidate className="grid gap-4">
              <div className="grid gap-1.5">
                <label htmlFor="j-name" className="t-body-sm font-semibold text-ink-soft">
                  Full Name <span className="text-crimson">*</span>
                </label>
                <input
                  id="j-name"
                  type="text"
                  required
                  placeholder="e.g. Vikramaditya Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4.5 text-base text-ink placeholder:text-ink-muted/60 outline-none transition-all focus:border-ink focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="grid gap-1.5">
                <label htmlFor="j-phone" className="t-body-sm font-semibold text-ink-soft">
                  WhatsApp Number (with country code) <span className="text-crimson">*</span>
                </label>
                <input
                  id="j-phone"
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4.5 text-base text-ink placeholder:text-ink-muted/60 outline-none transition-all focus:border-ink focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="grid gap-1.5">
                <label htmlFor="j-email" className="t-body-sm font-semibold text-ink-soft">
                  Email Address <span className="text-ink-muted font-normal">(for pass & confirmation)</span>
                </label>
                <input
                  id="j-email"
                  type="email"
                  placeholder="e.g. vikram@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4.5 text-base text-ink placeholder:text-ink-muted/60 outline-none transition-all focus:border-ink focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <label htmlFor="j-city" className="t-body-sm font-semibold text-ink-soft">
                    Departure City
                  </label>
                  <select
                    id="j-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink outline-none focus:border-ink focus:ring-1 focus:ring-ink"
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
                  <label htmlFor="j-wishlist" className="t-body-sm font-semibold text-ink-soft">
                    Destination of Interest
                  </label>
                  <select
                    id="j-wishlist"
                    value={wishlist}
                    onChange={(e) => setWishlist(e.target.value)}
                    className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink outline-none focus:border-ink focus:ring-1 focus:ring-ink"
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
                <label htmlFor="j-style" className="t-body-sm font-semibold text-ink-soft">
                  Travel Preference
                </label>
                <select
                  id="j-style"
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink outline-none focus:border-ink focus:ring-1 focus:ring-ink"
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
                <p className="rounded-2xl bg-crimson/5 border border-crimson/25 p-3 t-body-sm text-crimson-deep">
                  {joinError}
                </p>
              )}

              <ConsentCheck />
              {joinCheck.error ? <p role="alert" className="text-[0.8125rem] text-crimson">{joinCheck.error}</p> : null}

              <button
                type="submit"
                disabled={joinSubmitting}
                className="mt-2 h-11 w-full rounded-full bg-crimson t-label text-ivory hover:bg-crimson-deep disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {joinSubmitting ? (
                  <>
                    <Spinner size={16} className="text-ivory" />
                    <span>Submitting…</span>
                  </>
                ) : (
                  <span>Submit Request</span>
                )}
              </button>

              <p className="text-center t-meta text-ink-muted">
                Membership inquiries are complimentary · No application fee required
              </p>
            </form>
          )}
        </div>
      )}

      {/* TAB 2: Check Member Status */}
      {tab === "status" && (
        <div>
          <form onSubmit={handleStatusLookup} onChange={lookupCheck.clear} noValidate className="grid gap-4">
            <div className="grid gap-1.5">
              <label htmlFor="s-phone" className="t-body-sm font-semibold text-ink-soft">
                Phone number
              </label>
              <div className="flex gap-3">
                <input
                  id="s-phone"
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={lookupPhone}
                  onChange={(e) => setLookupPhone(e.target.value)}
                  className="h-11 flex-1 rounded-full border border-paper-line bg-paper-0 px-4.5 text-base text-ink placeholder:text-ink-muted/60 outline-none transition-all focus:border-ink focus:ring-1 focus:ring-ink"
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  aria-busy={lookupLoading}
                  aria-label={lookupLoading ? "Checking membership" : undefined}
                  className="h-11 min-w-[6.5rem] px-6 rounded-full bg-crimson t-label text-ivory hover:bg-crimson-deep disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {lookupLoading ? <Spinner size={14} className="text-ivory" /> : "Check"}
                </button>
              </div>
              {lookupCheck.error ? <p role="alert" className="text-[0.8125rem] text-crimson">{lookupCheck.error}</p> : null}
              <p className="t-body-sm text-ink-muted">
                Enter the phone number used when booking your tour or membership.
              </p>
            </div>
          </form>

          {/* Status Results */}
          {lookupResult && (
            <div className="mt-6">
              {lookupResult.found ? (
                <div className="overflow-hidden rounded-3xl border border-paper-line bg-paper-50 p-5">
                  <div className="flex items-start justify-between border-b border-paper-line pb-3">
                    <div>
                      <p className="t-meta text-ink-muted">
                        Membership Record
                      </p>
                      <h4 className="mt-0.5 t-title text-ink">
                        {lookupResult.firstName}
                      </h4>
                    </div>
                    <span className="rounded-full bg-crimson px-2.5 py-0.5 t-meta text-ivory">
                      {lookupResult.statusLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 py-4 border-b border-paper-line">
                    <div>
                      <p className="t-meta text-ink-muted">
                        Member ID
                      </p>
                      <p className="font-mono text-base font-bold text-ink mt-0.5">
                        {lookupResult.memberNumber}
                      </p>
                    </div>
                    <div>
                      <p className="t-meta text-ink-muted">
                        Active Credits
                      </p>
                      <p className="font-mono text-base font-bold text-ink mt-0.5">
                        {lookupResult.credits}
                      </p>
                    </div>
                  </div>

                  {lookupResult.perks && lookupResult.perks.length > 0 && (
                    <div className="pt-3">
                      <p className="t-meta text-ink-muted mb-2">
                        Active Benefits
                      </p>
                      <ul className="grid gap-1.5 t-body-sm text-ink-soft">
                        {lookupResult.perks.map((p, i) => (
                          <li key={i} className="flex items-center gap-2">
                            <span className="h-1.5 w-1.5 rounded-full bg-crimson" />
                            {p}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-3xl border border-paper-line bg-paper-50 p-5 text-center">
                  <p className="t-body-sm text-ink-soft">
                    {lookupResult.message || "No membership record found for this number."}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTab("join");
                      setPhone(lookupPhone);
                    }}
                    className="mt-3 inline-block t-label text-crimson hover:underline cursor-pointer"
                  >
                    Request an Invitation →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
