import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { leaveTripsByCity, leaveTripsFrom } from "@/data/leave-trips";
import { getTrip } from "@/data/queries";
import { countWord, dateSpan, firstDayAway, holidayWithin, leaveDays, leavesOn } from "@/lib/leave";

describe("Days of leave", () => {
  it("counts Monday to Friday only", () => {
    expect(leaveDays("2027-01-08", "2027-01-13")).toBe(4); // Fri to Wed
    expect(leaveDays("2027-06-12", "2027-06-20")).toBe(5); // Sat to Sun, nine days away
    expect(leaveDays("2027-01-09", "2027-01-10")).toBe(0);
  });

  it("leaves a national holiday out, and names it", () => {
    expect(leaveDays("2027-01-22", "2027-01-26")).toBe(2); // Republic Day is the Tuesday
    expect(holidayWithin("2027-01-22", "2027-01-26")).toBe("Republic Day");
    expect(holidayWithin("2027-02-10", "2027-02-14")).toBeNull();
  });

  it("does not credit a holiday that falls on a weekend", () => {
    expect(leaveDays("2027-08-13", "2027-08-16")).toBe(2); // 15 Aug 2027 is a Sunday
    expect(holidayWithin("2027-08-13", "2027-08-16")).toBeNull();
  });

  it("returns nothing for dates that make no sense", () => {
    expect(leaveDays("2027-02-10", "2027-02-01")).toBe(0);
    expect(leaveDays("soon", "later")).toBe(0);
  });

  it("writes dates the way people say them", () => {
    expect(dateSpan("2027-01-08", "2027-01-13")).toBe("Fri 8 to Wed 13 Jan");
    expect(dateSpan("2027-02-27", "2027-03-07")).toBe("Sat 27 Feb to Sun 7 Mar");
    expect(dateSpan("2027-01-22", "2027-01-26", false)).toBe("22 to 26 Jan");
    expect(countWord(2)).toBe("Two");
    expect(countWord(14)).toBe("14");
  });
});

describe("Trips by leave", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-23T12:00:00+05:30"));
  });
  afterEach(() => vi.useRealTimers());

  it("puts the trip that costs least leave first, at that city's price and date", () => {
    const [first] = leaveTripsFrom("mumbai");
    expect(first).toMatchObject({ place: "Singapore", leave: 2, days: 5, start: "2027-01-22", price: 64500, holiday: "Republic Day" });
  });

  it("lists each trip once, in order, and only on dates still open from that city", () => {
    for (const [city, trips] of Object.entries(leaveTripsByCity())) {
      expect(trips.length, city).toBeGreaterThan(0);
      expect(new Set(trips.map((t) => t.slug)).size).toBe(trips.length);
      expect(trips.map((t) => t.leave)).toEqual(trips.map((t) => t.leave).toSorted((a, b) => a - b));
      for (const t of trips) {
        const trip = getTrip(t.slug);
        const dep = trip.departures.find((d) => t.href.endsWith(`?dep=${encodeURIComponent(d.id)}`));
        expect(dep, t.href).toBeTruthy();
        expect(dep!.start > "2026-12-23").toBe(true);
        const row = t.ownWay ? dep!.origins[0] : dep!.origins.find((o) => o.city === city);
        expect(row?.pricePerPerson).toBe(t.price);
        expect(["open", "confirmed"]).toContain(row?.status);
      }
    }
  });

});

describe("Setting off the day before", () => {
  it("adds a day of leave when the trip sets off in working hours", () => {
    expect(firstDayAway("2027-02-12", "Day 0 · 14:15")).toBe("2027-02-11");
    expect(firstDayAway("2027-01-22", "Day 0 · 23:45")).toBe("2027-01-22");
    expect(firstDayAway("2027-02-10", "Day 1 · 09:00")).toBe("2027-02-10");
    expect(firstDayAway("2027-02-12", undefined)).toBe("2027-02-12");
  });
});

describe("leavesOn", () => {
  it("names the day before when the trip sets off then", () => {
    expect(leavesOn("2027-02-12", "Day 0 · 14:15")).toBe("Thu 11 Feb");
    expect(leavesOn("2027-01-15", "Day 0 · 21:30")).toBe("Thu 14 Jan evening");
  });
  it("says nothing when they leave on the first date, or there is no transport", () => {
    expect(leavesOn("2027-01-15", "Day 1 · 06:00")).toBeNull();
    expect(leavesOn("2027-01-15", undefined)).toBeNull();
  });
});
