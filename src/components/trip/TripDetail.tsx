import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd";
import { Faq } from "@/components/ui/Faq";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { TripCard } from "./TripCard";
import { TripCover } from "./TripCover";
import { TripPhotos } from "./TripGallery";
import { TripPhoto } from "./TripPhoto";
import { TripRatingLink } from "./TripRating";
import { TripReviews } from "./TripReviews";
import { ItineraryDays } from "./Itinerary";
import { TripTabs, TripTopBar, type TripTab } from "./TripBars";
import { MobileBookingBar, ReadMore, TripDates, TripGlance, TripPriceCard } from "./TripInteractive";
import { getDestination } from "@/data/destinations";
import { photosFor, photosForHighlights } from "@/data/media";
import { relatedTripsFor, tripPath } from "@/data/queries";
import type { Trip } from "@/data/types";
import { tripReviews } from "@/lib/reviews/public";
import { tripLd } from "@/lib/seo";
import { clock12 } from "@/lib/trip-stage";

/** "Day 02 · 16:30" as people say it: "Day 2, 4:30 pm". */
function whenText(when: string): string {
  const m = /^Day\s+0*(\d+)\s*·\s*(\d{2}:\d{2})$/.exec(when);
  return m ? `Day ${m[1]}, ${clock12(m[2])}` : when;
}

