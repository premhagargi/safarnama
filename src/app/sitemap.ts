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
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: "daily" | "weekly" | "monthly" = "weekly") => ({
    url: absoluteUrl(path),
    lastModified: now,
    changeFrequency,
    priority,
  });
  return [
    page("/", 1, "daily"),
    page("/tours/", 0.9, "daily"),
    page("/vacations/", 0.9, "daily"),
    ...allTrips().map((t) => page(tripPath(t), 0.9, "daily")),
    page("/destinations/", 0.7),
    ...destinationsWithTrips().map((d) => page(`/destinations/${d.slug}/`, 0.7)),
    ...ORIGINS.map((o) => page(`/from/${o.slug}/`, 0.8, "daily")),
    page("/gatherings/", 0.8, "weekly"),
    page("/club/", 0.8, "weekly"),
    page("/stories/", 0.6),
    ...STORIES.map((s) => page(`/stories/${s.slug}/`, 0.6, "monthly")),
    page("/about/", 0.5, "monthly"),
    page("/help/", 0.5, "monthly"),
    page("/scouts/", 0.4, "monthly"),
    page("/partners/", 0.4, "monthly"),
    page("/policies/cancellation/", 0.3, "monthly"),
    page("/privacy/", 0.2, "monthly"),
    page("/terms/", 0.2, "monthly"),
  ];
}
