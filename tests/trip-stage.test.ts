import { describe, expect, it } from "vitest";
import { getTrip } from "@/data/queries";
import { clock12, tripView, type StageBooking, type TripDocs } from "@/lib/trip-stage";

const booking = (over: Partial<StageBooking> = {}): StageBooking => ({
  status: "CONFIRMED", travellers: 2, totalAmount: 100000, paidAmount: 100000, refundedAmount: 0, pendingRefundAmount: 0,
  confirmedAt: "2026-12-23T10:00:00Z", createdAt: "2026-12-23T09:00:00Z", expiresAt: null, names: ["Rohan Shah", "Asha Rao"], ...over,
});
const view = (slug: string, dep: string, origin: string, now: string, over: Partial<StageBooking> = {}, docs: TripDocs | null = null) => {
  const trip = getTrip(slug);
  return tripView({ booking: booking(over), trip, departure: trip.departures.find((d) => d.id === dep), origin, docs, now: new Date(now) });
};
const docs = (people: TripDocs["people"]): TripDocs => ({ url: "/documents/x", travellers: 2, fromGuest: 0, sent: 0, passport: true, visa: true, people });
const jaisalmer = (now: string, over: Partial<StageBooking> = {}) => view("jaisalmer-desert-nights", "jsm-2027-02-12", "mumbai", now, over);
const dubai = (people: TripDocs["people"], now = "2026-12-23T12:00:00Z") => view("dubai-skylines-and-desert-dunes", "dxb-2027-02-10", "mumbai", now, {}, docs(people));

describe("Trip stage", () => {
  it("is all set when nothing is needed, and counts to the day you set off", () => {
    const v = jaisalmer("2026-12-23T12:00:00Z");
    expect(v).toMatchObject({ stage: "set", tone: "sage", eyebrow: "Jaisalmer in 50 days", title: "You’re all set for Jaisalmer." });
    expect(v.steps.at(-1)).toMatchObject({ title: "Set off from Mumbai T2", detail: "Thu 11 Feb, 2:15 pm" });
  });
  it("names the one document that is missing", () => {
    const v = dubai([{ doc: "CHECKED", visa: "SUBMITTED" }, { doc: "NONE", visa: "NOT_STARTED" }]);
    expect(v).toMatchObject({ stage: "act", tone: "rose", title: "Asha’s passport is the last thing we need." });
    expect(v.lead).toContain("20 Jan");
    expect(dubai([{ doc: "NONE", visa: "NOT_STARTED" }, { doc: "NONE", visa: "NOT_STARTED" }]).title).toBe("We need both passports.");
    expect(dubai([{ doc: "CHECKED", visa: "APPLIED" }, { doc: "REJECTED", visa: "NOT_STARTED" }]).title).toBe("Asha’s passport needs sending again.");
  });
  it("says the work is ours once everything is in, and never mentions a flight", () => {
    const v = dubai([{ doc: "CHECKED", visa: "APPLIED" }, { doc: "SUBMITTED", visa: "SUBMITTED" }]);
    expect(v).toMatchObject({ stage: "set", title: "We have all we need from you." });
    expect(JSON.stringify(v)).not.toMatch(/flight/i);
  });
  it("tells you when you leave, the day before and on the day", () => {
    expect(jaisalmer("2027-02-10T12:00:00Z").title).toBe("You leave tomorrow at 2:15 pm.");
    expect(jaisalmer("2027-02-11T04:00:00Z").title).toBe("You leave today at 2:15 pm.");
    expect(jaisalmer("2027-02-11T12:00:00Z").title).toBe("You’re on your way to Jaisalmer.");
  });
  it("follows the day's plan in the place's own time", () => {
    const v = jaisalmer("2027-02-14T23:40:00Z"); // 05:10 on 15 Feb in India
    expect(v).toMatchObject({ stage: "travel", tone: "night", eyebrow: "Day 4 of 6", title: "The Sam Dunes, Early in 20 minutes.", day: 4, next: 0, now: null });
    const d = view("dubai-skylines-and-desert-dunes", "dxb-2027-02-10", "mumbai", "2027-02-09T20:30:00Z", {}); // 00:30 in Dubai
    expect(d).toMatchObject({ stage: "travel", day: 1 });
  });
  it("covers unpaid, balance, cancelled, refunded and finished trips", () => {
    expect(jaisalmer("2026-12-23T12:00:00Z", { status: "PENDING", paidAmount: 0 })).toMatchObject({ stage: "pay", lead: "₹1,00,000 for 2, taxes included. We’re holding them until 25 Dec, 2:30 pm." });
    expect(jaisalmer("2026-12-23T12:00:00Z", { paidAmount: 40000 }).lead).toBe("₹60,000 is due by 22 Jan.");
    expect(jaisalmer("2026-12-23T12:00:00Z", { status: "REFUND_PENDING", pendingRefundAmount: 97500 }).lead).toContain("₹97,500 is on its way");
    expect(jaisalmer("2026-12-23T12:00:00Z", { status: "CANCELLED", paidAmount: 0 }).lead).toContain("nothing to refund");
    expect(jaisalmer("2027-02-20T12:00:00Z")).toMatchObject({ stage: "done", title: "Jaisalmer, done." });
  });
  it("writes the clock the way people say it", () => {
    expect([clock12("00:30"), clock12("12:00"), clock12("12:30"), clock12("17:00")]).toEqual(["12:30 am", "noon", "12:30 pm", "5 pm"]);
  });
});