/** "Day 1 · from 13:00 · Shillong, Laitumkhrah" as "Shillong, Laitumkhrah, from 1 pm". */
function meetText(raw: string): [string, string] | null {
  const m = /^Day\s+0*(\d+)\s*·\s*(from\s+)?(\d{2}:\d{2})\s*·\s*(.+)$/.exec(raw);
  return m ? [`You meet on day ${m[1]}`, `${m[4]}, ${m[2] ?? ""}${clock12(m[3])}`] : null;
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="grid scroll-mt-[124px] grid-cols-[minmax(0,1fr)] gap-5 lg:gap-7">
      <h2 id={`${id}-h`} className="h-section text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

export async function TripDetail({ trip }: { trip: Trip }) {
  const reviews = await tripReviews(trip.slug);
  const dest = getDestination(trip.destination);
  const photos = photosFor(trip.destination, dest.city);
  const section = trip.type === "tour" ? { name: "Tours", href: "/tours/" } : { name: "Vacations", href: "/vacations/" };
  const related = relatedTripsFor(trip, 3);
  const [lead, ...more] = trip.why;
  const highlights = trip.experiences.slice(0, 3);
  // Pictures only when each highlight has one that shows it; otherwise the one-line stories carry it.
  const highlightPhotos = photosForHighlights(highlights, photos);

  const meet = meetText(trip.assembly);
  const facts: [string, string][] = [
    ["Pace", trip.pace],
    [trip.type === "tour" ? "Group" : "Who", trip.groupSize],
    ["Good for", trip.bestFor],
    ...(meet ? [meet] : []),
  ];

  const included: { title: string; items: string[]; muted?: boolean }[] = [
    {
      title: "Stay",
      items: [trip.stay.type, trip.stay.name, trip.stay.room, `Check in ${whenText(trip.stay.checkIn)}`, `Check out ${whenText(trip.stay.checkOut)}`],
    },
    { title: "Meals", items: [trip.food.summary, ...trip.food.detail] },
    { title: "Included", items: trip.included },
    { title: "Not included", items: trip.excluded, muted: true },
  ];

  const tabs: TripTab[] = [
    { id: "dates", label: "Dates" },
    { id: "overview", label: "The trip" },
    ...(photos.length > 1 ? [{ id: "photos", label: "Photos", count: photos.length }] : []),
    { id: "itinerary", label: "Day by day" },
    ...(reviews ? [{ id: "reviews", label: "Reviews" }] : []),
    { id: "stay", label: "Included" },
    { id: "faq", label: "Questions" },
  ];

  return (
    <div className="surface-paper relative overflow-x-clip">
      <JsonLd data={tripLd(trip, dest)} />

      <TripCover trip={trip} destination={dest} section={section} photos={photos}>
        {reviews ? <TripRatingLink average={reviews.average} count={reviews.count} tone="night" /> : null}
      </TripCover>

      <TripTopBar trip={trip} destination={dest} back={section} />

      <div className="trip-sheet trip-sheet--moves">
      <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-14 px-5 pb-20 pt-5 md:px-8 lg:gap-20 lg:pb-28 lg:pt-8 xl:px-14">
        <div className="hidden lg:-mb-14 lg:block">
          <Breadcrumbs items={[section, { name: trip.name.split(":")[0].trim(), href: tripPath(trip) }]} tone="paper" />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-16 xl:gap-24">
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-12 lg:gap-20">
            <div className="lg:-mb-12"><TripGlance trip={trip} /></div>
            <div className="-mt-12 contents"><TripTabs tabs={tabs} /></div>
            <Section id="dates" title="Pick a date">
              <TripDates trip={trip} />
            </Section>

            <Section id="overview" title="The trip">
              <ReadMore lead={<p className="measure">{lead}</p>}>
                {more.map((p) => (
                  <p key={p} className="measure">
                    {p}
                  </p>
                ))}
                <blockquote className="measure mt-2 text-xl font-semibold leading-snug tracking-[-0.015em] text-ink lg:text-2xl">
                  “{trip.curatorNote}”
                  <footer className="mt-2 text-base font-normal tracking-normal text-ink-muted">From the person who planned this trip</footer>
                </blockquote>
              </ReadMore>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-5 pt-2 md:grid-cols-4">
                {facts.map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="text-[0.9375rem] text-ink-muted">{k}</dt>
                    <dd className="mt-0.5 text-base font-semibold leading-snug text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
            </Section>

            <section id="photos" aria-label="Photos" className="min-w-0 scroll-mt-[124px]">
              <TripPhotos photos={photos} title={trip.name} />
            </section>

            <Section id="experiences" title="What you’ll remember">
              <ul className={`grid gap-x-8 gap-y-7 ${highlightPhotos ? "sm:grid-cols-3" : ""}`}>
                {highlights.map((e, i) => (
                  <li key={e.name} className={highlightPhotos ? "" : "grid gap-0.5 border-b border-paper-line/70 pb-6 last:border-0 last:pb-0 md:grid-cols-[9.5rem_minmax(0,1fr)] md:gap-6"}>
                    {highlightPhotos ? (
                      <div className="relative mb-4 aspect-[4/3.4] overflow-hidden rounded-[24px] bg-paper-100">
                        <TripPhoto photo={highlightPhotos[i]} sizes="(min-width: 1024px) 270px, (min-width: 640px) 33vw, 100vw" />
                      </div>
                    ) : null}
                    <p className="tnum text-[0.9375rem] leading-7 text-ink-muted">{whenText(e.when)}</p>
                    <div>
                      <h3 className="text-lg font-semibold leading-snug tracking-[-0.01em] text-ink lg:text-xl">{e.name}</h3>
                      <p className="mt-1 text-base leading-snug text-ink-soft">{e.line}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>

            <Section id="itinerary" title="Day by day">
              <ItineraryDays trip={trip} photos={photos} />
            </Section>

            {reviews ? (
              <Section id="reviews" title="From people who went">
                <TripReviews tripSlug={trip.slug} data={reviews} />
              </Section>
            ) : null}

            <Section id="stay" title="What’s included">
              <div className="border-t border-paper-line/70">
                {included.map((g) => (
                  <details key={g.title} className="group border-b border-paper-line/70">
                    <summary className="flex min-h-16 cursor-pointer items-center justify-between gap-4 py-3.5">
                      <span className="min-w-0">
                        <span className="block text-lg font-semibold tracking-[-0.01em] text-ink">{g.title}</span>
                        <span className="block truncate text-base text-ink-muted group-open:hidden">{g.items[0]}{g.items.length > 1 ? `, and ${g.items.length - 1} more` : ""}</span>
                      </span>
                      <HouseIcon name="chevronDown" size={20} className="flex-none text-ink-muted transition-transform duration-base ease-emphasis group-open:rotate-180 motion-reduce:transition-none" />
                    </summary>
                    <ul className="grid gap-2 pb-6 text-base leading-snug text-ink-soft">
                      {g.items.map((it) => (
                        <li key={it} className="grid grid-cols-[20px_minmax(0,1fr)] gap-3">
                          <HouseIcon name={g.muted ? "close" : "check"} size={18} className={`mt-[3px] ${g.muted ? "text-ink-muted" : "text-ok-paper"}`} />
                          {it}
                        </li>
                      ))}
                    </ul>
                  </details>
                ))}
              </div>
            </Section>

            <Section id="faq" title="Questions about this trip">
              <Faq items={trip.faqs} icon="chevron" />
              <Link href="/policies/cancellation/" className="inline-flex min-h-11 items-center justify-self-start text-base font-semibold text-crimson underline-offset-4 hover:underline">
                What you get back if you cancel
              </Link>
            </Section>
          </div>

          <aside className="sticky top-24 hidden self-start lg:block" aria-label="Price and booking">
            <TripPriceCard trip={trip} destination={dest} />
          </aside>
        </div>

        <section aria-labelledby="related-h" className="min-w-0 border-t border-paper-line/70 pt-12 lg:pt-16">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <h2 id="related-h" className="h-section text-ink">
              You might like these too
            </h2>
            <Link href={section.href} className="link-arrow">
              All {section.name.toLowerCase()} <HouseIcon name="arrowRight" size={18} />
            </Link>
          </div>
          <ul className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:mt-9 lg:grid-cols-3 lg:gap-x-8">
            {related.map((t) => (
              <li key={t.slug}>
                <TripCard trip={t} />
              </li>
            ))}
          </ul>
        </section>
      </div>
      </div>

      <MobileBookingBar trip={trip} />
    </div>
  );
}
