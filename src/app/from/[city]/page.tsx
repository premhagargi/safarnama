import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/layout/PageHero";
import { TripCard } from "@/components/trip/TripCard";
import { FirstWord } from "@/components/forms/FirstWord";
import { JsonLd } from "@/components/seo/JsonLd";
import { Faq } from "@/components/ui/Faq";
import { SectionHead } from "@/components/ui/primitives";
import { ORIGINS, getOrigin, originName } from "@/data/origins";
import { allTrips, isOwnWay, tripPath } from "@/data/queries";
import type { FaqItem, OriginCity } from "@/data/types";
import { faqLd, itemListLd, ogCard, pageMetadata } from "@/lib/seo";

/**
 * "Trips from your city" — long-tail landing pages (plan §3, §11):
 * "Weekend trips from Hubballi". One per origin, generated from data.
 */
export const dynamicParams = false;
export function generateStaticParams() {
  return ORIGINS.map((o) => ({ city: o.slug }));
}
const isOrigin = (s: string): s is OriginCity => ORIGINS.some((o) => o.slug === s);
/** The city as people type it into search: most still write Bangalore. */
const searchName = (c: OriginCity) => (c === "bengaluru" ? "Bengaluru (Bangalore)" : originName(c));

function data(city: OriginCity) {
  const withTransit = allTrips().filter((t) => !isOwnWay(t) && t.departures.some((d) => d.origins.some((o) => o.city === city)));
  const ownWay = allTrips().filter(isOwnWay);
  const pickups = [
    ...new Set(withTransit.flatMap((t) => t.departures.flatMap((d) => d.origins.filter((o) => o.city === city).map((o) => o.pickup)))),
  ];
  return { withTransit, ownWay, pickups };
}

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const c = (await params).city;
  if (!isOrigin(c)) return {};
  const name = originName(c);
  const { withTransit } = data(c);
  const places = withTransit.map((t) => t.name.split(":")[0]).slice(0, 4).join(", ");
  return pageMetadata({
    title: `Group trips from ${searchName(c)}`,
    description: withTransit.length
      ? `Small-group trips with dates from ${name}: ${places}. See the dates and the price from ${name} for each one.`
      : `Small-group trips from ${name} are coming. See trips you can join from nearby cities, and get first word when one opens.`,
    path: `/from/${c}/`,
    image: ogCard(`/from/${c}/`),
    imageAlt: `Small-group trips from ${name} with One X Destiny`,
  });
}

export default async function FromCityPage({ params }: { params: Promise<{ city: string }> }) {
  const c = (await params).city;
  if (!isOrigin(c)) notFound();
  const origin = getOrigin(c);
  const { withTransit, ownWay, pickups } = data(c);
  const faqs: FaqItem[] = [
    {
      q: `Where do trips from ${origin.name} pick up?`,
      a: pickups.length
        ? `Current pickup points: ${pickups.join("; ")}. The exact point and time are on each trip’s itinerary and in your WhatsApp confirmation.`
        : `There are no departures from ${origin.name} right now. When one opens, its pickup point will be listed here and on the trip page.`,
    },
    {
      q: `What if not enough people book from ${origin.name}?`,
      a: `Each city has a minimum. Seven days before departure, an under-minimum city is either moved onto another city’s transit at our cost or cancelled with a full refund. You always see where a departure stands.`,
    },
    {
      q: "Can I join from a different city?",
      a: "Yes. Pick any city a trip leaves from, or choose a Vacation where you make your own way.",
    },
  ];
  return (
    <>
      <PageHero
        crumbs={[{ name: `Trips from ${origin.name}`, href: `/from/${c}/` }]}
        label={`Leaving from ${origin.name}`}
        title={
          <>
            Trips from {origin.name}, <em className="font-normal italic text-champagne">sorted for you.</em>
          </>
        }
        intro={origin.intro}
        aside={
          <nav aria-label="Other departure cities" className="grid gap-3 border-t border-night-line pt-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <p className="t-meta text-ivory-muted">Other cities</p>
            <ul className="flex flex-wrap gap-2">
              {ORIGINS.filter((o) => o.slug !== c).map((o) => (
                <li key={o.slug}>
                  <Link href={`/from/${o.slug}/`} className="chip text-ivory hover:border-champagne">
                    {o.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        }
      />

      <section className="surface-paper section relative">
        <div className="wrap grid gap-12">
          <SectionHead
            label={`${withTransit.length} with transit from ${origin.name}`}
            title={withTransit.length ? <>We pick you up in {origin.name}</> : <>Nothing leaves from {origin.name} yet</>}
            intro={
              withTransit.length
                ? undefined
                : `The nearest city with departures is ${originName(origin.fallback)}. New departure cities open once a date is confirmed.`
            }
          />
          {withTransit.length ? (
            <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {withTransit.map((t) => (
                <li key={t.slug}>
                  <TripCard trip={t} origin={c} />
                </li>
              ))}
            </ul>
          ) : (
            <Link href={`/from/${origin.fallback}/`} className="btn btn-primary-paper justify-self-start">
              See trips from {originName(origin.fallback)}
            </Link>
          )}
        </div>
      </section>

      <section className="surface-paper section border-t border-paper-line">
        <div className="wrap grid gap-12">
          <SectionHead label="Make your own way" title={<>Vacations you can join from anywhere</>} intro="These stays don’t include transit — drive, fly or take the train, and meet us at check-in." />
          <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {ownWay.map((t) => (
              <li key={t.slug}>
                <TripCard trip={t} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="surface-paper section border-t border-paper-line">
        <div className="wrap grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <SectionHead label="Questions" title={<>Leaving from {origin.name}</>} />
          <Faq items={faqs} />
        </div>
      </section>

      {!withTransit.length ? <FirstWord id="first-word-city" title={<>Be first when {origin.name} opens.</>} /> : null}

      <JsonLd data={[faqLd(faqs), itemListLd(`Trips from ${origin.name}`, withTransit.map((t) => ({ name: t.name, url: tripPath(t) })))]} />
    </>
  );
}
