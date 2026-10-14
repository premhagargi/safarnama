import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Scene } from "@/components/art/Scene";
import { JsonLd } from "@/components/seo/JsonLd";
import { Icon } from "@/components/ui/Icon";
import { destinationsWithTrips, tripsForDestination } from "@/data/queries";
import { itemListLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Destinations — Hyderabad, Hampi, Coorg and more",
  description:
    "Every place ONEX travels to, numbered: Hyderabad, Hampi, Gokarna, Puducherry, Coorg, Kabini and Alappuzha — with Tours and Vacations from Bengaluru and Karnataka.",
  path: "/destinations/",
});

export default function DestinationsPage() {
  const dests = destinationsWithTrips();
  return (
    <>
      <PageHero
        crumbs={[{ name: "Destinations", href: "/destinations/" }]}
        label="The Atlas"
        title={
          <>
            Every place, <em className="font-normal italic text-champagne">numbered.</em>
          </>
        }
        intro="Each destination has a number. It goes on the card you bring home. Here is where we go, and what leaves for each."
      />
      <section className="surface-paper section !pt-10">
        <div className="wrap">
          <ol className="grid border-t border-ink/80">
            {dests.map((d) => {
              const trips = tripsForDestination(d.slug);
              return (
                <li key={d.slug} className="zoom-on-hover group relative border-b border-paper-line">
                  <div className="grid grid-cols-[88px_1fr] items-center gap-5 py-5 sm:grid-cols-[140px_96px_1fr_auto] sm:gap-8 lg:grid-cols-[180px_120px_1fr_1fr_auto]">
                    <Scene destination={d} idSuffix="atlas" scale={1.15} moon={false} decorative className="frame aspect-square w-full sm:aspect-[4/3]" />
                    <span className="hidden font-[family-name:var(--font-mono)] text-[2rem] leading-none text-brass sm:block">{d.number}</span>
                    <div className="grid gap-1">
                      <span className="t-meta text-brass sm:hidden">{d.number}</span>
                      <h2 className="t-heading-l">
                        <Link href={`/destinations/${d.slug}/`} className="after:absolute after:inset-0">
                          {d.city}
                        </Link>
                      </h2>
                      <span className="t-meta text-ink-muted">
                        {d.region} · {d.coordinates}
                      </span>
                    </div>
                    <p className="hidden text-ink-muted lg:block">{d.headline}</p>
                    <span className="col-span-2 flex items-center justify-between gap-4 text-[0.9375rem] sm:col-span-1 sm:justify-end">
                      <span className="text-ink-muted">
                        {trips.length} {trips.length === 1 ? "trip" : "trips"}
                      </span>
                      <Icon name="arrow" size={18} className="transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>
      <JsonLd data={itemListLd("ONEX destinations", dests.map((d) => ({ name: d.city, url: `/destinations/${d.slug}/` })))} />
    </>
  );
}
