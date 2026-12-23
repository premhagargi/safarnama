import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Scene } from "@/components/art/Scene";
import { JsonLd } from "@/components/seo/JsonLd";
import { SkeletonGate } from "@/components/ui/SkeletonGate";
import { destinationsWithTrips, tripsForDestination } from "@/data/queries";
import { getDestination } from "@/data/destinations";
import type { Destination } from "@/data/types";
import { itemListLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Destinations — India, Dubai, Thailand, Vietnam and more",
  description:
    "Every place One X Destiny travels to, numbered: Spiti Valley, Jaisalmer, Udaipur, Varanasi, the Rann of Kutch and Meghalaya, with Tours and Vacations from Delhi, Mumbai, Bengaluru, Hyderabad and Kolkata.",
  path: "/destinations/",
});

const ABROAD = new Set(["thailand", "dubai", "malaysia", "singapore", "vietnam"]);

function Place({ d, first }: { d: Destination; first: boolean }) {
  const trips = tripsForDestination(d.slug);
  return (
    <Link href={`/destinations/${d.slug}/`} className="group block rounded-[28px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink">
      <Scene
        destination={d}
        priority={first}
        sizes="(min-width: 1280px) 400px, (min-width: 640px) 46vw, 100vw"
        decorative
        className="photo-zoom relative aspect-[4/3.3] w-full overflow-hidden rounded-[28px] bg-paper-100"
      />
      <div className="mt-4 flex items-baseline justify-between gap-4">
        <h3 className="text-2xl font-bold leading-tight tracking-[-0.03em] text-ink transition-colors group-hover:text-crimson">{d.city}</h3>
        <span className="tnum flex-none text-base text-ink-muted">{d.number}</span>
      </div>
      <p className="mt-1 text-base leading-snug text-ink-soft">{d.headline}</p>
      <p className="mt-2 text-base font-semibold text-ink">
        {trips.length} {trips.length === 1 ? "trip" : "trips"}
      </p>
    </Link>
  );
}

export default function DestinationsPage() {
  const dests = destinationsWithTrips();
  const groups = [
    { id: "india", title: "In India", places: dests.filter((d) => !ABROAD.has(d.slug)) },
    { id: "abroad", title: "Outside India", places: dests.filter((d) => ABROAD.has(d.slug)) },
  ].filter((g) => g.places.length);
  return (
    <>
      <PageHero
        crumbs={[{ name: "Destinations", href: "/destinations/" }]}
        title="Every place, numbered."
        intro="Each place has a number, and it goes on the card you bring home."
        art={getDestination("kutch")}
      />
      <div className="surface-paper relative">
        <SkeletonGate variant="destinations-listing" />
        <div className="wrap grid gap-14 px-5 pb-20 pt-10 md:px-8 lg:gap-24 lg:pb-32 lg:pt-16 xl:px-14">
          {groups.map((g, gi) => (
            <section key={g.id} aria-labelledby={`${g.id}-h`} className="grid gap-6 lg:gap-10">
              <h2 id={`${g.id}-h`} className="h-section text-ink">{g.title}</h2>
              <ul className="grid gap-x-8 gap-y-11 sm:grid-cols-2 lg:gap-y-16 xl:grid-cols-3">
                {g.places.map((d, i) => (
                  <li key={d.slug}>
                    <Place d={d} first={gi === 0 && i === 0} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
      <JsonLd data={itemListLd("One X Destiny destinations", dests.map((d) => ({ name: d.city, url: `/destinations/${d.slug}/` })))} />
    </>
  );
}
