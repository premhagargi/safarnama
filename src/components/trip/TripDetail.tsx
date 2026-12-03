import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { Faq } from "@/components/ui/Faq";
import { Icon } from "@/components/ui/Icon";
import { Fact, Placeholder } from "@/components/ui/primitives";
import { TripCard } from "./TripCard";
import { ItineraryFull } from "./Itinerary";
import { RouteMap } from "./RouteMap";
import { BookingPanel, CalendarButton, DatesAndPrices, InPageNav } from "./TripInteractive";
import { getDestination } from "@/data/destinations";
import { originName } from "@/data/origins";
import { allTrips, isOwnWay, nextDeparture, originsForTrip, priceFrom, tripPath } from "@/data/queries";
import type { Trip } from "@/data/types";
import { dateRange, rupees, two } from "@/lib/format";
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
  const own = isOwnWay(trip);
  const origins = originsForTrip(trip);
  const next = nextDeparture(trip);
  const section =
    trip.type === "tour"
      ? { name: "Tours", href: "/tours/" }
      : { name: "Vacations", href: "/vacations/" };
  const related = allTrips()
    .filter((t) => t.slug !== trip.slug)
    .slice(0, 4);

  const shareHref = `https://api.whatsapp.com/send?text=${encodeURIComponent(
    `ONE-X DESTINY: ${trip.name} · ${trip.subline}\n\nView itinerary & dates:\n${absoluteUrl(tripPath(trip))}`
  )}`;

  return (
    <>
      <JsonLd data={tripLd(trip, dest)} />

      {/* ── 1. Clean Unobstructed Photo Header (Airbnb-inspired) ─── */}
      <section className="surface-paper">
        <div className="lg:wrap lg:pt-6">
          {/* Desktop Breadcrumb above photo */}
          <div className="hidden lg:flex items-center justify-between pb-4">
            <Breadcrumbs items={[section, { name: trip.name, href: tripPath(trip) }]} />
            <a
              href={shareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-paper-line bg-paper-0 px-3 t-body-sm font-semibold text-ink hover:bg-paper-100 transition-colors"
            >
              Share
            </a>
          </div>

          {/* Pure Photo Stage — no heavy dark text overlay */}
          <div className="relative h-[46svh] min-h-[320px] max-h-[520px] w-full overflow-hidden lg:h-[56svh] lg:rounded-2xl">
            <Scene
              destination={dest}
              priority
              video
              artDirected
              sizes="(min-width: 1024px) 1320px, 100vw"
              decorative
              className="absolute inset-0 h-full w-full object-cover"
            />

            {/* Minimal floating circular Back & Share controls (mobile) */}
            <div className="absolute inset-x-4 top-4 z-10 flex items-center justify-between lg:hidden">
              <Link
                href={section.href}
                aria-label={`Back to ${section.name}`}
                className="grid h-10 w-10 place-items-center rounded-full bg-paper-0/95 text-ink shadow-md backdrop-blur-xs transition-transform active:scale-95"
              >
                <Icon name="arrow" size={18} className="rotate-180" />
              </Link>
              <a
                href={shareHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Share this trip"
                className="grid h-10 w-10 place-items-center rounded-full bg-paper-0/95 text-ink shadow-md backdrop-blur-xs transition-transform active:scale-95"
              >
                <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                  <polyline points="16 6 12 2 8 6" />
                  <line x1="12" y1="2" x2="12" y2="15" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        {/* ── 2. Overlapping Rounded-Top Sheet (Mobile) / Clean Header Block (Desktop) ── */}
        <div className="relative z-10 -mt-6 rounded-t-3xl bg-paper-50 pt-7 pb-6 shadow-[0_-8px_30px_rgb(39_38_45/0.08)] lg:mt-0 lg:rounded-none lg:pt-8 lg:shadow-none">
          <div className="wrap grid gap-6 lg:grid-cols-[minmax(0,1fr)_390px] lg:items-start lg:gap-12 xl:grid-cols-[minmax(0,1fr)_420px] xl:gap-16">
            {/* Title, Subtitle, 3-Column Strip & Host Row */}
            <div className="grid gap-5">
              <div className="grid gap-2 text-center lg:text-left">
                <p className="t-meta text-crimson">
                  {trip.type === "tour" ? "Curated Tour" : "Private Vacation"} · {dest.city}
                </p>
                <h1 className="t-display-m text-ink">{trip.name}</h1>
                <p className="t-body text-ink-soft mx-auto lg:mx-0 max-w-2xl">
                  {trip.subline}
                </p>
                <p className="t-body-sm text-ink-muted">
                  {two(trip.days)} days · {two(trip.nights)} nights · {trip.groupSize} ·{" "}
                  {own ? "Make your own way" : `From ${origins.map(originName).join(", ")}`}
                </p>
              </div>

              {/* Airbnb-style 3-column summary strip */}
              <div className="grid grid-cols-3 divide-x divide-paper-line rounded-xl border border-paper-line bg-paper-0 py-4 text-center">
                <div className="px-2">
                  <p className="t-title text-ink tnum">{two(trip.days)}D / {two(trip.nights)}N</p>
                  <p className="t-meta text-ink-muted mt-0.5">Duration</p>
                </div>
                <div className="px-2">
                  <p className="t-title text-ink tnum">{two(trip.experiences.length)}</p>
                  <p className="t-meta text-ink-muted mt-0.5">Experiences</p>
                </div>
                <div className="px-2">
                  <p className="t-title text-ink tnum flex items-center justify-center gap-1.5">
                    <span>{rupees(priceFrom(trip))}</span>
                    <Placeholder show={trip.provisional} />
                  </p>
                  <p className="t-meta text-ink-muted mt-0.5">Per person</p>
                </div>
              </div>

              {/* Hosted / Curated By Row */}
              <div className="flex items-center justify-between gap-4 border-y border-paper-line py-4">
                <div className="flex items-center gap-3.5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-night-900 text-ivory font-semibold t-body-sm">
                    OX
                  </span>
                  <div>
                    <p className="t-body-sm font-semibold text-ink">
                      Hosted by ONE-X Destiny
                    </p>
                    <p className="t-body-sm text-ink-muted">
                      {trip.pace} · {trip.stay.type}
                    </p>
                  </div>
                </div>
                <Link
                  href={`/enquire/?trip=${trip.slug}`}
                  className="shrink-0 rounded-lg border border-paper-line bg-paper-0 px-3.5 py-2 t-label text-ink hover:bg-paper-100 transition-colors"
                >
                  Ask Curator
                </Link>
              </div>
            </div>

            {/* Desktop Booking Card starts right beside the title block */}
            <aside className="hidden lg:block lg:row-span-2" aria-label="Booking">
              <div className="sticky top-20 xl:top-24">
                <BookingPanel trip={trip} />
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* ── 3. Sticky Section Navigation ─────────────────────────── */}
      <InPageNav sections={SECTIONS} />

      {/* ── 4. Clean 6-Section Editorial Body ────────────────────── */}
      <div className="surface-paper">
        <div className="wrap grid gap-12 py-10 lg:grid-cols-[minmax(0,1fr)_390px] lg:gap-12 lg:py-12 xl:grid-cols-[minmax(0,1fr)_420px] xl:gap-16">
          <div className="grid min-w-0 gap-12">
            {/* Mobile-only Inline Booking Card (no sticky bottom footer) */}
            <div id="reserve" className="scroll-mt-28 lg:hidden">
              <BookingPanel trip={trip} />
            </div>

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
            </SectionBlock>

            {/* 2. Highlights */}
            <SectionBlock id="experiences" label="Highlights" title="Signature Experiences">
              <ol className="grid gap-3 sm:grid-cols-2">
                {trip.experiences.map((e, i) => (
                  <li
                    key={e.name}
                    className="grid content-start gap-2 rounded-xl border border-paper-line bg-paper-0 p-5"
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

            {/* 3. Itinerary & Route */}
            <SectionBlock id="itinerary" label="Day by day" title="Itinerary &amp; Route">
              <ItineraryFull trip={trip} />
              <RouteMap destination={dest} origins={origins} ownWay={own} />
            </SectionBlock>

            {/* 4. Stay, Food & Inclusions */}
            <SectionBlock id="stay" label="Comfort &amp; Clarity" title="Stay, Dining &amp; Inclusions">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="grid content-start gap-3 rounded-xl border border-paper-line bg-paper-0 p-6">
                  <p className="t-meta text-ink-muted">Stay · {two(trip.stay.nights)} nights</p>
                  <p className="t-title-l text-ink">{trip.stay.type}</p>
                  <dl className="grid gap-3 border-t border-paper-line pt-4">
                    <Fact label="Property" value={trip.stay.name} />
                    <Fact label="Room" value={trip.stay.room} />
                    <Fact label="Check-in / out" value={`${trip.stay.checkIn} · ${trip.stay.checkOut}`} />
                  </dl>
                </div>

                <div className="grid content-start gap-3 rounded-xl border border-paper-line bg-paper-0 p-6">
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
                <ul className="grid content-start gap-3 rounded-xl border border-paper-line bg-paper-0 p-6">
                  <li className="t-label text-ok-paper">Included in tariff</li>
                  {trip.included.map((i) => (
                    <li key={i} className="flex gap-3 t-body-sm text-ink">
                      <Icon name="check" size={18} className="mt-0.5 flex-none text-ok-paper" />
                      <span>{i}</span>
                    </li>
                  ))}
                </ul>

                <ul className="grid content-start gap-3 rounded-xl border border-paper-line bg-paper-0 p-6">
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
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-paper-line bg-paper-0 px-5 py-4 t-body-sm text-ink-muted">
                <span>
                  {next
                    ? `Next batch: ${dateRange(next.departure.start, next.departure.end)} (${next.origin.seatsAvailable} seats left). `
                    : ""}
                  Solo travellers can choose <strong className="font-semibold text-ink">“Pair me”</strong> or add a private room (+{rupees(trip.departures[0].origins[0].singleSupplement)}).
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

          <div className="hidden lg:block" aria-hidden="true" />
        </div>

        {/* Related Trips */}
        <section className="border-t border-paper-line py-16 lg:py-20" aria-labelledby="related-h">
          <div className="wrap grid gap-10">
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
    </>
  );
}
