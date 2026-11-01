import type { Metadata } from "next";
import { ScoutHome } from "@/components/scouts/ScoutHome";
import { allTrips } from "@/data/queries";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Scout home", robots: { index: false, follow: false } };

export default function ScoutHomePage() {
  const trips = allTrips().map((t) => ({ slug: t.slug, name: t.name, type: t.type }));
  return <ScoutHome trips={trips} origin={SITE.url} />;
}
