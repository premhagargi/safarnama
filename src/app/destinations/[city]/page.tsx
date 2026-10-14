import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/layout/PageHero";
import { TripCard } from "@/components/trip/TripCard";
import { StoryCard } from "@/components/story/StoryCard";
import { JsonLd } from "@/components/seo/JsonLd";
import { SectionHead } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { DESTINATIONS } from "@/data/destinations";
import { STORIES } from "@/data/stories";
import { destinationsWithTrips, tripsForDestination } from "@/data/queries";
import { pageMetadata } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";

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
    title: `${d.city} Tours and Vacations from Bengaluru`,
    description: `${d.headline} ${trips.length} ONEX ${trips.length === 1 ? "trip" : "trips"} to ${d.city}, ${d.region}, with fixed dates and a Host on the ground.`,
    path: `/destinations/${d.slug}/`,
    image: `/og/dest-${d.slug}.png`,
  });
}

export default async function DestinationPage({ params }: { params: Promise<{ city: string }> }) {
  const d = find((await params).city);
  if (!d) notFound();
  const trips = tripsForDestination(d.slug);
  const stories = STORIES.filter((s) => s.destination === d.slug);
  return (
    <>
      <PageHero
        crumbs={[
          { name: "Destinations", href: "/destinations/" },
          { name: d.city, href: `/destinations/${d.slug}/` },
        ]}
        label={`Destination ${d.number} · ${d.coordinates}`}
        title={d.headline}
        intro={d.overview.map((p) => (
          <p key={p} className="mb-4 last:mb-0">
            {p}
          </p>
        ))}
        art={d}
      />
      <section className="surface-paper section">
        <div className="wrap grid gap-12">
          <SectionHead label={`${d.city} · ${trips.length} ${trips.length === 1 ? "trip" : "trips"}`} title={<>Ways to go</>} />
          <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {trips.map((t) => (
              <li key={t.slug}>
                <TripCard trip={t} />
              </li>
            ))}
          </ul>
          <p className="flex items-center gap-2 text-[0.875rem] text-ink-muted">
            <Icon name="lock" size={15} className="text-brass" /> Full prices for every date open on each trip page after saving your details once.
          </p>
        </div>
      </section>
      {stories.length ? (
        <section className="surface-paper section border-t border-paper-line">
          <div className="wrap grid gap-12">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <SectionHead label="Stories" title={<>Read before you go</>} />
              <Link href="/stories/" className="link-arrow">
                All stories <Icon name="arrow" size={16} />
              </Link>
            </div>
            <div className="grid gap-12 md:grid-cols-2">
              {stories.map((s) => (
                <StoryCard key={s.slug} story={s} />
              ))}
            </div>
          </div>
        </section>
      ) : null}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "TouristDestination",
          name: d.city,
          description: d.headline,
          url: absoluteUrl(`/destinations/${d.slug}/`),
          address: { "@type": "PostalAddress", addressRegion: d.region, addressCountry: "IN" },
          geo: {
            "@type": "GeoCoordinates",
            latitude: Number(d.coordinates.split("°")[0]),
            longitude: Number(d.coordinates.split(" ")[2].replace("°", "")),
          },
        }}
      />
    </>
  );
}
