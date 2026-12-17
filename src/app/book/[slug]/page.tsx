import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { BookingFlow, type BookableTrip } from "@/components/booking/BookingFlow";
import { BookingPageSkeleton } from "@/components/ui/PageSkeletons";
import { SkeletonGate } from "@/components/ui/SkeletonGate";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { getDestination } from "@/data/destinations";
import { originName } from "@/data/origins";
import { allTrips, isOwnWay, tripPath } from "@/data/queries";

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
          {upcoming.length ? (
            <Suspense fallback={<BookingPageSkeleton />}>
              <BookingFlow trip={bookable} />
            </Suspense>
          ) : (
            <div className="grid max-w-xl justify-items-start gap-4 rounded-3xl border border-paper-line bg-paper-0 p-6 sm:p-8">
              <h2 className="text-[1.25rem] font-semibold text-ink">No dates open for this trip right now</h2>
              <p className="text-ink-muted">
                The last departure has gone. Tell us when you&rsquo;d like to travel and we&rsquo;ll let you know as soon as the next date opens.
              </p>
              <Link href={`/enquire/?trip=${trip.slug}`} className="btn btn-crimson">
                Ask about the next dates
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
