import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
