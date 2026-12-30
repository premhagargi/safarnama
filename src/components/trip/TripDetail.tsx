import Link from "next/link";
import { Suspense } from "react";
import { CountStep } from "@/components/analytics/CountStep";
import { flightsExcluded } from "@/lib/flights";
import { Reveal } from "@/components/scroll/primitives";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { Faq } from "@/components/ui/Faq";
import { Icon } from "@/components/ui/Icon";
import { TripCard } from "./TripCard";
import { TripGallery } from "./TripGallery";
import { PlaceName } from "./PlaceName";
import { TripPhoto } from "./TripPhoto";
import { TripRatingLink } from "./TripRating";
import { TripReviews } from "./TripReviews";
import { ItineraryDays } from "./Itinerary";
import { MobileBookingBar, ReadMore, StartsFrom, TripDates, TripPriceCard } from "./TripInteractive";
import { TripShareButton } from "./TripShareButton";
import { TripFavouriteButton } from "./TripFavouriteButton";
import { getDestination } from "@/data/destinations";
import { photosFor, photosForHighlights } from "@/data/media";
import { relatedTripsFor, tripPath } from "@/data/queries";
import type { Trip } from "@/data/types";
import { tripReviews } from "@/lib/reviews/public";
import { tripLd } from "@/lib/seo";
import { AGE_LINE, INSURANCE_LINE, VISA_REFUSAL, isAbroadDestination, visaFor } from "@/lib/trip-rules";

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Each part in its own <Suspense>, so a phone wakes the page one part at a time, and first the one that's tapped. */
function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Suspense>
        <Reveal>
          <h2 id={`${id}-h`} data-reveal-item data-split className="t-heading-l text-ink">
            {title}
          </h2>
        </Reveal>
        {children}
      </Suspense>
    </section>
  );
}

