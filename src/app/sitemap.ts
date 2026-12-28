import type { MetadataRoute } from "next";
import { allTrips, destinationsWithTrips, tripPath } from "@/data/queries";
import { ORIGINS } from "@/data/origins";
import { STORIES } from "@/data/stories";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-static";

/**
 * Every public page. Trip pages carry their public half only, so they're
 * safe to list. While INDEXABLE is false, robots.txt disallows crawling and
 * every page is noindex, so this list exists for review only.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  // No lastModified until there are real content dates: "now" on every URL tells search engines nothing.
  const page = (path: string) => ({ url: absoluteUrl(path) });
  return [
    page("/"),
    page("/tours/"),
    page("/vacations/"),
    ...allTrips().map((t) => page(tripPath(t))),
    page("/destinations/"),
    ...destinationsWithTrips().map((d) => page(`/destinations/${d.slug}/`)),
    ...ORIGINS.map((o) => page(`/from/${o.slug}/`)),
    page("/club/"),
    page("/stories/"),
    // Draft stories are noindex until real reporting replaces them.
    ...STORIES.filter((s) => !s.provisional).map((s) => page(`/stories/${s.slug}/`)),
    page("/about/"),
    page("/journey/"),
    page("/help/"),
    page("/scouts/"),
    page("/partners/"),
    page("/policies/cancellation/"),
    page("/privacy/"),
    page("/terms/"),
  ];
}
