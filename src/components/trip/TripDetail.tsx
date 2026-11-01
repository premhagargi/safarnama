import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { Parallax } from "@/components/scroll/primitives";
import { HeroEntrance } from "@/components/layout/HeroEntrance";
import { CardBack, CardFront, type CardData } from "@/components/card/DestinationCard";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { Faq } from "@/components/ui/Faq";
import { Icon } from "@/components/ui/Icon";
import { Fact, Meridian, Placeholder } from "@/components/ui/primitives";
import { TripCard } from "./TripCard";
import { ItineraryFull } from "./Itinerary";
import { RouteMap } from "./RouteMap";
import { ActionBar, BookingPanel, CalendarButton, DatesAndPrices, InPageNav, NotYet } from "./TripInteractive";
import { Lockable, LockedHint, UnlockPanel, UnlockProvider } from "./Unlock";
import { getDestination } from "@/data/destinations";
import { originName } from "@/data/origins";
import { allTrips, isOwnWay, nextDeparture, originsForTrip, priceFrom, tripPath } from "@/data/queries";
import type { Trip } from "@/data/types";
import { dateRange, rupees, two, year } from "@/lib/format";
import { tripLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { PlannerCta } from "@/components/planner/PlannerCta";

const SECTIONS = [
  ["overview", "Overview"],
  ["experiences", "Experiences"],
  ["itinerary", "Itinerary"],
  ["stay", "Stay & food"],
  ["dates", "Dates & prices"],
  ["faq", "FAQ"],
] as const;

function Block({ id, label, title, children }: { id?: string; label: string; title?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-h` : undefined} className="grid scroll-mt-32 grid-cols-[minmax(0,1fr)] gap-6 border-t border-paper-line pt-10">
      <div className="grid gap-3">
        <p className="t-meta text-brass">{label}</p>
        {title ? (
          <h2 id={id ? `${id}-h` : undefined} className="t-heading-l">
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
  const section = trip.type === "tour" ? { name: "Tours", href: "/tours/" } : { name: "Vacations", href: "/vacations/" };
  const related = allTrips().filter((t) => t.slug !== trip.slug).slice(0, 4);
  const card: CardData = {
    destination: dest,
    tripName: trip.name.split(": ")[1] ?? trip.name,
    year: next ? year(next.departure.start) : "2026",
    traveller: "Your name",
    member: "OXD-000000",
    dates: next ? `${dateRange(next.departure.start, next.departure.end)} ${year(next.departure.start)}` : "—",
    from: own ? "Own way" : originName(origins[0]),
    serial: `${dest.number} / 0001`,
  };

  return (
    <UnlockProvider>
      <JsonLd data={tripLd(trip, dest)} />

      {/* ── Hero ─────────────────────────────────────────── */}
      <HeroEntrance pageKey={`trip-${trip.slug}`}>
        <section className="surface-night relative isolate overflow-hidden">
          <div data-hero-bg className="absolute -inset-y-[8%] inset-x-0 -z-20">
            <Parallax speed={0.3} className="absolute inset-0">
              <Scene destination={dest} priority video artDirected sizes="100vw" decorative className="absolute inset-0" />
            </Parallax>
          </div>
          <div aria-hidden className="scrim-hero absolute inset-0 -z-10" />
          <div aria-hidden className="scrim-left absolute inset-0 -z-10 hidden opacity-80 md:block" />
          <div className="wrap grid min-h-[92svh] content-end gap-8 pb-12 pt-[38svh] md:min-h-[88svh] md:pt-28 lg:pt-32 lg:pb-16">
            <div data-hero-fade>
              <Breadcrumbs items={[section, { name: trip.name, href: tripPath(trip) }]} />
            </div>
            <div className="grid max-w-3xl gap-6">
              <div data-hero-fade>
                <Meridian lead end className="max-w-sm">
                  {trip.type === "tour" ? "Tour" : "Vacation"} · Destination {dest.number}
                </Meridian>
              </div>
              <h1 className="t-display-l">
                <span className="hero-line">
                  <span data-hero-line>{trip.name}</span>
                </span>
              </h1>
              <p data-hero-fade className="t-body-l text-ivory/85">{trip.subline}</p>
            </div>
            <dl data-hero-fade className="grid max-w-3xl grid-cols-2 gap-6 border-t border-night-line pt-6 sm:grid-cols-4">
              <Fact tone="night" label="Days" value={<span className="tnum">{two(trip.days)}</span>} />
              <Fact tone="night" label="Nights" value={<span className="tnum">{two(trip.nights)}</span>} />
              <Fact tone="night" label="Experiences" value={<span className="tnum">{two(trip.experiences.length)}</span>} />
              <Fact
                tone="night"
                label="From"
                value={
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="tnum">{rupees(priceFrom(trip))}</span>
                    <Placeholder show={trip.provisional} />
                  </span>
                }
              />
            </dl>
            <div data-hero-fade className="flex flex-wrap gap-3">
              <PlannerCta destSlug={trip.destination} variant="btn-ghost-night" />
            </div>
          </div>
        </section>
      </HeroEntrance>

      {/* ── In-page navigation ──────────────────────────── */}
      <InPageNav sections={SECTIONS} />

      <div className="surface-paper pb-24 lg:pb-0">
        <div className="wrap grid gap-14 py-12 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-16 lg:py-16 xl:gap-24">
          <div className="grid min-w-0 gap-14">
            {/* Overview */}
            <section id="overview" aria-labelledby="overview-h" className="grid scroll-mt-32 gap-10">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-6 border border-paper-line bg-paper-0 p-6 sm:grid-cols-3">
                <Fact label="Leaves from" value={own ? "Make your own way" : origins.map(originName).join(", ")} />
                <Fact label="Group size" value={trip.groupSize} />
                <Fact label="Pace" value={trip.pace} />
                <Fact label="Stay" value={trip.stay.type} />
                <Fact label="Best for" value={trip.bestFor} />
                <Fact label="Next date" value={next ? <span className="tnum">{dateRange(next.departure.start, next.departure.end)} · {next.origin.seatsAvailable} seats</span> : "—"} />
              </dl>
              <div className="grid gap-5">
                <p className="t-meta text-brass">Why this trip</p>
                <h2 id="overview-h" className="t-heading-l">
                  {dest.headline}
                </h2>
                <div className="grid gap-4 text-[1.0625rem] leading-relaxed">
                  {trip.why.map((p) => (
                    <p key={p} className="measure">
                      {p}
                    </p>
                  ))}
                </div>
                <blockquote className="measure border-l border-brass pl-5 font-[family-name:var(--font-display)] text-[1.5rem] italic leading-snug">
                  “{trip.curatorNote}”
                  <footer className="t-meta mt-3 not-italic text-ink-muted">Curator’s note</footer>
                </blockquote>
              </div>
            </section>

            {/* Experiences */}
            <Block id="experiences" label="Highlights" title="The Experiences">
              <Lockable
                locked={
                  <ol className="grid gap-px border border-paper-line bg-paper-line sm:grid-cols-2">
                    {trip.experiences.slice(0, 2).map((e, i) => (
                      <li key={e.name} className="grid content-start gap-2 bg-paper-0 p-5">
                        <span className="flex items-center justify-between">
                          <span className="t-meta text-brass">{two(i + 1)}</span>
                          <span className="t-meta text-ink-muted">{e.when}</span>
                        </span>
                        <span className="font-[family-name:var(--font-display)] text-[1.5rem] font-extralight leading-tight">{e.name}</span>
                        <span className="text-[0.9375rem] text-ink-muted">{e.line}</span>
                      </li>
                    ))}
                    <li className="grid content-center gap-2 border border-dashed border-paper-line bg-paper-50 p-6 text-center sm:col-span-2">
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-paper-100 text-brass">
                        <Icon name="lock" size={18} />
                      </div>
                      <p className="font-[family-name:var(--font-display)] text-[1.25rem] font-light text-ink">
                        + {trip.experiences.length - 2} more curated experiences
                      </p>
                      <p className="mx-auto max-w-md text-[0.875rem] text-ink-muted">
                        Private monastery rites, local Host encounters, and hidden high-altitude stops unlock with the full plan.
                      </p>
                      <a href="#unlock" className="t-meta mt-1 font-semibold text-brass hover:underline">
                        Unlock full dossier ↓
                      </a>
                    </li>
                  </ol>
                }
              >
                <ol className="grid gap-px border border-paper-line bg-paper-line sm:grid-cols-2">
                  {trip.experiences.map((e, i) => (
                    <li key={e.name} className="grid content-start gap-2 bg-paper-0 p-5">
                      <span className="flex items-center justify-between">
                        <span className="t-meta text-brass">{two(i + 1)}</span>
                        <span className="t-meta text-ink-muted">{e.when}</span>
                      </span>
                      <span className="font-[family-name:var(--font-display)] text-[1.5rem] font-extralight leading-tight">{e.name}</span>
                      <span className="text-[0.9375rem] text-ink-muted">{e.line}</span>
                    </li>
                  ))}
                </ol>
              </Lockable>
            </Block>

            {/* Unlock */}
            <UnlockPanel tripName={trip.name} tripSlug={trip.slug} />

            {/* Itinerary */}
            <Block id="itinerary" label="Day by day" title="Itinerary">
              <Lockable
                locked={
                  <div>
                    <ol className="grid border-t border-paper-line">
                      {trip.itinerary.slice(0, 2).map((d) => (
                        <li key={d.day} className="flex items-baseline gap-4 border-b border-paper-line py-4">
                          <span className="font-[family-name:var(--font-display)] text-[2rem] leading-none text-brass">{two(d.day)}</span>
                          <span className="font-semibold">{d.title}</span>
                        </li>
                      ))}
                      <li className="relative flex flex-col items-center justify-center gap-2 border-b border-paper-line bg-paper-50/80 px-4 py-8 text-center">
                        <div className="flex items-center gap-2 text-brass">
                          <Icon name="lock" size={16} />
                          <span className="font-[family-name:var(--font-mono)] text-[0.75rem] uppercase tracking-wider">
                            Days 03 – {two(trip.days)} Private Route Dossier
                          </span>
                        </div>
                        <p className="max-w-md text-[0.875rem] text-ink-muted">
                          Exact timings, transit schedules from your city, accommodation check-ins, and daily rhythm open with the full plan.
                        </p>
                        <a href="#unlock" className="btn btn-ghost-paper !mt-2 !text-[0.8125rem]">
                          Unlock full day-by-day plan ↓
                        </a>
                      </li>
                    </ol>
                  </div>
                }
              >
                <ItineraryFull trip={trip} />
              </Lockable>
              <RouteMap destination={dest} origins={origins} ownWay={own} />
            </Block>

            {/* Stay & food */}
            <Block id="stay" label="Where you sleep, what you eat" title="Stay & food">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="grid content-start gap-3 border border-paper-line bg-paper-0 p-6">
                  <p className="t-meta text-ink-muted">Stay · {two(trip.stay.nights)} nights</p>
                  <p className="t-heading-m">{trip.stay.type}</p>
                  <Lockable locked={<LockedHint text="Property name, room and check-in times open with the full plan." />}>
                    <dl className="grid gap-3 border-t border-paper-line pt-4">
                      <Fact label="Property" value={trip.stay.name} />
                      <Fact label="Room" value={trip.stay.room} />
                      <Fact label="Check-in" value={trip.stay.checkIn} />
                      <Fact label="Check-out" value={trip.stay.checkOut} />
                    </dl>
                  </Lockable>
                </div>
                <div className="grid content-start gap-3 border border-paper-line bg-paper-0 p-6">
                  <p className="t-meta text-ink-muted">Food</p>
                  <p className="t-heading-m">{trip.food.summary}</p>
                  <Lockable locked={<LockedHint text="Meals by day and dietary handling open with the full plan." />}>
                    <ul className="grid gap-2 border-t border-paper-line pt-4 text-[0.9375rem]">
                      {trip.food.detail.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </Lockable>
                </div>
              </div>
              <p className="text-[0.8125rem] text-ink-muted">
                Photography of the actual stays and meals is added as each property is confirmed.
              </p>
            </Block>

            {/* Included */}
            <Block label="What the price covers" title="Included, and not">
              <div className="grid gap-px border border-paper-line bg-paper-line md:grid-cols-2">
                <ul className="grid content-start gap-3 bg-paper-0 p-6">
                  <li className="t-label text-ok-paper">Included</li>
                  {trip.included.map((i) => (
                    <li key={i} className="flex gap-3 text-[0.9375rem]">
                      <Icon name="check" size={18} className="mt-0.5 flex-none text-ok-paper" />
                      {i}
                    </li>
                  ))}
                </ul>
                <ul className="grid content-start gap-3 bg-paper-0 p-6">
                  <li className="t-label text-ink-muted">Not included</li>
                  {trip.excluded.map((i) => (
                    <li key={i} className="flex gap-3 text-[0.9375rem] text-ink-muted">
                      <Icon name="close" size={18} className="mt-0.5 flex-none" />
                      {i}
                    </li>
                  ))}
                </ul>
              </div>
            </Block>

            {/* Dates */}
            <Block id="dates" label="Every date, every city" title="Dates & prices">
              <DatesAndPrices trip={trip} />
              <Lockable locked={<LockedHint text="Exact prices for every date and city, single supplement and EMI open with the full plan." />}>
                <dl className="grid grid-cols-2 gap-6 border border-paper-line bg-paper-0 p-6 sm:grid-cols-3">
                  <Fact label="Twin share, from" value={<span className="tnum">{rupees(priceFrom(trip))}</span>} />
                  <Fact label="Room to yourself" value={<span className="tnum">+{rupees(trip.departures[0].origins[0].singleSupplement)}</span>} />
                  <Fact label="Taxes & EMI" value="Confirmed before booking opens" />
                </dl>
              </Lockable>
              <p className="text-[0.875rem] text-ink-muted">
                Travelling solo? Choose <strong className="font-semibold text-ink">“Pair me”</strong> to share a twin room with another solo traveller, or take a room to yourself.
              </p>
            </Block>

            {/* Card */}
            <Block label="The card you’ll keep" title={`Destination ${dest.number}, yours`}>
              <div className="grid items-center gap-8 sm:grid-cols-[minmax(0,420px)_1fr]">
                <div className="grid grid-cols-2 gap-4">
                  <div className="aspect-[63/88] shadow-[0_20px_40px_rgb(22_20_15/0.25)]">
                    <CardFront data={card} idSuffix="trip-card" />
                  </div>
                  <div className="aspect-[63/88] shadow-[0_20px_40px_rgb(22_20_15/0.25)]">
                    <CardBack data={card} />
                  </div>
                </div>
                <p className="measure text-ink-muted">
                  On the last evening your Host hands each traveller this card, printed with their name, member number and dates. The same card arrives on your phone that night.
                </p>
              </div>
            </Block>

            {/* Reviews */}
            <Block label="From travellers" title="Reviews">
              <p className="measure border border-dashed border-paper-line bg-paper-0 p-6 text-ink-muted">
                Reviews appear after this trip’s first departure, from verified travellers only, with the date they travelled.
              </p>
            </Block>

            {/* Tools */}
            <Block label="Keep it handy" title="Take it with you">
              <Lockable locked={<LockedHint text="Brochure, WhatsApp copy and calendar open with the full plan." />}>
                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  <CalendarButton trip={trip} url={absoluteUrl(tripPath(trip))} />
                  <NotYet label="Brochure (PDF)" />
                  <NotYet label="Send to my WhatsApp" />
                </div>
              </Lockable>
            </Block>

            {/* FAQ */}
            <Block id="faq" label="Questions" title="Before you ask">
              <Faq items={trip.faqs} />
              <p className="text-[0.9375rem] text-ink-muted">
                Cancellation terms are in plain words on the{" "}
                <Link href="/policies/cancellation/" className="text-ink underline underline-offset-4">
                  cancellation policy
                </Link>
                . More answers on{" "}
                <Link href="/help/" className="text-ink underline underline-offset-4">
                  Help
                </Link>
                .
              </p>
            </Block>

            {/* End CTA */}
            <section className="surface-night frame grid gap-6 p-8 sm:p-10">
              <Meridian lead end>{dest.coordinates}</Meridian>
              <h2 className="t-heading-l">{trip.name}</h2>
              <p className="text-ivory-muted">Reserve your place on upcoming departures, or get first word to stay notified of new seasonal batches.</p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <a href="#dates" className="btn btn-primary-night text-center">
                  Reserve this trip
                </a>
                <Link href={`/enquire/?trip=${trip.slug}`} className="btn btn-ghost-night">
                  Ask a question
                </Link>
              </div>
            </section>
          </div>

          <aside className="hidden lg:block" aria-label="Booking">
            <div className="sticky top-[150px]">
              <BookingPanel trip={trip} />
            </div>
          </aside>
        </div>

        {/* Related */}
        <section className="border-t border-paper-line py-16 lg:py-24" aria-labelledby="related-h">
          <div className="wrap grid gap-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="related-h" className="t-display-m">
                Also <em className="font-normal italic">worth keeping.</em>
              </h2>
              <Link href={section.href} className="link-arrow">
                All {section.name} <Icon name="arrow" size={16} />
              </Link>
            </div>
            <div className="rail" role="list">
              {related.map((t) => (
                <div role="listitem" key={t.slug}>
                  <TripCard trip={t} />
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <ActionBar trip={trip} />
    </UnlockProvider>
  );
}
