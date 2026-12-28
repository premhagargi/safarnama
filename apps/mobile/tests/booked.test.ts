import { expect, test, vi } from "vitest";
import { grouped, type Listed } from "~/features/booked/bookings";

vi.mock("~/lib/api", () => ({ api: vi.fn() }));
vi.mock("~/lib/session", () => ({ useGuest: vi.fn() }));

const trip = (name: string, stage: string, start: string) => ({ booking: { bookingNumber: name, cancelledAt: stage === "closed" ? "2026-12-28T10:00:00Z" : null }, view: { stage }, start }) as unknown as Listed;
const order = (list: Listed[]) => grouped(list, "2026-12-28").map((g) => [g.title, g.list.map((b) => b.booking.bookingNumber)]);

test("trips go by date, and a trip cancelled today isn't lifted to the top", () => {
  expect(
    order([
      trip("cancelled-feb", "closed", "2027-02-19"),
      trip("mar", "set", "2027-03-01"),
      trip("done-oct", "done", "2026-10-01"),
      trip("cancelled-nov", "closed", "2026-11-20"),
      trip("jan", "act", "2027-01-08"),
    ])
  ).toEqual([
    ["Upcoming", ["jan", "cancelled-feb", "mar"]],
    ["Past trips", ["cancelled-nov", "done-oct"]],
  ]);
});

test("a trip on the road now stays with what's ahead, and one with no known day goes last", () => {
  expect(order([trip("unknown", "set", ""), trip("jan", "set", "2027-01-08"), trip("now", "travel", "2026-12-26"), trip("old", "closed", "")])).toEqual([
    ["Upcoming", ["now", "jan", "unknown"]],
    ["Past trips", ["old"]],
  ]);
});
