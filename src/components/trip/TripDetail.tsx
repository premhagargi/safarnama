import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { Faq } from "@/components/ui/Faq";
import { Icon } from "@/components/ui/Icon";
import { Fact } from "@/components/ui/primitives";
import { TripCard } from "./TripCard";
import { ItineraryFull } from "./Itinerary";
import { BookingPanel, CalendarButton, DatesAndPrices, InPageNav, MobileBookingBar } from "./TripInteractive";
import { TripShareButton } from "./TripShareButton";
import { TripFavouriteButton } from "./TripFavouriteButton";
import { SkeletonGate } from "@/components/ui/SkeletonGate";
import { getDestination } from "@/data/destinations";
import { mediaFor } from "@/data/media";
import { relatedTripsFor, tripPath } from "@/data/queries";
import type { Trip } from "@/data/types";
import { rupees, two } from "@/lib/format";
import { tripLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";

const SECTIONS = [
  ["overview", "Overview"],
  ["experiences", "Highlights"],
  ["itinerary", "Itinerary"],
  ["stay", "Stay & Inclusions"],
  ["dates", "Dates & Prices"],
  ["faq", "FAQ"],
] as const;

function SectionBlock({
  id,
  label,
  title,
  children,
}: {
  id?: string;
  label: string;
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-h` : undefined}
      className="grid scroll-mt-32 grid-cols-[minmax(0,1fr)] gap-5 border-t border-paper-line pt-8 first:border-t-0 first:pt-0"
    >
      <div className="grid gap-1.5">
        <p className="t-meta text-crimson">{label}</p>
        {title ? (
          <h2 id={id ? `${id}-h` : undefined} className="t-heading-l text-ink">
            {title}
          </h2>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function TripDetail({ trip }: { trip: Trip }) {
  const dest = getDestination(trip.destination);
  const media = mediaFor(trip.destination);
  const section =
    trip.type === "tour"
      ? { name: "Tours", href: "/tours/" }
      : { name: "Vacations", href: "/vacations/" };
  const related = relatedTripsFor(trip, 4);

  return (
    <div className="relative">
      <SkeletonGate variant="trip-detail" />
      <JsonLd data={tripLd(trip, dest)} />

      {/* ── 1. Clean Unobstructed Photo Header (Airbnb-inspired) ─── */}
      <section className="surface-paper overflow-x-clip">
        <div className="lg:mx-auto lg:w-full lg:max-w-[1440px] lg:px-8 xl:px-14 lg:pt-6">
          {/* Desktop Breadcrumb above photo */}
          <div className="hidden lg:flex items-center justify-between pb-4">
            <Breadcrumbs items={[section, { name: trip.name, href: tripPath(trip) }]} tone="paper" />
            <div className="flex items-center gap-2">
              <TripFavouriteButton tripSlug={trip.slug} tripName={trip.name} variant="pill" />
              <TripShareButton
                trip={trip}
                destination={dest}
                variant="pill"
              />
            </div>
          </div>

          {/* Pure Photo Stage — crisp unrounded frame on desktop */}
          <div className="relative h-[46svh] min-h-[320px] max-h-[520px] w-full overflow-hidden lg:h-[56svh]">
            <Scene
              destination={dest}
              priority
              video
              artDirected
              sizes="(min-width: 1024px) 1320px, 100vw"
              decorative
              className="absolute inset-0 h-full w-full object-cover"
            />

            {/* Minimal floating circular Back (left), Save & Share (right) controls (mobile) */}
            <div className="absolute inset-x-3 top-3 z-10 flex items-center justify-between lg:hidden">
              <Link
                href={section.href}
                aria-label={`Back to ${section.name}`}
                className="grid h-10 w-10 place-items-center rounded-full bg-paper-0 text-ink shadow-md transition-transform active:scale-95"
              >
                <Icon name="arrow" size={18} className="rotate-180" />
              </Link>
              <div className="flex items-center gap-2">
                <TripFavouriteButton tripSlug={trip.slug} tripName={trip.name} variant="circle" />
                <TripShareButton
                  trip={trip}
                  destination={dest}
                  variant="circle"
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── 2. Overlapping Rounded-Top Sheet (Mobile) / Full-Height Two-Column Layout (Desktop) ── */}
        <div className="relative z-10 -mt-6 rounded-t-[32px] bg-paper-50 pt-7 pb-12 shadow-[0_-8px_30px_rgb(39_38_45/0.08)] lg:mt-0 lg:rounded-none lg:pt-8 lg:pb-16 lg:shadow-none">
          <div className="wrap grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-12 xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-16">
            {/* Left Column: Title, Stats, Host, InPageNav & All 6 Editorial Sections */}
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-10">
              {/* Header Info Block */}
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
                <div className="grid gap-2 text-center lg:text-left">
                  <p className="t-meta text-crimson">
                    {trip.type === "tour" ? "Curated Tour" : "Private Vacation"} · {dest.city}
                  </p>
                  <h1 className="t-display-m text-ink">{trip.name}</h1>
                  <p className="t-body text-ink-soft mx-auto lg:mx-0 max-w-2xl">
                    {trip.subline}
                  </p>
                </div>

                {/* Clean 3-column summary strip (no duplicate price or duration text) */}
                <div className="grid grid-cols-3 divide-x divide-paper-line rounded-3xl border border-paper-line bg-paper-0 py-4 text-center">
                  <div className="px-2">
                    <p className="t-title text-ink tnum">{two(trip.days)}D / {two(trip.nights)}N</p>
                    <p className="t-meta text-ink-muted mt-0.5">Duration</p>
                  </div>
                  <div className="px-2">
                    <p className="t-title text-ink tnum">{trip.groupSize}</p>
                    <p className="t-meta text-ink-muted mt-0.5">Group</p>
                  </div>
                  <div className="px-2">
                    <p className="t-title text-ink tnum">{two(trip.experiences.length)}</p>
                    <p className="t-meta text-ink-muted mt-0.5">Experiences</p>
                  </div>
                </div>

                {/* Hosted / Curated By Row */}
                <div className="flex min-w-0 items-center justify-between gap-3 border-y border-paper-line py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-crimson text-ivory font-semibold t-body-sm">
                      OX
                    </span>
                    <div className="min-w-0">
                      <p className="t-body-sm font-semibold text-ink truncate">
                        Hosted by ONE-X Destiny
                      </p>
                      <p className="t-body-sm text-ink-muted truncate">
                        {trip.pace} · {trip.stay.type}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={`/enquire/?trip=${trip.slug}`}
                    className="shrink-0 rounded-full border border-paper-line bg-paper-0 px-4 py-2 t-label text-ink hover:bg-paper-100 transition-colors"
                  >
                    Ask Curator
                  </Link>
                </div>
              </div>

              {/* Sticky Section Navigation */}
              <InPageNav sections={SECTIONS} />

              {/* 1. Overview */}
              <SectionBlock id="overview" label="Overview" title={dest.headline}>
                <div className="grid gap-4 t-body text-ink-soft">
                  {trip.why.map((p) => (
                    <p key={p} className="measure">
                      {p}
                    </p>
                  ))}
                </div>

                <blockquote className="measure border-l-2 border-crimson pl-5 font-[family-name:var(--font-display)] text-[1.45rem] italic leading-snug text-ink">
                  “{trip.curatorNote}”
                  <footer className="t-meta mt-2 not-italic text-ink-muted">Curator’s note</footer>
                </blockquote>

                {media.gallery.length > 0 ? (
                  <div className={`grid gap-3 pt-2 ${media.gallery.length > 1 ? "sm:grid-cols-2" : "grid-cols-1"}`}>
                    {media.gallery.map((src, idx) => (
                      <div
                        key={src}
                        className="oxd-card__media aspect-[16/10] w-full overflow-hidden border border-paper-line"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
                          alt={`${dest.city} scene ${idx + 1}`}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                ) : null}
              </SectionBlock>

              {/* 2. Highlights */}
              <SectionBlock id="experiences" label="Highlights" title="Signature Experiences">
                <ol className="grid gap-3 sm:grid-cols-2">
                  {trip.experiences.map((e, i) => (
                    <li
                      key={e.name}
                      className="grid content-start gap-2 rounded-3xl border border-paper-line bg-paper-0 p-5"
                    >
                      <span className="flex items-center justify-between">
                        <span className="t-meta text-crimson">{two(i + 1)}</span>
                        <span className="t-meta text-ink-muted">{e.when}</span>
                      </span>
                      <span className="t-heading-m text-ink">{e.name}</span>
                      <span className="t-body-sm text-ink-muted">{e.line}</span>
                    </li>
                  ))}
                </ol>
              </SectionBlock>

              {/* 3. Itinerary */}
              <SectionBlock id="itinerary" label="Day by day" title="Itinerary">
                <ItineraryFull trip={trip} />
              </SectionBlock>

              {/* 4. Stay, Food & Inclusions */}
              <SectionBlock id="stay" label="Comfort &amp; Clarity" title="Stay, Dining &amp; Inclusions">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="grid content-start gap-3 rounded-3xl border border-paper-line bg-paper-0 p-6">
                    <p className="t-meta text-ink-muted">Stay · {two(trip.stay.nights)} nights</p>
                    <p className="t-title-l text-ink">{trip.stay.type}</p>
                    <dl className="grid gap-3 border-t border-paper-line pt-4">
                      <Fact label="Property" value={trip.stay.name} />
                      <Fact label="Room" value={trip.stay.room} />
                      <Fact label="Check-in / out" value={`${trip.stay.checkIn} · ${trip.stay.checkOut}`} />
                    </dl>
                  </div>

                  <div className="grid content-start gap-3 rounded-3xl border border-paper-line bg-paper-0 p-6">
                    <p className="t-meta text-ink-muted">Dining</p>
                    <p className="t-title-l text-ink">{trip.food.summary}</p>
                    <ul className="grid gap-2 border-t border-paper-line pt-4 t-body-sm text-ink-soft">
                      {trip.food.detail.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <ul className="grid content-start gap-3 rounded-3xl border border-paper-line bg-paper-0 p-6">
                    <li className="t-label text-ok-paper">Included in tariff</li>
                    {trip.included.map((i) => (
                      <li key={i} className="flex gap-3 t-body-sm text-ink">
                        <Icon name="check" size={18} className="mt-0.5 flex-none text-ok-paper" />
                        <span>{i}</span>
                      </li>
                    ))}
                  </ul>

                  <ul className="grid content-start gap-3 rounded-3xl border border-paper-line bg-paper-0 p-6">
                    <li className="t-label text-ink-muted">Not included</li>
                    {trip.excluded.map((i) => (
                      <li key={i} className="flex gap-3 t-body-sm text-ink-muted">
                        <Icon name="close" size={18} className="mt-0.5 flex-none" />
                        <span>{i}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </SectionBlock>

              {/* 5. Dates & Prices */}
              <SectionBlock id="dates" label="Every departure" title="Dates &amp; Prices">
                <DatesAndPrices trip={trip} />
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-paper-line bg-paper-0 px-5 py-4 t-body-sm text-ink-muted">
                  <span>
                    Solo travellers can choose <strong className="font-semibold text-ink">“Pair me”</strong> or add a private room (<span className="font-price font-semibold text-ink">+{rupees(trip.departures[0].origins[0].singleSupplement)}</span>).
                  </span>
                  <CalendarButton trip={trip} url={absoluteUrl(tripPath(trip))} />
                </div>
              </SectionBlock>

              {/* 6. FAQ */}
              <SectionBlock id="faq" label="Questions" title="Before you ask">
                <Faq items={trip.faqs} />
                <p className="t-body-sm text-ink-muted">
                  Cancellation terms are in plain words on our{" "}
                  <Link href="/policies/cancellation/" className="text-ink underline underline-offset-4">
                    cancellation policy
                  </Link>
                  , or ask our team directly on{" "}
                  <Link href={`/enquire/?trip=${trip.slug}`} className="text-crimson underline underline-offset-4">
                    Enquire
                  </Link>
                  .
                </p>
              </SectionBlock>
            </div>

            {/* Right Column: Desktop Booking Card stays pinned throughout the entire trip scroll */}
            <aside className="hidden lg:block sticky top-24 self-start" aria-label="Booking">
              <BookingPanel trip={trip} />
            </aside>
          </div>
        </div>
      </section>

      <div className="surface-paper overflow-x-clip">

        {/* Related Trips */}
        <section className="border-t border-paper-line pt-16 pb-24 lg:py-20" aria-labelledby="related-h">
          <div className="wrap grid min-w-0 grid-cols-[minmax(0,1fr)] gap-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="related-h" className="t-display-m text-ink">
                Also <em className="font-normal italic">worth keeping.</em>
              </h2>
              <Link href={section.href} className="link-arrow">
                All {section.name} <Icon name="arrow" size={16} />
              </Link>
            </div>
            <div className="w-full max-w-full overflow-hidden">
              <div className="rail" role="list">
                {related.map((t) => (
                  <div role="listitem" key={t.slug}>
                    <TripCard trip={t} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Mobile thumb-zone bar + smooth bottom sheet drawer */}
      <MobileBookingBar trip={trip} />
    </div>
  );
}
