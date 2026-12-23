import { describe, expect, it } from "vitest";
import { catalogue } from "@/data/catalogue";
import { find } from "~/features/search/find";
import { offersFrom, openDates, splitName } from "~/lib/trips";

const TODAY = "2026-12-24";
const { trips } = catalogue();
const offers = offersFrom(trips, "delhi", {}, undefined, TODAY);
const look = (q: string) => find(offers, q, (t) => openDates(t, "delhi", {}, TODAY).map((d) => d.departure.start)).map((o) => splitName(o.trip.name).place);

describe("search", () => {
  it("finds a place from its first letters, any case, and with a slip", () => {
    expect(look("spi")).toEqual(["Spiti"]);
    expect(look("SPITI trip")).toEqual(["Spiti"]);
    expect(look("jaislmer")).toContain("Jaisalmer");
    expect(look("vietnm")).toEqual(["Vietnam"]);
  });
  it("knows what people call places", () => {
    expect(look("banaras")).toEqual(["Varanasi"]);
    expect(look("rann of kutch")).toEqual(["Kutch"]);
    expect(look("shillong")).toEqual(["Meghalaya"]);
    expect(look("rajasthan").length).toBeGreaterThan(1);
  });
  it("puts the place itself above trips that only mention it", () => expect(look("dubai")[0]).toBe("Dubai"));
  it("takes a month, and only trips that leave in it", () => {
    const inMarch = offers.filter((o) => openDates(o.trip, "delhi", {}, TODAY).some((d) => d.departure.start.slice(5, 7) === "03")).map((o) => splitName(o.trip.name).place);
    expect(look("march").sort()).toEqual(inMarch.sort());
  });
  it("shows nothing for places we don’t go to, and for nothing typed", () => {
    for (const q of ["", "  ", "paris", "goa", "xyzzy"]) expect(look(q)).toEqual([]);
  });
});
