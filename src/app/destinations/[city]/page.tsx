import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CoverPhoto } from "@/components/art/CoverPhoto";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { StoryCard } from "@/components/story/StoryCard";
import { TripCard } from "@/components/trip/TripCard";
import { TripPhotos } from "@/components/trip/TripGallery";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { SkeletonGate } from "@/components/ui/SkeletonGate";
import { DESTINATIONS } from "@/data/destinations";
import { photosFor } from "@/data/media";
import { originName } from "@/data/origins";
import { enquiryPlaces, enquiryTrips } from "@/data/options";
import { destinationsWithTrips, originsForTrip, priceFrom, tripsForDestination } from "@/data/queries";
import { STORIES } from "@/data/stories";
import { rupees } from "@/lib/format";
import { destinationOgImage, pageMetadata } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";

/** Places outside India, for the address search engines read. */
const COUNTRY: Record<string, string> = { thailand: "TH", dubai: "AE", malaysia: "MY", singapore: "SG", vietnam: "VN" };

/** "Delhi, Mumbai or Bengaluru" */
const listOr = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}`);

export const dynamicParams = false;
export function generateStaticParams() {
  return destinationsWithTrips().map((d) => ({ city: d.slug }));
}
const find = (s: string) => DESTINATIONS.find((d) => d.slug === s);

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const d = find((await params).city);
  if (!d) return {};
  const trips = tripsForDestination(d.slug);
  return pageMetadata({
    title: `${d.city}, ${d.region} — Tours and Vacations`,
    description: `${d.headline} ${trips.length} One X Destiny ${trips.length === 1 ? "trip" : "trips"} to ${d.city}, ${d.region}, with fixed dates and a Host on the ground.`,
    path: `/destinations/${d.slug}/`,
    image: destinationOgImage(d),
  });
}

export default async function DestinationPage({ params }: { params: Promise<{ city: string }> }) {
  const d = find((await params).city);
  if (!d) notFound();
  const trips = tripsForDestination(d.slug);
  const stories = STORIES.filter((s) => s.destination === d.slug);
  const photos = photosFor(d.slug, d.city);
  const leavesFrom = [...new Set(trips.flatMap((t) => (t.transit === null ? [] : originsForTrip(t))))];

  const all = destinationsWithTrips();
  const idx = all.findIndex((x) => x.slug === d.slug);
  const next = all[(idx + 1) % all.length];

  const lat = Number(d.coordinates.split("°")[0]);
  const lon = Number(d.coordinates.split(" ")[2].replace("°", ""));

  const prices = trips.map((t) => priceFrom(t)).filter((n) => n > 0);
  const [lead, ...more] = d.overview;

  return (
    <div className="surface-paper relative overflow-x-clip">
      <SkeletonGate variant="destination-detail" />

      <header className="trip-cover relative isolate flex h-[100svh] max-h-[1100px] min-h-[540px] flex-col justify-end bg-night-900 text-ivory">
        <CoverPhoto destination={d} />
        <div className="wrap w-full px-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] md:px-8 lg:pb-14 xl:px-14">
          <h1 className="trip-cover__place text-[clamp(2.75rem,14vw,4.25rem)] font-bold leading-[0.98] tracking-[-0.045em] text-ivory lg:text-[clamp(5rem,8.4vw,8rem)] lg:leading-[0.92]">{d.city}</h1>
          <p className="mt-2 max-w-[30ch] text-xl font-semibold leading-snug tracking-[-0.02em] text-ivory lg:mt-4 lg:text-[1.75rem]">{d.headline}</p>
          <div className="mt-6 flex items-center justify-between gap-5 lg:mt-7">
            <p className="leading-tight">
              <span className="tnum block text-2xl font-bold tracking-[-0.02em] lg:text-3xl">{prices.length ? `From ${rupees(Math.min(...prices))}` : d.region}</span>
              <span className="text-sm text-ivory/85">{prices.length ? "per person" : "New dates are being fixed"}</span>
            </p>
            <a href="#trips" className="inline-flex min-h-13 items-center whitespace-nowrap rounded-full bg-crimson px-6 text-base font-semibold text-white transition-colors hover:bg-crimson-deep lg:min-h-14 lg:px-8">
              {trips.length === 1 ? "See the trip" : `See ${trips.length} trips`}
            </a>
          </div>
        </div>
      </header>

      <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-14 px-5 pb-16 pt-10 md:px-8 lg:gap-24 lg:pb-28 lg:pt-8 xl:px-14">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:gap-14">
          <div className="hidden lg:block">
            <Breadcrumbs
              tone="paper"
              items={[
                { name: "Destinations", href: "/destinations/" },
                { name: d.city, href: `/destinations/${d.slug}/` },
              ]}
            />
          </div>
          <div className="grid max-w-[62ch] gap-4">
            <p className="text-xl font-semibold leading-snug tracking-[-0.015em] text-ink lg:text-[1.75rem] lg:leading-[1.25]">{lead}</p>
            {more.map((p) => (
              <p key={p} className="text-base leading-relaxed text-ink-soft lg:text-lg">
                {p}
              </p>
            ))}
          </div>
          <TripPhotos photos={photos} title={d.city} />
        </div>

        <section id="trips" aria-labelledby="ways-h" className="grid scroll-mt-24 gap-6 lg:gap-10">
          <div className="grid gap-1.5">
            <h2 id="ways-h" className="h-section text-ink">
              {trips.length === 1 ? `The trip to ${d.city}` : `Trips to ${d.city}`}
            </h2>
            {leavesFrom.length ? <p className="text-base text-ink-soft lg:text-lg">From {listOr(leavesFrom.map(originName))}.</p> : null}
          </div>
          <ul className={`grid gap-10 lg:gap-12 ${trips.length > 1 ? "sm:grid-cols-2" : ""} ${trips.length > 2 ? "xl:grid-cols-3" : "max-w-[1040px]"}`}>
            {trips.map((t) => (
              <li key={t.slug} className={trips.length === 1 ? "max-w-[520px]" : undefined}>
                <TripCard trip={t} />
              </li>
            ))}
          </ul>
        </section>

        {stories.length ? (
          <section aria-labelledby="read-h" className="grid gap-6 lg:gap-10">
            <div className="flex items-baseline justify-between gap-6">
              <h2 id="read-h" className="h-section text-ink">Read before you go</h2>
              <Link href="/stories/" className="inline-flex min-h-11 flex-none items-center text-base font-semibold text-crimson underline-offset-4 hover:underline">
                All stories
              </Link>
            </div>
            <div className="grid gap-10 md:grid-cols-2 lg:gap-12">
              {stories.map((s) => (
                <StoryCard key={s.slug} story={s} lead={stories.length === 1} />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <section aria-labelledby="dest-enquire-h" className="bg-paper-0">
        <div className="oxd-hill bg-sage-soft">
          <div className="wrap grid items-start gap-8 px-5 py-16 md:px-8 lg:grid-cols-[1fr_minmax(0,540px)] lg:gap-24 lg:py-28 xl:px-14">
            <div className="grid gap-4 lg:sticky lg:top-28">
              <h2 id="dest-enquire-h" className="h-section text-ink">Ask us about {d.city}</h2>
              <p className="max-w-[40ch] text-lg leading-normal text-ink-soft">
                Dates, pace, who it suits, what to pack. Someone who knows the place will write back, usually within a day.
              </p>
            </div>
            <div className="rounded-[28px] bg-paper-0 p-5 sm:p-8">
              <EnquiryForm tone="paper" id="dest-enquiry" defaultInterest={d.slug} trips={enquiryTrips()} places={enquiryPlaces()} />
            </div>
          </div>
        </div>
      </section>

      <div className="wrap px-5 py-14 md:px-8 lg:py-24 xl:px-14">
        <Link href={`/destinations/${next.slug}/`} className="group relative isolate flex h-[300px] items-end overflow-hidden rounded-[28px] bg-night-900 text-ivory focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink lg:h-[380px] lg:rounded-[36px]">
          <CoverPhoto destination={next} later />
          <span className="flex w-full items-end justify-between gap-6 p-6 lg:p-10">
            <span>
              <span className="block text-base text-ivory/85">Next place</span>
              <span className="mt-0.5 block text-4xl font-bold leading-none tracking-[-0.04em] lg:text-6xl">{next.city}</span>
            </span>
            <HouseIcon name="arrowRight" size={28} className="mb-1 flex-none transition-transform duration-base ease-emphasis group-hover:translate-x-1.5 motion-reduce:transition-none" />
          </span>
        </Link>
      </div>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "TouristDestination",
          name: d.city,
          description: d.headline,
          url: absoluteUrl(`/destinations/${d.slug}/`),
          address: { "@type": "PostalAddress", addressRegion: d.region, addressCountry: COUNTRY[d.slug] ?? "IN" },
          geo: { "@type": "GeoCoordinates", latitude: lat, longitude: lon },
        }}
      />
    </div>
  );
}
