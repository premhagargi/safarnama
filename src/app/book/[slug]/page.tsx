import type { Metadata } from "next";
import { splitReady } from "@/lib/split-pay";
import { isAbroadDestination } from "@/lib/trip-rules";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { BookingFlow, type BookableTrip } from "@/components/booking/BookingFlow";
import { BookingPageSkeleton } from "@/components/ui/PageSkeletons";
import { Scene } from "@/components/art/Scene";
import { getDestination } from "@/data/destinations";
import { originName } from "@/data/origins";
import { allTrips, isOwnWay, tripPath } from "@/data/queries";
import { firstDayAway, leaveDays, leavesOn } from "@/lib/leave";

export const dynamicParams = false;
// Rebuilt hourly so departures drop off the form once they have started.
export const revalidate = 3600;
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
  // A departure that has started can't be booked; dates are India time.
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const upcoming = trip.departures.filter((d) => d.start > today);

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
    abroad: isAbroadDestination(trip.destination),
    splitReady: await splitReady(),
    departures: upcoming.map((d) => ({
      id: d.id,
      start: d.start,
      end: d.end,
      origins: d.origins.map((o) => ({
        city: o.city,
        cityName: originName(o.city),
        pricePerPerson: o.pricePerPerson,
        singleSupplement: o.singleSupplement,
        seatsAvailable: o.seatsAvailable,
        status: o.status,
        pickup: o.pickup,
        leave: leaveDays(firstDayAway(d.start, trip.transit?.[o.city]?.[0]?.depart), d.end),
        leavesOn: leavesOn(d.start, trip.transit?.[o.city]?.[0]?.depart),
      })),
    })),
  };

  const thumb = <Scene destination={dest} decorative priority sizes="84px" className="absolute inset-0 h-full w-full" />;
  const photo = <Scene destination={dest} decorative sizes="380px" className="absolute inset-0 h-full w-full" />;

  return (
    <section className="booking-pages surface-paper pb-20 lg:pb-28 lg:pt-10">
      <div className="wrap relative px-5 md:px-8 xl:px-14">
        {upcoming.length ? (
          <Suspense fallback={<BookingPageSkeleton />}>
            <BookingFlow trip={bookable} tripHref={tripPath(trip)} thumb={thumb} photo={photo} />
          </Suspense>
        ) : (
          <div className="grid max-w-xl justify-items-start gap-4 pt-10">
            <h1 className="text-[clamp(1.75rem,7.8vw,2.75rem)] font-bold leading-[1.08] tracking-[-0.032em] text-ink">No dates open for {trip.name.split(":")[0]} right now.</h1>
            <p className="text-base text-ink-soft lg:text-lg">The last departure has gone. Tell us when you&rsquo;d like to travel, and we&rsquo;ll write as soon as the next date opens.</p>
            <Link href={`/enquire/?trip=${trip.slug}`} className="btn btn-crimson">
              Ask about the next dates
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
