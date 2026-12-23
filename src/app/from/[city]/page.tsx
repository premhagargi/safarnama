import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/layout/PageHero";
import { TripCard } from "@/components/trip/TripCard";
import { FirstWord } from "@/components/forms/FirstWord";
import { JsonLd } from "@/components/seo/JsonLd";
import { Faq } from "@/components/ui/Faq";
import { SplitSection } from "@/components/ui/Rows";
import { SectionHead } from "@/components/ui/primitives";
import { SkeletonGate } from "@/components/ui/SkeletonGate";
import { ORIGINS, getOrigin, originName } from "@/data/origins";
import { allTrips, isOwnWay, tripPath } from "@/data/queries";
import type { FaqItem, OriginCity } from "@/data/types";
import { faqLd, itemListLd, pageMetadata } from "@/lib/seo";

/**
 * "Trips from your city" — long-tail landing pages (plan §3, §11):
 * "Weekend trips from Hubballi". One per origin, generated from data.
 */
export const dynamicParams = false;
export function generateStaticParams() {
  return ORIGINS.map((o) => ({ city: o.slug }));
}
const isOrigin = (s: string): s is OriginCity => ORIGINS.some((o) => o.slug === s);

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
    title: `Trips from ${name} — guided Tours and Vacations`,
    description: withTransit.length
      ? `Guided trips leaving from ${name}: ${places}. Fixed dates, transit from ${name}, a Host on the ground and a numbered card from every trip.`
      : `Guided trips leaving from ${name} are coming. See trips you can join from nearby cities, and get first word when one opens.`,
    path: `/from/${c}/`,
    image: `/og/from-${c}.png`,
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
      a: `Each city has a minimum. Seven days before departure, an under-minimum city is either moved onto another city’s transit at our cost or cancelled with a full refund. The number a date needs is on the trip’s page.`,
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
        title={`Trips from ${origin.name}.`}
        intro={origin.intro}
        aside={
          <nav aria-label="Other cities we leave from">
            <ul className="flex flex-wrap gap-2.5">
              {ORIGINS.filter((o) => o.slug !== c).map((o) => (
                <li key={o.slug}>
                  <Link href={`/from/${o.slug}/`} className="inline-flex min-h-11 items-center rounded-full bg-paper-0 px-5 text-base font-semibold text-ink transition-colors hover:bg-white">
                    {o.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        }
      />

      <section className="relative bg-paper-0 py-12 lg:py-20">
        <SkeletonGate variant="trip-listing" />
        <div className="wrap grid gap-7 px-5 md:px-8 lg:gap-10 xl:px-14">
          <SectionHead
            title={withTransit.length ? <>We pick you up in {origin.name}</> : <>Nothing leaves from {origin.name} yet</>}
            intro={
              withTransit.length
                ? undefined
                : `The nearest city with departures is ${originName(origin.fallback)}. New departure cities open once a date is confirmed.`
            }
          />
          {withTransit.length ? (
            <ul className="grid gap-x-8 gap-y-11 sm:grid-cols-2 lg:gap-y-14 xl:grid-cols-3">
              {withTransit.map((t) => (
                <li key={t.slug}>
                  <TripCard trip={t} origin={c} showType={false} />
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

      <section className="bg-paper-0 pb-4 pt-4 lg:pb-8">
        <div className="wrap grid gap-7 px-5 md:px-8 lg:gap-10 xl:px-14">
          <SectionHead title={<>Vacations from anywhere</>} intro="You make your own way there, and we meet you at check-in." />
          <ul className="grid gap-x-8 gap-y-11 sm:grid-cols-2 lg:gap-y-14 xl:grid-cols-3">
            {ownWay.map((t) => (
              <li key={t.slug}>
                <TripCard trip={t} showType={false} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <SplitSection id="leaving" title={`Leaving from ${origin.name}`}>
        <Faq items={faqs} />
      </SplitSection>

      {!withTransit.length ? <FirstWord id="first-word-city" title={<>Be first when {origin.name} opens.</>} /> : null}

      <JsonLd data={[faqLd(faqs), itemListLd(`Trips from ${origin.name}`, withTransit.map((t) => ({ name: t.name, url: tripPath(t) })))]} />
    </>
  );
}
