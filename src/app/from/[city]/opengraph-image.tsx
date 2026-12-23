import { notFound } from "next/navigation";
import { ORIGINS, originName } from "@/data/origins";
import type { OriginCity } from "@/data/types";
import { OG_CONTENT_TYPE, OG_SIZE, renderCard } from "@/lib/og/card";
import { originCard } from "@/lib/og/cards";

const isOrigin = (s: string): s is OriginCity => ORIGINS.some((o) => o.slug === s);

export async function generateImageMetadata({ params }: { params: Promise<{ city: string }> | { city: string } }) {
  const { city } = await params;
  const alt = isOrigin(city) ? `Small-group trips from ${originName(city)} with One X Destiny` : "One X Destiny";
  return [{ id: "card", alt, size: OG_SIZE, contentType: OG_CONTENT_TYPE }];
}

export default async function Image({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  if (!isOrigin(city)) notFound();
  return renderCard(originCard(city));
}
