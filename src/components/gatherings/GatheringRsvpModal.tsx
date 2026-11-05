"use client";

import React, { useState, useEffect, useId } from "react";
import { ORIGINS } from "@/data/origins";
import type { OriginCity } from "@/data/types";
import { ApiError, getReferral, submitInquiry } from "@/lib/client-api";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";

export interface GatheringOption {
  slug: string;
  title: string;
  cities?: string[];
}

interface GatheringRsvpModalProps {
  isOpen: boolean;
  onClose: () => void;
  options: GatheringOption[];
  initialGatheringSlug?: string;
}

export function GatheringRsvpModal({
  isOpen,
  onClose,
  options,
  initialGatheringSlug,
}: GatheringRsvpModalProps) {
  const id = useId();
  const [gathering, setGathering] = useState<string>(
    initialGatheringSlug || options[0]?.slug || ""
  );
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState<OriginCity>("delhi");
  const [party, setParty] = useState("1");
  const [dietary, setDietary] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<{
    reference: string;
    gatheringTitle: string;
    name: string;
    party: string;
  } | null>(null);

  useEffect(() => {
    if (initialGatheringSlug) {
      setGathering(initialGatheringSlug);
    } else if (options[0]?.slug && !gathering) {
      setGathering(options[0].slug);
    }
  }, [initialGatheringSlug, options, gathering]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const selectedOption = options.find((o) => o.slug === gathering) || options[0];

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      setErrorMessage("Please enter your full name (at least 2 characters).");
      return;
    }

    if (!trimmedPhone || trimmedPhone.length < 8) {
      setErrorMessage("Please provide a valid phone or WhatsApp number with country code (e.g. +91 98765 43210).");
      return;
    }

    setIsSubmitting(true);
    const chosen = options.find((o) => o.slug === gathering) || { title: gathering, slug: gathering };
    const referenceCode = `RSVP-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

    try {
      await submitInquiry({
        kind: "LEAD",
        name: trimmedName,
        phone: trimmedPhone,
        email: email.trim() || undefined,
        subject: `RSVP · ${chosen.title}`,
        referralCode: getReferral() ?? undefined,
        payload: {
          source: "gathering_rsvp_modal",
          city,
          whatsapp: trimmedPhone,
          destinationWishlist: chosen.title,
          travelStyle: `Party of ${party}`,
          dietary: dietary.trim() || undefined,
          rsvpReference: referenceCode,
        },
      });

      setSuccessData({
        reference: referenceCode,
        gatheringTitle: chosen.title,
        name: trimmedName,
        party: party === "1" ? "Just yourself (1 seat)" : "You + 1 guest (2 seats)",
      });
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : "We encountered a temporary network glitch while recording your request. Please try again or reach out directly on WhatsApp."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setSuccessData(null);
    setErrorMessage(null);
    setName("");
    setPhone("");
    setEmail("");
    setDietary("");
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rsvp-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-night-950/80 backdrop-blur-md transition-opacity animate-in fade-in duration-200"
        onClick={() => {
          if (!isSubmitting) handleResetAndClose();
        }}
      />

      {/* Modal Dialog Content */}
      <div className="relative w-full max-w-lg rounded-2xl border border-night-line bg-night-900 text-ivory shadow-2xl overflow-hidden transition-all animate-in zoom-in-95 duration-200">
        {/* Header bar */}
        <div className="flex items-center justify-between border-b border-night-line/80 px-6 py-4 bg-night-900/90">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-champagne animate-pulse" />
            <p className="text-[0.6875rem] font-bold uppercase tracking-widest text-champagne">
              ONEX Gatherings · Guest List
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-ivory-muted hover:bg-white/10 hover:text-ivory transition-colors disabled:opacity-50"
            aria-label="Close dialog"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        {/* Body content */}
        <div className="p-6 sm:p-7 max-h-[85vh] overflow-y-auto">
          {successData ? (
            /* ── SUCCESS FEEDBACK VIEW (Never leave user hanging!) ── */
            <div className="space-y-6 text-center py-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                <Icon name="check" size={28} />
              </div>

              <div className="space-y-2">
                <h3 id="rsvp-modal-title" className="text-2xl font-light tracking-tight text-ivory">
                  Seat request confirmed.
                </h3>
                <p className="text-xs text-ivory-muted max-w-md mx-auto">
                  Your seat request for <strong className="text-ivory">{successData.gatheringTitle}</strong> is safely registered with our event team.
                </p>
              </div>

              {/* Dossier Ticket Slip */}
              <div className="rounded-xl border border-night-line bg-night-800/80 p-4 text-left space-y-3 font-mono text-xs">
                <div className="flex justify-between items-center border-b border-white/5 pb-2">
                  <span className="text-ivory-muted uppercase tracking-wider text-[0.6875rem]">Request ID</span>
                  <span className="font-bold text-champagne">{successData.reference}</span>
                </div>
                <div className="flex justify-between items-center border-b border-white/5 pb-2">
                  <span className="text-ivory-muted uppercase tracking-wider text-[0.6875rem]">Guest</span>
                  <span className="text-ivory truncate max-w-[200px]">{successData.name}</span>
                </div>
                <div className="flex justify-between items-center border-b border-white/5 pb-2">
                  <span className="text-ivory-muted uppercase tracking-wider text-[0.6875rem]">Allocation</span>
                  <span className="text-ivory">{successData.party}</span>
                </div>
                <div className="flex justify-between items-center pt-0.5">
                  <span className="text-ivory-muted uppercase tracking-wider text-[0.6875rem]">Confirmation Method</span>
                  <span className="text-emerald-400 font-sans font-medium text-[0.6875rem]">Direct WhatsApp Concierge</span>
                </div>
              </div>

              {/* What happens next explanation */}
              <div className="rounded-xl border border-champagne/20 bg-champagne/5 p-4 text-left text-xs space-y-1.5 text-ivory/80">
                <p className="font-semibold text-champagne text-[0.75rem] uppercase tracking-wider flex items-center gap-1.5">
                  <Icon name="arrow" size={12} className="rotate-45" /> What happens next
                </p>
                <p className="leading-relaxed">
                  We curate intimate tables of 12–16 guests per city. Our host team reads every submission and will message you on WhatsApp within 24 hours to confirm table placement and send venue location details.
                </p>
              </div>

              <button
                type="button"
                onClick={handleResetAndClose}
                className="w-full rounded-xl bg-champagne py-3 text-xs font-semibold uppercase tracking-wider text-night-950 hover:bg-champagne/90 transition-all shadow-md"
              >
                Done · Return to Gatherings
              </button>
            </div>
          ) : (
            /* ── INTERACTIVE RSVP FORM ── */
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div>
                <h3 id="rsvp-modal-title" className="text-xl font-light tracking-tight text-ivory">
                  Pull up <em className="italic text-champagne">a chair.</em>
                </h3>
                <p className="text-xs text-ivory-muted mt-1 leading-relaxed">
                  Tell us your city and party. We host small, intentional rooms — members and invited travellers come together before embarking on expeditions.
                </p>
              </div>

              {errorMessage && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-300">
                  {errorMessage}
                </div>
              )}

              {/* Event selection */}
              <div className="space-y-1.5">
                <label htmlFor={`${id}-gathering`} className="block text-[0.6875rem] font-bold uppercase tracking-wider text-ivory-muted">
                  The Gathering
                </label>
                <select
                  id={`${id}-gathering`}
                  value={gathering}
                  onChange={(e) => setGathering(e.target.value)}
                  className="w-full rounded-xl border border-night-line bg-night-800 px-3.5 py-2.5 text-xs text-ivory outline-none focus:border-champagne transition-colors"
                >
                  {options.map((opt) => (
                    <option key={opt.slug} value={opt.slug} className="bg-night-900 text-ivory">
                      {opt.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Name & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor={`${id}-name`} className="block text-[0.6875rem] font-bold uppercase tracking-wider text-ivory-muted">
                    Full Name <span className="text-champagne">*</span>
                  </label>
                  <input
                    id={`${id}-name`}
                    type="text"
                    required
                    placeholder="e.g. Vikramaditya Sharma"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-night-line bg-night-800 px-3.5 py-2.5 text-xs text-ivory placeholder:text-ivory-muted/40 outline-none focus:border-champagne transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor={`${id}-phone`} className="block text-[0.6875rem] font-bold uppercase tracking-wider text-ivory-muted">
                    WhatsApp / Mobile <span className="text-champagne">*</span>
                  </label>
                  <input
                    id={`${id}-phone`}
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-xl border border-night-line bg-night-800 px-3.5 py-2.5 text-xs text-ivory font-mono placeholder:text-ivory-muted/40 outline-none focus:border-champagne transition-colors"
                  />
                </div>
              </div>

              {/* Email & City */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor={`${id}-email`} className="block text-[0.6875rem] font-bold uppercase tracking-wider text-ivory-muted">
                    Email Address <span className="text-[0.625rem] text-ivory-muted/60 lowercase">(optional)</span>
                  </label>
                  <input
                    id={`${id}-email`}
                    type="email"
                    placeholder="vikram@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-night-line bg-night-800 px-3.5 py-2.5 text-xs text-ivory placeholder:text-ivory-muted/40 outline-none focus:border-champagne transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor={`${id}-city`} className="block text-[0.6875rem] font-bold uppercase tracking-wider text-ivory-muted">
                    Your City
                  </label>
                  <select
                    id={`${id}-city`}
                    value={city}
                    onChange={(e) => setCity(e.target.value as OriginCity)}
                    className="w-full rounded-xl border border-night-line bg-night-800 px-3.5 py-2.5 text-xs text-ivory outline-none focus:border-champagne transition-colors"
                  >
                    {ORIGINS.map((o) => (
                      <option key={o.slug} value={o.slug} className="bg-night-900 text-ivory">
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Party size & Dietary */}
              <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-4">
                <div className="space-y-1.5">
                  <label htmlFor={`${id}-party`} className="block text-[0.6875rem] font-bold uppercase tracking-wider text-ivory-muted">
                    Seats
                  </label>
                  <select
                    id={`${id}-party`}
                    value={party}
                    onChange={(e) => setParty(e.target.value)}
                    className="w-full rounded-xl border border-night-line bg-night-800 px-3.5 py-2.5 text-xs text-ivory outline-none focus:border-champagne transition-colors"
                  >
                    <option value="1" className="bg-night-900 text-ivory">Just me (1)</option>
                    <option value="2" className="bg-night-900 text-ivory">Me + 1 (2)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor={`${id}-dietary`} className="block text-[0.6875rem] font-bold uppercase tracking-wider text-ivory-muted">
                    Dietary or Seating Note <span className="text-[0.625rem] text-ivory-muted/60 lowercase">(optional)</span>
                  </label>
                  <input
                    id={`${id}-dietary`}
                    type="text"
                    placeholder="e.g. Vegetarian, interested in Spiti circuit"
                    value={dietary}
                    onChange={(e) => setDietary(e.target.value)}
                    className="w-full rounded-xl border border-night-line bg-night-800 px-3.5 py-2.5 text-xs text-ivory placeholder:text-ivory-muted/40 outline-none focus:border-champagne transition-colors"
                  />
                </div>
              </div>

              {/* Submit CTA */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-champagne py-3 text-xs font-semibold uppercase tracking-wider text-night-950 hover:bg-champagne/90 transition-all shadow-md disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Spinner size={14} className="text-night-950" />
                      <span>Securing Seat Request…</span>
                    </>
                  ) : (
                    <span>Request Evening Seat →</span>
                  )}
                </button>
                <p className="text-[0.6875rem] text-ivory-muted/70 text-center mt-2.5">
                  Seats are complimentary for members and reviewed personally. No automated robocalls.
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
