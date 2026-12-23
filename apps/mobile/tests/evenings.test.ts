import { describe, expect, it } from "vitest";
import { evenings, type Going } from "~/features/notify/evenings";

const day = (d: number, time: string, title: string) => ({ day: d, title: "", rows: [{ time, title, kind: "experience" as const }] });
const trip = (destination: string): Going => ({ number: "OXD-1", trip: { destination, itinerary: [day(1, "12:30", "Lunch"), day(2, "06:00", "Sunrise on the dunes"), day(3, "08:30", "Breakfast")] }, departure: { start: "2027-02-12" } });

describe("each evening of a trip", () => {
  it("speaks the evening before each day but the first, on the trip's own clock", () => {
    const list = evenings([trip("jaisalmer")], new Date("2027-02-10T00:00:00Z"));
    expect(list.map((l) => l.at.toISOString())).toEqual(["2027-02-12T14:30:00.000Z", "2027-02-13T14:30:00.000Z"]);
    expect(`${list[0]?.title} ${list[0]?.body}`).toMatch(/6 am/);
    expect(`${list[0]?.title} ${list[0]?.body}`).toMatch(/Sunrise on the dunes/);
    expect(evenings([trip("singapore")], new Date("2027-02-10T00:00:00Z"))[0]?.at.toISOString()).toBe("2027-02-12T12:00:00.000Z");
  });
  it("leaves out what has passed and trips still far off", () => {
    expect(evenings([trip("jaisalmer")], new Date("2027-02-12T15:00:00Z"))).toHaveLength(1);
    expect(evenings([trip("jaisalmer")], new Date("2026-12-24T00:00:00Z"))).toHaveLength(0);
  });
});
