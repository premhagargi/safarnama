"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Photo } from "@/components/media/Photo";
import { MaskReveal, Parallax, Reveal } from "@/components/scroll/primitives";
import { Icon } from "@/components/ui/Icon";
import { GATHERINGS } from "@/data/gatherings";
import { originName } from "@/data/origins";
import { GatheringRsvpModal, GatheringOption } from "@/components/gatherings/GatheringRsvpModal";

const HOUSE_RULES = [
  ["We confirm every seat personally", "Each request is read and answered on WhatsApp. If a night is full, you're first for the next one."],
  ["Members first, then everyone else", "Members and their guests are seated first. Other guests fill the remaining chairs."],
  ["Small rooms, on purpose", "Twenty-four at a dinner, forty at a talk. Big enough to meet someone new, small enough to remember them."],
];

export function EventsClientView() {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState<string>("the-long-table");

  const gatheringOptions: GatheringOption[] = GATHERINGS.filter((g) => g.cities.length).map((g) => ({
    slug: g.slug,
    title: `${g.title} · ${g.kicker}`,
    cities: g.cities,
  }));

  const handleOpenRsvp = (slug?: string) => {
    if (slug) setSelectedSlug(slug);
    setModalOpen(true);
  };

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
      <section id="formats" className="surface-night section border-t border-night-line" aria-labelledby="formats-h">
        <div className="wrap grid gap-16 lg:gap-28">
          <Reveal className="grid max-w-3xl gap-5">
            <p data-reveal-item className="t-meta text-champagne">Five kinds of evening</p>
            <h2 data-reveal-item id="formats-h" className="t-display-l">
              Each one with a reason <em className="italic text-champagne">to show up.</em>
            </h2>
          </Reveal>

          <ol className="grid gap-20 lg:gap-32">
            {GATHERINGS.map((g, i) => {
              const flip = i % 2 === 1;
              return (
                <li key={g.slug} className="grid items-center gap-8 lg:grid-cols-12 lg:gap-16">
                  <div className={`lg:col-span-7 ${flip ? "lg:order-2" : ""}`}>
                    <MaskReveal className="relative aspect-[4/3] overflow-hidden">
                      <Photo src={g.image} sizes="(min-width:1024px) 58vw, 100vw" />
                      <span className="t-meta absolute left-5 top-5 bg-night-900/70 px-2.5 py-1.5 text-champagne backdrop-blur-sm">
                        {g.number}
                      </span>
                    </MaskReveal>
                  </div>
                  <Reveal className={`grid content-center gap-5 lg:col-span-5 ${flip ? "lg:order-1" : ""}`}>
                    <p data-reveal-item className="t-meta text-champagne">{g.kicker}</p>
                    <h3 data-reveal-item className="t-display-m">{g.title}</h3>
                    <p data-reveal-item className="font-[family-name:var(--font-display)] text-[1.35rem] font-extralight leading-snug text-ivory/90">
                      {g.line}
                    </p>
                    <p data-reveal-item className="text-[1rem] leading-relaxed text-ivory-muted">{g.detail}</p>
                    <dl data-reveal-item className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-night-line pt-5 text-[0.9375rem]">
                      <div>
                        <dt className="t-meta text-ivory-muted">How often</dt>
                        <dd className="mt-1 text-ivory">{g.cadence}</dd>
                      </div>
                      <div>
                        <dt className="t-meta text-ivory-muted">The room</dt>
                        <dd className="mt-1 text-ivory">{g.size}</dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="t-meta text-ivory-muted">Where</dt>
                        <dd className="mt-1 text-ivory">
                          {g.cities.length ? g.cities.map(originName).join(" · ") : "On the road"}
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="t-meta text-ivory-muted">Next one</dt>
                        <dd className="mt-1 text-ivory">
                          {g.next ? `${g.next.date} · ${originName(g.next.city)}` : "Announced to members first"}
                        </dd>
                      </div>
                    </dl>
                    <div data-reveal-item>
                      {g.cities.length ? (
                        <button
                          type="button"
                          onClick={() => handleOpenRsvp(g.slug)}
                          className="link-arrow text-champagne inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          Request a seat <Icon name="arrow" size={16} />
                        </button>
                      ) : (
                        <Link href="/tours/" className="link-arrow text-champagne inline-flex items-center gap-1.5">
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
      <section id="rsvp" className="surface-night relative isolate overflow-hidden" aria-labelledby="rsvp-h">
        <div className="absolute inset-0 -z-20">
          <Photo src="/media/home/the-table" className="opacity-30" />
        </div>
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-night-900 via-night-900/90 to-night-900/60" />
        <div className="wrap section grid items-start gap-12 lg:grid-cols-[1fr_minmax(0,520px)] lg:gap-24">
          <Reveal className="grid gap-6">
            <p data-reveal-item className="t-meta text-champagne">Request a seat</p>
            <h2 data-reveal-item id="rsvp-h" className="t-display-l">
              Pull up <em className="italic text-champagne">a chair.</em>
            </h2>
            <p data-reveal-item className="measure t-body-l text-ivory/80">
              Tell us which event and your city. Not a member yet? Ask anyway — most people meet us at an event before
              they travel with us.
            </p>
            <p data-reveal-item className="text-[0.9375rem] text-ivory-muted">
              Already travelled with us?{" "}
              <Link href="/members/" className="text-ivory underline underline-offset-4">
                Sign in
              </Link>{" "}
              to see your member status.
            </p>
          </Reveal>

          {/* Invitation Card with Dialog Launcher */}
          <div className="rounded-2xl border border-night-line bg-night-900/85 p-7 sm:p-9 backdrop-blur-md space-y-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-night-line pb-4">
              <span className="text-[0.6875rem] font-bold uppercase tracking-widest text-champagne">
                Intimate Table Booking
              </span>
              <span className="rounded-full bg-champagne/10 border border-champagne/20 px-2.5 py-0.5 text-[0.6875rem] text-champagne font-mono">
                12–16 Seats / Night
              </span>
            </div>

            <div className="space-y-3">
              <h3 className="text-xl font-light text-ivory">
                Reserve your evening seat
              </h3>
              <p className="text-xs text-ivory-muted leading-relaxed">
                Dinners are seated family-style around local, seasonal plates with our expedition guides and fellow travellers. We never overbook.
              </p>
            </div>

            <div className="space-y-2 border-t border-white/5 pt-4 text-xs font-mono text-ivory/70">
              <div className="flex justify-between py-1">
                <span>Next Delhi Dinner</span>
                <span className="text-ivory">The Long Table</span>
              </div>
              <div className="flex justify-between py-1">
                <span>Next Mumbai Meetup</span>
                <span className="text-ivory">Founders &amp; Guides</span>
              </div>
              <div className="flex justify-between py-1">
                <span>Confirmation SLA</span>
                <span className="text-emerald-400 font-sans font-medium text-[0.6875rem]">Within 24 Hours via WhatsApp</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleOpenRsvp()}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-champagne py-3.5 text-xs font-semibold uppercase tracking-wider text-night-950 hover:bg-champagne/90 transition-all shadow-md cursor-pointer"
            >
              <span>Pull Up a Chair · Request Seat</span>
              <Icon name="arrow" size={14} />
            </button>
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
