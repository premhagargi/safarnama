"use client";

import React, { useState, useEffect, useId } from "react";
import { ORIGINS } from "@/data/origins";
import type { OriginCity } from "@/data/types";
import { ApiError, getReferral, submitInquiry } from "@/lib/client-api";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { toast } from "sonner";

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
  const [notes, setNotes] = useState("");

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

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      const msg = "Please enter your full name.";
      setErrorMessage(msg);
      toast.error("Invalid Name", { description: msg });
      return;
    }

    if (!trimmedPhone || trimmedPhone.length < 8) {
      const msg = "Please enter a valid phone number with country code (e.g. +91 98765 43210).";
      setErrorMessage(msg);
      toast.error("Invalid Phone", { description: msg });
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
          source: "event_rsvp_modal",
          city,
          whatsapp: trimmedPhone,
          destinationWishlist: chosen.title,
          travelStyle: `Party of ${party}`,
          notes: notes.trim() || undefined,
          rsvpReference: referenceCode,
        },
      });

      setSuccessData({
        reference: referenceCode,
        gatheringTitle: chosen.title,
        name: trimmedName,
        party: party === "1" ? "1 seat" : "2 seats",
      });
      toast.success("RSVP Confirmed", { description: `Seat request received for ${chosen.title}` });
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Unable to submit your request. Please check your connection and try again.";
      setErrorMessage(msg);
      toast.error("RSVP Submission Failed", { description: msg });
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
    setNotes("");
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rsvp-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      {/* Light, clean backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={() => {
          if (!isSubmitting) handleResetAndClose();
        }}
      />

      {/* Clean White Modal Card */}
      <div className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl overflow-hidden transition-all animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50/50">
          <div>
            <h3 id="rsvp-modal-title" className="text-base font-bold text-slate-900">
              Request a Seat
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Select an event format and provide your contact details.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors disabled:opacity-50"
            aria-label="Close dialog"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 max-h-[82vh] overflow-y-auto">
          {successData ? (
            /* Clean Success View */
            <div className="space-y-5 py-2 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600">
                <Icon name="check" size={24} />
              </div>

              <div className="space-y-1">
                <h4 className="text-lg font-bold text-slate-900">
                  Request Received
                </h4>
                <p className="text-xs text-slate-600 max-w-sm mx-auto">
                  Thank you, <strong>{successData.name}</strong>. We have received your request for <strong>{successData.gatheringTitle}</strong>.
                </p>
              </div>

              {/* Summary Box */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-left space-y-2 text-xs">
                <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                  <span className="text-slate-500">Reference Number</span>
                  <span className="font-mono font-bold text-slate-900">{successData.reference}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                  <span className="text-slate-500">Seats</span>
                  <span className="font-semibold text-slate-900">{successData.party}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Confirmation Method</span>
                  <span className="font-semibold text-slate-900">WhatsApp message within 24 hours</span>
                </div>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed text-left">
                We seat small groups per evening. Our team will verify table availability and message you on WhatsApp to confirm your reservation and share the venue address.
              </p>

              <button
                type="button"
                onClick={handleResetAndClose}
                className="w-full rounded-xl bg-slate-900 py-3 text-xs font-semibold text-white hover:bg-slate-800 transition-colors shadow-xs"
              >
                Close
              </button>
            </div>
          ) : (
            /* Standard Request Form */
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {errorMessage && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                  {errorMessage}
                </div>
              )}

              {/* Event selection */}
              <div className="space-y-1">
                <label htmlFor={`${id}-event`} className="block text-xs font-semibold text-slate-700">
                  Event
                </label>
                <select
                  id={`${id}-event`}
                  value={gathering}
                  onChange={(e) => setGathering(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-slate-800 transition-colors"
                >
                  {options.map((opt) => (
                    <option key={opt.slug} value={opt.slug}>
                      {opt.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Name & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label htmlFor={`${id}-name`} className="block text-xs font-semibold text-slate-700">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id={`${id}-name`}
                    type="text"
                    required
                    placeholder="Your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-800 transition-colors"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor={`${id}-phone`} className="block text-xs font-semibold text-slate-700">
                    Phone / WhatsApp <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id={`${id}-phone`}
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-900 font-mono placeholder:text-slate-400 outline-none focus:border-slate-800 transition-colors"
                  />
                </div>
              </div>

              {/* Email & City */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label htmlFor={`${id}-email`} className="block text-xs font-semibold text-slate-700">
                    Email Address <span className="text-slate-400 font-normal">(optional)</span>
                  </label>
                  <input
                    id={`${id}-email`}
                    type="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-800 transition-colors"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor={`${id}-city`} className="block text-xs font-semibold text-slate-700">
                    City
                  </label>
                  <select
                    id={`${id}-city`}
                    value={city}
                    onChange={(e) => setCity(e.target.value as OriginCity)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-slate-800 transition-colors"
                  >
                    {ORIGINS.map((o) => (
                      <option key={o.slug} value={o.slug}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Seats & Dietary */}
              <div className="grid grid-cols-1 sm:grid-cols-[130px_1fr] gap-3.5">
                <div className="space-y-1">
                  <label htmlFor={`${id}-party`} className="block text-xs font-semibold text-slate-700">
                    Seats
                  </label>
                  <select
                    id={`${id}-party`}
                    value={party}
                    onChange={(e) => setParty(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-slate-800 transition-colors"
                  >
                    <option value="1">1 Seat</option>
                    <option value="2">2 Seats</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor={`${id}-notes`} className="block text-xs font-semibold text-slate-700">
                    Dietary or Seating Notes <span className="text-slate-400 font-normal">(optional)</span>
                  </label>
                  <input
                    id={`${id}-notes`}
                    type="text"
                    placeholder="e.g. Vegetarian, interested in upcoming tours"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-800 transition-colors"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-xs font-semibold text-white hover:bg-slate-800 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Spinner size={14} className="text-white" />
                      <span>Submitting Request…</span>
                    </>
                  ) : (
                    <span>Submit Request</span>
                  )}
                </button>
                <p className="text-[0.6875rem] text-slate-500 text-center mt-2">
                  No payment required to submit a request. Seats are confirmed personally.
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
