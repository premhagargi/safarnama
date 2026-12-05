import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TripDetail } from "@/components/trip/TripDetail";
import { getDestination } from "@/data/destinations";
import { tripPath, tripsByType } from "@/data/queries";
import { pageMetadata, tripOgImage } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return tripsByType("tour").map((t) => ({ slug: t.slug }));
}

const find = (slug: string) => tripsByType("tour").find((t) => t.slug === slug);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const trip = find((await params).slug);
  if (!trip) return {};
  const dest = getDestination(trip.destination);
  return {
    ...pageMetadata({
      title: trip.seo.title,
      description: trip.seo.description,
      path: tripPath(trip),
      image: tripOgImage(trip),
    }),
    keywords: [dest.city, `${dest.city} tour`, `${dest.region} tour`, "India tour", "group travel"],
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const trip = find((await params).slug);
  if (!trip) notFound();
  return <TripDetail trip={trip} />;
}
