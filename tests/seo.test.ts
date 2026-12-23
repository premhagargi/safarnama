import { describe, expect, it } from "vitest";
import { getDestination } from "@/data/destinations";
import { allTrips } from "@/data/queries";
import { tripLd } from "@/lib/seo";
import { tripCard, tripKicker } from "@/lib/og/cards";
import { clip } from "@/lib/og/card";

const SUFFIX = " · One X Destiny".length;

describe("Search titles and descriptions", () => {
  it("gives every trip its own title, short enough to show whole in results", () => {
    const titles = allTrips().map((t) => t.seo.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const t of allTrips()) {
      expect(t.seo.title.length + SUFFIX, t.slug).toBeLessThanOrEqual(68);
      expect(t.seo.description.length, t.slug).toBeGreaterThan(100);
      expect(t.seo.description.length, t.slug).toBeLessThanOrEqual(160);
    }
  });

  it("never says flights are included on a trip that excludes them", () => {
    for (const t of allTrips()) {
      if (!t.excluded.some((x) => /flight/i.test(x))) continue;
      expect(`${t.seo.title} ${t.seo.description}`, t.slug).not.toMatch(/flight/i);
    }
  });
});

describe("Trip structured data", () => {
  it("names the right country for trips abroad", () => {
    const byDest = Object.fromEntries(allTrips().map((t) => [t.destination, t]));
    const country = (slug: string) => {
      const t = byDest[slug];
      const ld = tripLd(t, getDestination(t.destination)) as { subjectOf: { address: { addressCountry: string } } };
      return ld.subjectOf.address.addressCountry;
    };
    expect(country("dubai")).toBe("AE");
    expect(country("singapore")).toBe("SG");
    expect(country("spiti")).toBe("IN");
  });

  it("keeps draft prices out of search", () => {
    for (const t of allTrips().filter((x) => x.provisional)) {
      expect(tripLd(t, getDestination(t.destination))).not.toHaveProperty("offers");
    }
  });
});

describe("Link preview cards", () => {
  it("say what the trip is without a price", () => {
    for (const t of allTrips()) {
      const card = tripCard(t);
      expect(card.kicker).toBe(tripKicker(t));
      expect(`${card.title} ${card.line ?? ""}`).not.toMatch(/₹|rs\.?\s?\d/i);
    }
  });

  it("clips long lines at a word", () => {
    expect(clip("one two three four", 9)).toBe("one two…");
    expect(clip("short", 20)).toBe("short");
  });
});
