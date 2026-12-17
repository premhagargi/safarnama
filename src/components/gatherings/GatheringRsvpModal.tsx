"use client";

import { ConsentCheck, CONSENT_MISSING, hasConsent } from "@/components/legal/ConsentCheck";
import React, { useState, useEffect, useId, useRef } from "react";
import { ORIGINS } from "@/data/origins";
import type { OriginCity } from "@/data/types";
import { ApiError, getReferral, submitInquiry } from "@/lib/client-api";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { Modal } from "@/components/ui/Modal";
import { toast } from "sonner";
import { useOrigin } from "@/components/origin/OriginContext";
import { useSession } from "@/lib/scout-session";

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
  const { origin } = useOrigin();
  const { me } = useSession();
  const [gathering, setGathering] = useState<string>(
    initialGatheringSlug || options[0]?.slug || ""
  );
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState<OriginCity>(origin);
  const [party, setParty] = useState("1");
  const [notes, setNotes] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  // One reference per request: a retry or double click reuses it, so the
  // server sees the same request and records one seat request.
  const referenceRef = useRef<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<{
    reference: string;
    gatheringTitle: string;
    name: string;
    party: string;
  } | null>(null);

  useEffect(() => {
    setCity(origin);
  }, [origin]);

  useEffect(() => {
    if (!me) return;
    if (me.name) setName((prev) => prev || me.name || "");
    if (me.phone) setPhone((prev) => prev || me.phone || "");
    if (me.email) setEmail((prev) => prev || me.email || "");
  }, [me]);

  useEffect(() => {
    if (initialGatheringSlug) {
      setGathering(initialGatheringSlug);
    } else if (options[0]?.slug && !gathering) {
      setGathering(options[0].slug);
    }
  }, [initialGatheringSlug, options, gathering]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!hasConsent(e.currentTarget)) {
      setErrorMessage(CONSENT_MISSING);
      return;
    }

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      const msg = "Please enter your full name.";
      setErrorMessage(msg);
      toast.error("Invalid name", { description: msg });
      return;
    }

    if (!trimmedPhone || trimmedPhone.length < 8) {
      const msg = "Please enter a valid phone number with country code (e.g. +91 98765 43210).";
      setErrorMessage(msg);
      toast.error("Invalid phone", { description: msg });
      return;
    }

    setIsSubmitting(true);
    const chosen = options.find((o) => o.slug === gathering) || { title: gathering, slug: gathering };
    referenceRef.current ??= `RSVP-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const referenceCode = referenceRef.current;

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
      toast.success("Seat request sent", { description: `We'll confirm your place at ${chosen.title} on WhatsApp.` });
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Unable to submit your request. Please check your connection and try again.";
      setErrorMessage(msg);
      toast.error("RSVP not sent", { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    referenceRef.current = null;
    setSuccessData(null);
    setErrorMessage(null);
    setName("");
    setPhone("");
    setEmail("");
    setNotes("");
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleResetAndClose}
      size="md"
      labelledBy="rsvp-modal-title"
      busy={isSubmitting}
      header={
        <div>
          <h3 id="rsvp-modal-title" className="t-title text-ink">
            Request a Seat
          </h3>
          <p className="t-body-sm text-ink-muted mt-0.5">
            Select an event format and provide your contact details.
          </p>
        </div>
      }
    >
      {successData ? (
        /* Clean Success View */
        <div className="space-y-5 py-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700">
            <Icon name="check" size={24} />
          </div>

          <div className="space-y-1">
            <h4 className="t-title text-ink">
              Request Received
            </h4>
            <p className="t-body-sm text-ink-soft max-w-sm mx-auto">
              Thank you, <strong className="text-ink">{successData.name}</strong>. We have received your request for <strong className="text-ink">{successData.gatheringTitle}</strong>.
            </p>
          </div>

          {/* Summary Box */}
          <div className="rounded-2xl border border-paper-line bg-paper-50 p-4 text-left space-y-2 t-body-sm">
            <div className="flex justify-between items-center pb-2 border-b border-paper-line">
              <span className="text-ink-muted">Reference Number</span>
              <span className="font-mono font-bold text-ink">{successData.reference}</span>
            </div>
            <div className="flex justify-between items-center pb-2 border-b border-paper-line">
              <span className="text-ink-muted">Seats</span>
              <span className="font-semibold text-ink">{successData.party}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ink-muted">Confirmation Method</span>
              <span className="font-semibold text-ink">WhatsApp message within 24 hours</span>
            </div>
          </div>

          <p className="t-body-sm text-ink-muted leading-relaxed text-left">
            We seat small groups per evening. Our team will verify table availability and message you on WhatsApp to confirm your reservation and share the venue address.
          </p>

          <button
            type="button"
            onClick={handleResetAndClose}
            className="h-11 w-full rounded-full bg-ink t-label text-ivory hover:bg-ink-soft transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      ) : (
        /* Standard Request Form */
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {errorMessage && (
            <div className="rounded-2xl border border-crimson/25 bg-crimson/5 p-3 t-body-sm text-crimson-deep">
              {errorMessage}
            </div>
          )}

          {/* Event selection */}
          <div className="space-y-1.5">
            <label htmlFor={`${id}-event`} className="block t-body-sm font-semibold text-ink-soft">
              Event
            </label>
            <select
              id={`${id}-event`}
              value={gathering}
              onChange={(e) => setGathering(e.target.value)}
              className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink outline-none focus:border-ink transition-colors"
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
            <div className="space-y-1.5">
              <label htmlFor={`${id}-name`} className="block t-body-sm font-semibold text-ink-soft">
                Full Name <span className="text-crimson">*</span>
              </label>
              <input
                id={`${id}-name`}
                type="text"
                required
                placeholder="Your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink placeholder:text-ink-muted/60 outline-none focus:border-ink transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor={`${id}-phone`} className="block t-body-sm font-semibold text-ink-soft">
                Phone / WhatsApp <span className="text-crimson">*</span>
              </label>
              <input
                id={`${id}-phone`}
                type="tel"
                required
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink font-mono placeholder:text-ink-muted/60 outline-none focus:border-ink transition-colors"
              />
            </div>
          </div>

          {/* Email & City */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label htmlFor={`${id}-email`} className="block t-body-sm font-semibold text-ink-soft">
                Email Address <span className="text-ink-muted font-normal">(optional)</span>
              </label>
              <input
                id={`${id}-email`}
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink placeholder:text-ink-muted/60 outline-none focus:border-ink transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor={`${id}-city`} className="block t-body-sm font-semibold text-ink-soft">
                City
              </label>
              <select
                id={`${id}-city`}
                value={city}
                onChange={(e) => setCity(e.target.value as OriginCity)}
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink outline-none focus:border-ink transition-colors"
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
            <div className="space-y-1.5">
              <label htmlFor={`${id}-party`} className="block t-body-sm font-semibold text-ink-soft">
                Seats
              </label>
              <select
                id={`${id}-party`}
                value={party}
                onChange={(e) => setParty(e.target.value)}
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink outline-none focus:border-ink transition-colors"
              >
                <option value="1">1 Seat</option>
                <option value="2">2 Seats</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor={`${id}-notes`} className="block t-body-sm font-semibold text-ink-soft">
                Dietary or Seating Notes <span className="text-ink-muted font-normal">(optional)</span>
              </label>
              <input
                id={`${id}-notes`}
                type="text"
                placeholder="e.g. Vegetarian, interested in upcoming tours"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink placeholder:text-ink-muted/60 outline-none focus:border-ink transition-colors"
              />
            </div>
          </div>

          <ConsentCheck />

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-11 w-full flex items-center justify-center gap-2 rounded-full bg-crimson t-label text-ivory hover:bg-crimson-deep transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Spinner size={14} className="text-ivory" />
                  <span>Submitting Request…</span>
                </>
              ) : (
                <span>Submit Request</span>
              )}
            </button>
            <p className="t-meta text-ink-muted text-center mt-2">
              No payment required to submit a request. Seats are confirmed personally.
            </p>
          </div>
        </form>
      )}
    </Modal>
  );
}
