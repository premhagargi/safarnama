import { notFound } from "next/navigation";
import { tripsByType } from "@/data/queries";
import { OG_CONTENT_TYPE, OG_SIZE, renderCard } from "@/lib/og/card";
import { tripCard, tripCardAlt } from "@/lib/og/cards";

const find = (slug: string) => tripsByType("vacation").find((t) => t.slug === slug);

export async function generateImageMetadata({ params }: { params: Promise<{ slug: string }> | { slug: string } }) {
  const trip = find((await params).slug);
  return [{ id: "card", alt: trip ? tripCardAlt(trip) : "One X Destiny", size: OG_SIZE, contentType: OG_CONTENT_TYPE }];
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const trip = find((await params).slug);
  if (!trip) notFound();
  return renderCard(tripCard(trip));
}
