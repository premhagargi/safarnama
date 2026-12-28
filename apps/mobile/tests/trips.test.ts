import { describe, expect, it } from "vitest";
import { catalogue } from "@/data/catalogue";
import { clock, blocksOf, hoursOf } from "~/lib/plan";
import { photoUrl } from "~/lib/photos";
import { leaveText, monthName, monthsFrom, nextOffer, offersFrom, openCities, openDates, packageSlug, relatedTo, splitName, todayInIndia } from "~/lib/trips";

const { trips } = catalogue();
const TODAY = "2026-12-24";

describe("trips a guest can still book", () => {
  it("puts the fewest days of leave first, one row a trip", () => {
    const offers = offersFrom(trips, "mumbai", {}, undefined, TODAY);
    expect(offers.length).toBeGreaterThan(3);
    expect(new Set(offers.map((o) => o.trip.slug)).size).toBe(offers.length);
    const leave = offers.map((o) => o.leave);
    expect(leave).toEqual([...leave].sort((a, b) => a - b));
  });

  it("drops a date the moment its last seat goes, and takes the live price", () => {
    const [first] = offersFrom(trips, "mumbai", {}, undefined, TODAY);
    const slug = packageSlug(first!.trip.slug, first!.departure.id, first!.row.city);
    const sold = openDates(first!.trip, "mumbai", { [slug]: { priceFrom: 1000, seatsLeft: 0 } }, TODAY).find((d) => d.slug === slug)!;
    expect(sold.full).toBe(true);
    expect(sold.price).toBe(1000);
    const left = offersFrom(trips, "mumbai", { [slug]: { priceFrom: 1000, seatsLeft: 0 } }, undefined, TODAY);
    expect(left.some((o) => o.slug === slug)).toBe(false);
  });

  it("never offers a trip that starts today or earlier", () => {
    const start = trips[0]!.departures[0]!.start;
    expect(openDates(trips[0]!, "mumbai", {}, start).some((d) => d.departure.start <= start)).toBe(false);
  });

  it("keeps the filters to what they say", () => {
    const [month] = monthsFrom(trips, "delhi", {}, TODAY);
    const picked = offersFrom(trips, "delhi", {}, { month: month!, where: "india" }, TODAY);
    for (const o of picked) expect(o.departure.start.startsWith(month!)).toBe(true);
    const abroad = offersFrom(trips, "delhi", {}, { month: null, where: "abroad" }, TODAY).map((o) => o.trip.slug);
    const india = offersFrom(trips, "delhi", {}, { month: null, where: "india" }, TODAY).map((o) => o.trip.slug);
    expect(abroad.filter((s) => india.includes(s))).toEqual([]);
  });
});

describe("words", () => {
  it("splits a trip's name and says leave the way people do", () => {
    expect(splitName("Jaisalmer: Desert Nights")).toEqual({ place: "Jaisalmer", tagline: "Desert Nights" });
    expect(leaveText(0)).toBe("No leave needed");
    expect(leaveText(1)).toBe("1 day of leave");
  });
  it("uses India's date, wherever the phone is", () => {
    expect(todayInIndia(new Date("2026-12-23T18:29:00Z"))).toBe("2026-12-23");
    expect(todayInIndia(new Date("2026-12-23T18:31:00Z"))).toBe("2026-12-24");
  });
  it("names the year only when it could be mistaken", () => {
    expect(monthName("2027-01", TODAY)).toBe("January");
    expect(monthName("2027-12", TODAY)).toBe("December 2027");
  });
  it("reads the clock out loud", () => {
    expect([clock("00:30"), clock("12:00"), clock("17:25"), clock("09:00")]).toEqual(["12:30 am", "noon", "5:25 pm", "9 am"]);
    expect([hoursOf("4h"), hoursOf("45m"), hoursOf("all day")]).toEqual([4, 0.75, null]);
  });
});

it("draws every day of every trip inside its 24 hours", () => {
  for (const t of trips)
    for (const day of t.itinerary)
      for (const b of blocksOf(day)) {
        expect(b.from).toBeGreaterThanOrEqual(0);
        expect(b.to).toBeGreaterThan(b.from);
        expect(b.to).toBeLessThanOrEqual(24.5);
      }
});

it("asks for the smallest photo that is still sharp", () => {
  const own = { src: "/media/kutch/hero.jpg", widths: [640, 1280, 2000] };
  expect(photoUrl(own, 390, 1)).toMatch(/hero-640\.webp$/);
  expect(photoUrl(own, 390, 3)).toMatch(/hero-1280\.webp$/);
  expect(photoUrl(own, 3000)).toMatch(/hero-2000\.webp$/);
  const hosted = photoUrl({ src: "https://images.unsplash.com/photo-1?auto=format&fit=crop&w=1600&q=80", widths: [] }, 96, 3);
  expect(hosted).toBe("https://images.unsplash.com/photo-1?fit=crop&q=80&fm=webp&w=320");
});

describe("the next date, from wherever the trip leaves", () => {
  const spiti = trips.find((t) => t.slug === "spiti-high-desert-circuit")!;
  it("uses the guest's own city when the trip leaves from there", () => {
    expect(nextOffer(spiti, "mumbai", {}, TODAY)?.city).toBe("mumbai");
    expect(openCities(spiti, "mumbai", {}, TODAY)[0]).toBe("mumbai");
  });
  it("falls back to another city, and never to one that is sold out", () => {
    const sold = Object.fromEntries(openDates(spiti, "mumbai", {}, TODAY).map((d) => [d.slug, { priceFrom: d.price, seatsLeft: 0 }]));
    const next = nextOffer(spiti, "mumbai", sold, TODAY)!;
    expect(next.city).not.toBe("mumbai");
    expect(next.full).toBe(false);
    expect(openCities(spiti, "mumbai", sold, TODAY)).not.toContain("mumbai");
  });
  it("suggests the same kind of trip first, and never the one on the page", () => {
    const also = relatedTo(spiti, trips, "mumbai", {}, TODAY);
    expect(also.some((o) => o.trip.slug === spiti.slug)).toBe(false);
    const kinds = also.map((o) => o.trip.type);
    expect(kinds.lastIndexOf("tour")).toBeLessThan(kinds.indexOf("vacation"));
  });
});
