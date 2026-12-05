"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Photo } from "@/components/media/Photo";
import { MaskReveal, Parallax, Reveal } from "@/components/scroll/primitives";
import { Icon } from "@/components/ui/Icon";
import { GATHERINGS } from "@/data/gatherings";
import { originName } from "@/data/origins";
import { GatheringRsvpModal, GatheringOption } from "@/components/gatherings/GatheringRsvpModal";
import { SignInTrigger } from "@/components/layout/CustomerHeaderProfile";
import type { OriginCity } from "@/data/types";

const EVENT_CITIES: Array<{ slug: "all" | OriginCity; label: string }> = [
  { slug: "all", label: "All Cities" },
  { slug: "delhi", label: "Delhi" },
  { slug: "mumbai", label: "Mumbai" },
  { slug: "bengaluru", label: "Bengaluru" },
];

const HOUSE_RULES = [
  ["We confirm every seat personally", "Each request is read and answered on WhatsApp. If a night is full, you're first for the next one."],
  ["Members first, then everyone else", "Members and their guests are seated first. Other guests fill the remaining chairs."],
  ["Small rooms, on purpose", "Twenty-four at a dinner, forty at a talk. Big enough to meet someone new, small enough to remember them."],
];

export function EventsClientView() {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState<string>("the-long-table");
  const [cityFilter, setCityFilter] = useState<"all" | OriginCity>("all");

  const visibleGatherings =
    cityFilter === "all"
      ? GATHERINGS
      : GATHERINGS.filter((g) => g.cities.includes(cityFilter));

  const gatheringOptions: GatheringOption[] = GATHERINGS.filter((g) => g.cities.length).map((g) => ({
    slug: g.slug,
    title: `${g.title} · ${g.kicker}`,
    cities: g.cities,
  }));

  const handleOpenRsvp = (slug?: string) => {
    if (slug) setSelectedSlug(slug);
    setModalOpen(true);
  };

  // Honor /events/#rsvp-<slug> links (e.g. from the home page events list)
  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash;
      if (!hash.startsWith("#rsvp-")) return;
      const slug = hash.slice("#rsvp-".length);
      const match = GATHERINGS.find((g) => g.slug === slug);
      if (!match) return;
      if (match.cities.length > 0) {
        setSelectedSlug(match.slug);
        setModalOpen(true);
      } else {
        document.getElementById(`rsvp-${match.slug}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  return (
    <>
      {/* ── Opener ───────────────────────────────────────────── */}
      <section className="surface-night relative isolate flex min-h-[82svh] items-end overflow-hidden">
        <div className="absolute inset-0 -z-20">
          <Parallax speed={0.25} className="absolute -inset-y-[8%] inset-x-0">
            <Photo src="/media/home/the-bar" priority position="center 40%" />
          </Parallax>
        </div>
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-night-900 via-night-900/55 to-night-900/30" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-night-900/80 via-night-900/30 to-transparent" />

        <div className="wrap pb-16 pt-36 lg:pb-24">
          <Reveal className="grid max-w-3xl gap-6">
            <p data-reveal-item className="t-meta flex items-center gap-2.5 text-champagne">
              <span className="h-1.5 w-1.5 rounded-full bg-champagne" />
              Events · Dinners &amp; meetups in your city
            </p>
            <h1
              data-reveal-item
              className="text-[clamp(2.6rem,6vw,4.75rem)] font-extralight leading-[1.04] tracking-[-0.02em] text-ivory"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Dinners and meetups, <em className="italic text-champagne">in your city.</em>
            </h1>
            <p data-reveal-item className="measure t-body-l text-ivory/80">
              A good way to meet us before you travel — a dinner built around a place, a talk with people worth meeting,
              or a meetup with your group before a trip.
            </p>
            <div data-reveal-item className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleOpenRsvp()}
                className="btn btn-primary-night cursor-pointer"
              >
                Request a seat
              </button>
              <a href="#formats" className="btn btn-ghost-night">See the events</a>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Formats ──────────────────────────────────────────── */}
      <section id="formats" className="surface-paper section border-t border-paper-line" aria-labelledby="formats-h">
        <div className="wrap grid gap-16 lg:gap-28">
          <Reveal className="grid max-w-3xl gap-5">
            <p data-reveal-item className="t-meta text-crimson">Five kinds of evening</p>
            <h2 data-reveal-item id="formats-h" className="t-display-l text-ink">
              Each one with a reason <em className="italic text-crimson">to show up.</em>
            </h2>
          </Reveal>

          <div className="flex flex-wrap items-center justify-between gap-3 -mt-6 lg:-mt-16" aria-label="Filter events by city">
            <div className="flex flex-wrap gap-2">
              {EVENT_CITIES.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => setCityFilter(c.slug)}
                  aria-pressed={cityFilter === c.slug}
                  className="chip chip--paper cursor-pointer"
                >
                  {c.label}
                </button>
              ))}
            </div>
            <span className="t-meta text-ink-muted tnum">
              {visibleGatherings.length} {visibleGatherings.length === 1 ? "format" : "formats"}
            </span>
          </div>

          <ol className="grid gap-20 lg:gap-32">
            {visibleGatherings.map((g, i) => {
              const flip = i % 2 === 1;
              return (
                <li key={g.slug} id={`rsvp-${g.slug}`} className="scroll-mt-28 grid items-center gap-8 lg:grid-cols-12 lg:gap-16">
                  <div className={`lg:col-span-7 ${flip ? "lg:order-2" : ""}`}>
                    <div className="oxd-card oxd-card--interactive">
                      <MaskReveal className="oxd-card__media photo-zoom aspect-[4/3] w-full">
                        <Photo src={g.image} sizes="(min-width:1024px) 58vw, 100vw" />
                      </MaskReveal>
                    </div>
                  </div>
                  <Reveal className={`grid content-center gap-5 lg:col-span-5 ${flip ? "lg:order-1" : ""}`}>
                    <p data-reveal-item className="t-meta text-crimson">{g.number} · {g.kicker}</p>
                    <h3 data-reveal-item className="t-display-m text-ink">{g.title}</h3>
                    <p data-reveal-item className="font-[family-name:var(--font-display)] text-[1.35rem] font-extralight leading-snug text-ink-soft">
                      {g.line}
                    </p>
                    <p data-reveal-item className="text-[1rem] leading-relaxed text-ink-muted">{g.detail}</p>
                    <dl data-reveal-item className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-paper-line pt-5 text-[0.9375rem]">
                      <div>
                        <dt className="t-meta text-ink-muted">How often</dt>
                        <dd className="mt-1 text-ink">{g.cadence}</dd>
                      </div>
                      <div>
                        <dt className="t-meta text-ink-muted">The room</dt>
                        <dd className="mt-1 text-ink">{g.size}</dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="t-meta text-ink-muted">Where</dt>
                        <dd className="mt-1 text-ink">
                          {g.cities.length ? g.cities.map(originName).join(" · ") : "On the road"}
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="t-meta text-ink-muted">Next one</dt>
                        <dd className="mt-1 text-ink">
                          {g.next ? `${g.next.date} · ${originName(g.next.city)}` : "Announced to members first"}
                        </dd>
                      </div>
                    </dl>
                    <div data-reveal-item>
                      {g.cities.length ? (
                        <button
                          type="button"
                          onClick={() => handleOpenRsvp(g.slug)}
                          className="link-arrow text-crimson inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          Request a seat <Icon name="arrow" size={16} />
                        </button>
                      ) : (
                        <Link href="/tours/" className="link-arrow text-crimson inline-flex items-center gap-1.5">
                          Comes with every tour <Icon name="arrow" size={16} />
                        </Link>
                      )}
                    </div>
                  </Reveal>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────── */}
      <section className="surface-paper section" aria-labelledby="rules-h">
        <div className="wrap grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
          <Reveal className="grid content-start gap-5">
            <p data-reveal-item className="t-meta text-brass">How it works</p>
            <h2 data-reveal-item id="rules-h" className="t-display-m">
              How a seat <em className="font-normal italic">is kept.</em>
            </h2>
          </Reveal>
          <Reveal as="ol" stagger={0.1} className="grid border-t border-ink/80">
            {HOUSE_RULES.map(([k, v], i) => (
              <li key={k} data-reveal-item className="grid gap-2 border-b border-paper-line py-6 sm:grid-cols-[56px_260px_1fr] sm:items-baseline sm:gap-6">
                <span className="t-meta text-brass">0{i + 1}</span>
                <span className="t-heading-m">{k}</span>
                <span className="text-ink-muted">{v}</span>
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ── Pull Up a Chair Section (with Modal Trigger & Reassuring Guidance) ── */}
      <section id="rsvp" className="surface-paper bg-paper-100/60 relative isolate overflow-hidden border-t border-paper-line" aria-labelledby="rsvp-h">
        <div className="wrap section grid items-start gap-12 lg:grid-cols-[1fr_minmax(0,520px)] lg:gap-24">
          <Reveal className="grid gap-6">
            <p data-reveal-item className="t-meta text-crimson">Request a seat</p>
            <h2 data-reveal-item id="rsvp-h" className="t-display-l text-ink">
              Pull up <em className="italic text-crimson">a chair.</em>
            </h2>
            <p data-reveal-item className="measure t-body-l text-ink-soft">
              Tell us which event and your city. Not a member yet? Ask anyway — most people meet us at an event before
              they travel with us.
            </p>
            <p data-reveal-item className="text-[0.9375rem] text-ink-muted">
              Already travelled with us?{" "}
              <SignInTrigger className="text-ink underline underline-offset-4 cursor-pointer">
                Sign in
              </SignInTrigger>{" "}
              to see your member status.
            </p>
          </Reveal>

          {/* Invitation Card with Dialog Launcher */}
          <div className="oxd-card">
            <div className="oxd-card__surface border border-paper-line/50 p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between border-b border-paper-line pb-4">
              <span className="text-[0.6875rem] font-bold uppercase tracking-widest text-crimson">
                Intimate Table Booking
              </span>
              <span className="rounded-full bg-crimson/10 border border-crimson/20 px-2.5 py-0.5 text-[0.6875rem] text-crimson font-mono">
                12–16 Seats / Night
              </span>
            </div>

            <div className="space-y-3">
              <h3 className="text-xl font-medium text-ink">
                Reserve your evening seat
              </h3>
              <p className="text-xs text-ink-muted leading-relaxed">
                Dinners are seated family-style around local, seasonal plates with our expedition guides and fellow travellers. We never overbook.
              </p>
            </div>

            <div className="space-y-2 border-t border-paper-line pt-4 text-xs font-mono text-ink-muted">
              <div className="flex justify-between py-1">
                <span>Next Delhi Dinner</span>
                <span className="text-ink font-medium">The Long Table</span>
              </div>
              <div className="flex justify-between py-1">
                <span>Next Mumbai Meetup</span>
                <span className="text-ink font-medium">Founders &amp; Guides</span>
              </div>
              <div className="flex justify-between py-1">
                <span>Confirmation SLA</span>
                <span className="text-ok-paper font-sans font-semibold text-[0.6875rem]">Within 24 Hours via WhatsApp</span>
              </div>
            </div>

              <button
                type="button"
                onClick={() => handleOpenRsvp()}
                className="w-full flex items-center justify-center gap-2 rounded-full bg-crimson py-3.5 text-xs font-semibold uppercase tracking-wider text-ivory hover:bg-crimson-deep transition-all shadow-xs cursor-pointer"
              >
                <span>Request an Evening Seat</span>
                <Icon name="arrow" size={14} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Dedicated RSVP Modal Dialog */}
      <GatheringRsvpModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        options={gatheringOptions}
        initialGatheringSlug={selectedSlug}
      />
    </>
  );
}