export async function TripDetail({ trip }: { trip: Trip }) {
  const reviews = await tripReviews(trip.slug);
  const dest = getDestination(trip.destination);
  const photos = photosFor(trip.destination, dest.city);
  const section =
    trip.type === "tour"
      ? { name: "Tours", href: "/tours/" }
      : { name: "Vacations", href: "/vacations/" };
  const related = relatedTripsFor(trip, 4);
  const [lead, ...more] = trip.why;
  const highlights = trip.experiences.slice(0, 3);
  // Pictures only when each highlight has one that shows it; otherwise the cards carry their one-line story.
  const highlightPhotos = photosForHighlights(highlights, photos);
  const tags = [`${trip.pace} pace`, trip.groupSize, ...trip.bestFor.split(",").map((t) => capitalise(t.trim()))];

  const included: { title: string; items: string[]; text: string; muted?: boolean }[] = [
    {
      title: "Stay",
      items: [trip.stay.type, trip.stay.name, trip.stay.room, `Check-in ${trip.stay.checkIn.replace(" · ", ", ")}`, `Check-out ${trip.stay.checkOut.replace(" · ", ", ")}`],
      text: "",
    },
    { title: "Meals", items: trip.food.detail, text: [`${trip.food.summary}.`, ...trip.food.detail].join(" ") },
    { title: "Included", items: trip.included, text: "" },
    { title: "Not included", items: trip.excluded, text: "", muted: true },
  ];

  // The rules a guest should know before paying, from one place (src/lib/trip-rules.ts).
  const visa = visaFor(trip.destination);
  const beforeYouBook: { title: string; text: string }[] = [
    { title: "Who it’s for", text: `${AGE_LINE} ${trip.pace} pace.` },
    { title: "Travelling solo", text: "Choose “Pair me” to share a twin room with another solo traveller of the same gender, or take a room to yourself for the single supplement." },
    {
      title: "Insurance",
      text: isAbroadDestination(trip.destination) ? `${INSURANCE_LINE} You confirm it at checkout.` : "Recommended, with medical cover. Not included in the price.",
    },
    ...(visa ? [{ title: "Visa", text: `${visa.line} ${VISA_REFUSAL}` }] : []),
  ];

  const facts: [string, React.ReactNode][] = [
    ["Duration", `${trip.days} days · ${trip.nights} nights`],
    [flightsExcluded(trip) ? "Group flies from" : "Starts from", <StartsFrom key="from" trip={trip} />],
    ["Trip type", trip.type === "tour" ? "Curated tour" : "Private vacation"],
  ];

  return (
    <div className="relative">
      <JsonLd data={tripLd(trip, dest)} />
      <CountStep step="view" trip={trip.slug} />

      <div className="surface-paper overflow-x-clip">
        <div className="lg:mx-auto lg:w-full lg:max-w-[1200px] lg:px-6 lg:pt-6">
          <div className="px-5 py-3 lg:px-0 lg:pt-0">
            <Breadcrumbs items={[section, { name: dest.city, href: tripPath(trip) }]} tone="paper" />
          </div>

          <Suspense>
            <TripGallery
              photos={photos}
              title={trip.name}
              moveId={trip.slug}
              mobileControls={
                <>
                  <Link
                    href={section.href}
                    data-back
                    aria-label="Back"
                    className="grid h-10 w-10 place-items-center rounded-full bg-night-900/75 text-ivory backdrop-blur-xs transition-transform active:scale-95"
                  >
                    <Icon name="arrow" size={18} className="rotate-180" />
                  </Link>
                  <div className="flex items-center gap-2">
                    <TripFavouriteButton tripSlug={trip.slug} tripName={trip.name} variant="circle" />
                    <TripShareButton trip={trip} destination={dest} variant="circle" />
                  </div>
                </>
              }
            />
          </Suspense>

          {/* One column on mobile, content plus booking card on desktop */}
          <div className="grid grid-cols-[minmax(0,1fr)] gap-12 px-5 pb-12 pt-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-16 lg:px-0 lg:pb-20 lg:pt-12">
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-12 lg:gap-20">
              <header className="grid min-w-0 gap-5">
                <div className="grid gap-2">
                  <p className="t-meta text-ink-muted">
                    {dest.city}, {dest.region}
                  </p>
                  <h1 className="t-display-m text-ink lg:text-[4rem] lg:font-extrabold lg:leading-[1.04]"><PlaceName title={trip.name} moveId={trip.slug} /></h1>
                  {reviews && <TripRatingLink average={reviews.average} count={reviews.count} />}
                </div>

                <dl className="grid grid-cols-2 border-y border-paper-line sm:grid-cols-3">
                  {facts.map(([label, value]) => (
                    <div key={label} className="min-w-0 border-l border-paper-line px-4 py-4 first:border-l-0 first:pl-0 last:hidden sm:px-5 sm:py-5 sm:last:block">
                      <dt className="t-meta text-ink-muted">{label}</dt>
                      <dd className="mt-1.5 text-[1.0625rem] font-bold text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>

                <p className="measure t-body-l text-ink-soft">{trip.subline}</p>

                <ul className="flex flex-wrap gap-2.5">
                  {tags.map((tag) => (
                    <li key={tag} className="rounded-full border border-paper-line px-4 py-1.5 t-body-sm font-semibold text-ink">
                      {tag}
                    </li>
                  ))}
                </ul>
              </header>

              <Section id="dates" title="Dates">
                <TripDates trip={trip} />
              </Section>

              <Section id="overview" title="The trip">
                <ReadMore lead={<p className="measure">{lead}</p>}>
                  {more.map((p) => (
                    <p key={p} className="measure">
                      {p}
                    </p>
                  ))}
                  <blockquote className="measure border-l-2 border-crimson pl-5 font-[family-name:var(--font-display)] text-[1.35rem] italic leading-snug text-ink">
                    “{trip.curatorNote}”<footer className="t-meta mt-2 not-italic text-ink-muted">Curator’s note</footer>
                  </blockquote>
                </ReadMore>
              </Section>

              <Section id="experiences" title="Highlights">
                <ul className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0">
                  {highlights.map((e, i) => (
                    <li key={e.name} className="w-[72%] flex-none snap-start overflow-hidden rounded-3xl border border-paper-line bg-paper-0 sm:w-auto">
                      {highlightPhotos ? (
                        <div className="relative aspect-[2.15/1] bg-paper-100">
                          <TripPhoto
                            photo={highlightPhotos[i]}
                            sizes="(min-width: 1024px) 250px, (min-width: 640px) 33vw, 100vw"
                          />
                        </div>
                      ) : null}
                      <div className={`grid gap-0.5 ${highlightPhotos ? "p-3.5" : "gap-1.5 p-5"}`}>
                        <p className="tnum text-[0.8125rem] font-semibold text-ink-muted">{e.when}</p>
                        <h3 className="t-body font-bold text-ink">{e.name}</h3>
                        {highlightPhotos ? null : <p className="t-body-sm text-ink-soft">{e.line}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              </Section>

              <Section id="itinerary" title="Day by day">
                <ItineraryDays trip={trip} photos={photos} />
              </Section>

              {reviews && (
                <Section id="reviews" title="From our guests">
                  <TripReviews tripSlug={trip.slug} data={reviews} />
                </Section>
              )}

              <div className="grid gap-12">
                <details id="stay" className="group border-y border-paper-line">
                  <summary className="flex cursor-pointer items-center justify-between gap-4 py-4">
                    <span className="grid gap-1">
                      <h2 className="t-heading-l text-ink">What’s included</h2>
                      <span className="t-body-sm text-ink-muted">
                        {trip.included.length} inclusions · stay · meals
                      </span>
                    </span>
                    <span className="grid h-11 w-11 flex-none place-items-center rounded-full border border-paper-line">
                      <Icon name="chevron" size={16} className="transition-transform group-open:rotate-180" />
                    </span>
                  </summary>
                  <div className="grid gap-x-9 pb-6 md:grid-cols-2">
                    {included.map((g) => (
                      <div key={g.title} className="flex gap-3.5 border-t border-paper-line py-4">
                        <span
                          className={`tnum grid h-9 w-9 flex-none place-items-center rounded-full border border-paper-line t-body-sm font-bold ${
                            g.muted ? "text-ink-muted" : "bg-paper-100 text-ink"
                          }`}
                        >
                          {g.items.length}
                        </span>
                        <div className="grid min-w-0 content-start gap-1">
                          <h3 className="t-body font-bold text-ink">{g.title}</h3>
                          <p className="t-body-sm leading-relaxed text-ink-muted">{g.text || g.items.join(" · ")}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </details>

                <Section id="before-you-book" title="Before you book">
                  <dl className="grid gap-x-9 md:grid-cols-2">
                    {beforeYouBook.map((row) => (
                      <div key={row.title} className="grid content-start gap-1 border-t border-paper-line py-4">
                        <dt className="t-body font-bold text-ink">{row.title}</dt>
                        <dd className="t-body-sm leading-relaxed text-ink-muted">{row.text}</dd>
                      </div>
                    ))}
                  </dl>
                </Section>

                <Section id="faq" title="Questions about this trip">
                  <Faq items={trip.faqs} icon="chevron" />
                  <p className="t-body-sm text-ink-muted">
                    Cancellation terms are in plain words on our{" "}
                    <Link href="/policies/cancellation/" className="text-ink underline underline-offset-4">
                      cancellation policy
                    </Link>
                    .
                  </p>
                </Section>
              </div>
            </div>

            <aside className="sticky top-24 hidden self-start lg:block" aria-label="Booking">
              <Suspense>
                <TripPriceCard trip={trip} destination={dest} />
              </Suspense>
            </aside>
          </div>
        </div>

        <section className="border-t border-paper-line pb-24 pt-16 lg:py-20" aria-labelledby="related-h">
          <div className="mx-auto grid w-full min-w-0 max-w-[1200px] grid-cols-[minmax(0,1fr)] gap-10 px-3 sm:px-8 lg:px-6">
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
                <Suspense>
                  {related.map((t) => (
                    <div role="listitem" key={t.slug}>
                      <TripCard trip={t} />
                    </div>
                  ))}
                </Suspense>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Mobile thumb-zone bar + smooth bottom sheet drawer */}
      <Suspense>
        <MobileBookingBar trip={trip} />
      </Suspense>
    </div>
  );
}
