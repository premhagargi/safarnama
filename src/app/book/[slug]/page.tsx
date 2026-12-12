import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BookingFlow, type BookableTrip } from "@/components/booking/BookingFlow";
import { BookingPageSkeleton } from "@/components/ui/PageSkeletons";
import { SkeletonGate } from "@/components/ui/SkeletonGate";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { getDestination } from "@/data/destinations";
import { originName } from "@/data/origins";
import { allTrips, isOwnWay, tripPath } from "@/data/queries";

export const dynamicParams = false;
export function generateStaticParams() {
  return allTrips().map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const t = allTrips().find((x) => x.slug === slug);
  return { title: t ? `Reserve ${t.name}` : "Reserve", robots: { index: false, follow: false } };
}

export default async function BookPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const trip = allTrips().find((t) => t.slug === slug);
  if (!trip) notFound();
  const dest = getDestination(trip.destination);

  // Only what the booking form needs: the browser never receives the itinerary.
  const bookable: BookableTrip = {
    slug: trip.slug,
    name: trip.name,
    type: trip.type,
    destinationCity: dest.city,
    days: trip.days,
    nights: trip.nights,
    own: isOwnWay(trip),
    groupSize: trip.groupSize,
    departures: trip.departures.map((d) => ({
      id: d.id,
      start: d.start,
      end: d.end,
      origins: d.origins.map((o) => ({
        city: o.city,
        cityName: originName(o.city),
        pricePerPerson: o.pricePerPerson,
        seatsAvailable: o.seatsAvailable,
        status: o.status,
        pickup: o.pickup,
      })),
    })),
  };

  return (
    <section className="surface-paper section !pt-10">
      <div className="wrap grid gap-10">
        <div className="grid gap-5">
          <Breadcrumbs tone="paper" items={[{ name: trip.name, href: tripPath(trip) }, { name: "Reserve", href: `/book/${trip.slug}/` }]} />
          <h1 className="t-display-m">Reserve your <em className="font-normal italic">seat.</em></h1>
        </div>
        <div className="relative">
          <SkeletonGate variant="booking" />
          <Suspense fallback={<BookingPageSkeleton />}>
            <BookingFlow trip={bookable} />
          </Suspense>
        </div>
      </div>
    </section>
  );
}
