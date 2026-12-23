import { notFound } from "next/navigation";
import { getDestination } from "@/data/destinations";
import { destinationsWithTrips } from "@/data/queries";
import { OG_CONTENT_TYPE, OG_SIZE, renderCard } from "@/lib/og/card";
import { destinationCard } from "@/lib/og/cards";

const known = (slug: string) => destinationsWithTrips().some((d) => d.slug === slug);

export async function generateImageMetadata({ params }: { params: Promise<{ city: string }> | { city: string } }) {
  const { city } = await params;
  const alt = known(city) ? `${getDestination(city).city} trips with One X Destiny` : "One X Destiny";
  return [{ id: "card", alt, size: OG_SIZE, contentType: OG_CONTENT_TYPE }];
}

export default async function Image({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  if (!known(city)) notFound();
  return renderCard(destinationCard(city));
}
