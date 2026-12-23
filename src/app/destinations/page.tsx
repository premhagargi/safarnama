import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Scene } from "@/components/art/Scene";
import { JsonLd } from "@/components/seo/JsonLd";
import { MaskReveal, Reveal } from "@/components/scroll/primitives";
import { Icon } from "@/components/ui/Icon";
import { destinationsWithTrips, tripsForDestination } from "@/data/queries";
import { getDestination } from "@/data/destinations";
import { itemListLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Destinations — India, Dubai, Thailand, Vietnam and more",
  description:
    "Every place One X Destiny travels to, numbered: Spiti Valley, Jaisalmer, Udaipur, Varanasi, the Rann of Kutch and Meghalaya, with Tours and Vacations from Delhi, Mumbai, Bengaluru, Hyderabad and Kolkata.",
  path: "/destinations/",
});

export default function DestinationsPage() {
  const dests = destinationsWithTrips();
  return (
    <>
      <PageHero
        crumbs={[{ name: "Destinations", href: "/destinations/" }]}
        label="Destinations"
        title={
          <>
            Every place, <em className="font-normal italic text-champagne">numbered.</em>
          </>
        }
        intro="Each destination has a number. It goes on the card you bring home. Here is where we go, and what leaves for each."
        art={getDestination("kutch")}
      />
      <section className="surface-paper section relative !pt-6 lg:!pt-10">
        <div className="wrap">
          <ol>
            {dests.map((d, i) => {
              const trips = tripsForDestination(d.slug);
              return (
                <li key={d.slug} className="border-t border-paper-line py-10 first:border-t-0 lg:py-16">
                  <Link href={`/destinations/${d.slug}/`} className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson focus-visible:ring-offset-4">
                    <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-16">
                      <div className={`lg:col-span-7 ${i % 2 ? "lg:order-2" : ""}`}>
                        <div className="oxd-card oxd-card--interactive group-hover:-translate-y-0.5 group-hover:shadow-[0_18px_36px_-12px_rgb(39_38_45/0.18)]">
                          <div data-move={`photo:${d.slug}`}>
                            <MaskReveal className="oxd-card__media photo-zoom aspect-[16/11] w-full">
                              <Scene destination={d} priority={i === 0} sizes="(min-width:1024px) 58vw, 100vw" video decorative className="absolute inset-0" />
                            </MaskReveal>
                          </div>
                        </div>
                      </div>
                      <Reveal className={`grid content-center gap-4 lg:col-span-5 ${i % 2 ? "lg:order-1" : ""}`}>
                        <span data-reveal-item className="font-[family-name:var(--font-mono)] text-[clamp(2.6rem,5vw,4rem)] leading-none text-brass">
                          {d.number}
                        </span>
                        <h2 data-reveal-item className="t-display-m transition-colors group-hover:text-crimson">
                          <span data-move={`name:${d.slug}`} className="inline-block">{d.city}</span>
                        </h2>
                        <p data-reveal-item className="t-meta text-ink-muted">
                          {d.region} · {d.coordinates}
                        </p>
                        <p data-reveal-item className="measure text-[1.0625rem] leading-relaxed text-ink-muted">
                          {d.headline}
                        </p>
                        <p data-reveal-item className="flex items-center gap-3 text-[0.9375rem] font-semibold">
                          {trips.length} {trips.length === 1 ? "trip" : "trips"}
                          <Icon name="arrow" size={18} className="transition-transform duration-slow group-hover:translate-x-1.5" />
                        </p>
                      </Reveal>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </section>
      <JsonLd data={itemListLd("One X Destiny destinations", dests.map((d) => ({ name: d.city, url: `/destinations/${d.slug}/` })))} />
    </>
  );
}
