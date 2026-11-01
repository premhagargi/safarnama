import type { Metadata } from "next";
import { ScoutTrail } from "@/components/scouts/ScoutTrail";
import { DESTINATIONS } from "@/data/destinations";
import { thumb } from "@/data/media";

export const metadata: Metadata = { title: "The Scout trail", robots: { index: false, follow: false } };

export default function ScoutTrailPage() {
  const places = DESTINATIONS.map((d) => ({ slug: d.slug, city: d.city, number: d.number, region: d.region, img: thumb(d.slug, "portrait", 640) }));
  return <ScoutTrail places={places} />;
}
