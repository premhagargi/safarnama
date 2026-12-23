/**
 * What each page's link preview says. One function per kind of page, so the words on a shared
 * card come from the same data as the page itself.
 */
import { getDestination } from "@/data/destinations";
import { mediaFor, stillFor } from "@/data/media";
import { getOrigin } from "@/data/origins";
import { allTrips, destinationsWithTrips, isOwnWay, tripsForDestination } from "@/data/queries";
import { STORIES } from "@/data/stories";
import type { OriginCity, Trip } from "@/data/types";
import { clip, type CardInput } from "./card";

/** "Small-group tour · 9 days" or "Private vacation · 6 days". */
export function tripKicker(trip: Trip): string {
  return `${trip.type === "tour" ? "Small-group tour" : "Private vacation"} · ${trip.days} days`;
}

export function tripCard(trip: Trip): CardInput {
  return {
    kicker: tripKicker(trip),
    title: trip.name,
    line: clip(trip.subline),
    photo: stillFor(trip.destination, "landscape"),
    tone: mediaFor(trip.destination).tone,
  };
}

export function tripCardAlt(trip: Trip): string {
  const dest = getDestination(trip.destination);
  return `${trip.name}: a ${trip.days}-day One X Destiny ${trip.type === "tour" ? "small-group tour" : "private vacation"} in ${dest.city}`;
}

export function destinationCard(slug: string): CardInput {
  const d = getDestination(slug);
  const n = tripsForDestination(slug).length;
  return {
    kicker: d.region,
    title: d.city,
    line: clip(`${n} ${n === 1 ? "trip" : "trips"} with fixed dates. ${d.headline}`),
    photo: stillFor(slug, "landscape"),
    tone: mediaFor(slug).tone,
  };
}

export function originCard(city: OriginCity): CardInput {
  const o = getOrigin(city);
  const trips = allTrips().filter((t) => !isOwnWay(t) && t.departures.some((d) => d.origins.some((x) => x.city === city)));
  const places = trips.map((t) => getDestination(t.destination).city);
  const lead = trips[0];
  return {
    kicker: `Leaving from ${o.name}`,
    title: `${trips.length} small-group ${trips.length === 1 ? "trip" : "trips"}`,
    line: clip(places.slice(0, 5).join(", ")),
    photo: lead ? stillFor(lead.destination, "landscape") : null,
    tone: lead ? mediaFor(lead.destination).tone : undefined,
  };
}

export function storyCard(slug: string): CardInput | null {
  const s = STORIES.find((x) => x.slug === slug);
  if (!s) return null;
  return {
    kicker: `Story · ${s.readMinutes} min read`,
    title: s.title,
    line: clip(s.dek),
    photo: stillFor(s.destination, "landscape"),
    tone: mediaFor(s.destination).tone,
  };
}

/** The card every other page shares: the site itself. */
export function siteCard(title = "Small-group trips in India and abroad", line?: string): CardInput {
  const lead = destinationsWithTrips().find((d) => d.slug === "spiti") ?? destinationsWithTrips()[0];
  return {
    kicker: "One X Destiny",
    title,
    line: line ?? "Fixed dates, small groups, and the days of leave each trip needs from your city.",
    photo: lead ? stillFor(lead.slug, "landscape") : null,
    tone: lead ? mediaFor(lead.slug).tone : undefined,
  };
}
