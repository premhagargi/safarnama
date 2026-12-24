import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/catalogue/route";
import { allTrips, priceFrom } from "@/data/queries";

const ask = (headers: Record<string, string> = {}) => GET(new NextRequest("http://localhost/api/catalogue/", { headers }));

describe("GET /api/catalogue", () => {
  it("carries every trip with its dates, prices and at least one photo", async () => {
    const { data } = await (await ask()).json();
    expect(data.trips.map((t: { slug: string }) => t.slug)).toEqual(allTrips().map((t) => t.slug));
    for (const t of data.trips) {
      const source = allTrips().find((x) => x.slug === t.slug)!;
      expect(t.departures).toEqual(source.departures);
      expect(priceFrom(t)).toBe(priceFrom(source));
      expect(t.photos.length).toBeGreaterThan(0);
      expect(t.photos.every((p: { alt: string }) => p.alt.length > 0)).toBe(true);
    }
  });

  it("starts every trip on a photo of its own", async () => {
    const { data } = await (await ask()).json();
    const covers = data.trips.map((t: { photos: { src: string }[] }) => t.photos[0]!.src);
    expect(new Set(covers).size).toBe(covers.length);
  });

  it("answers 304 to an app that already has this version", async () => {
    const etag = (await ask()).headers.get("etag")!;
    expect((await ask({ "if-none-match": etag })).status).toBe(304);
    expect((await ask({ "if-none-match": `W/${etag}` })).status).toBe(304);
    expect((await ask({ "if-none-match": '"old"' })).status).toBe(200);
  });

  it("keeps search and draft notes out of the app", async () => {
    const { data } = await (await ask()).json();
    expect(data.trips[0]).not.toHaveProperty("seo");
    expect(data.trips[0]).not.toHaveProperty("provisional");
  });
});
