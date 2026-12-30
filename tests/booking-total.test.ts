import { afterAll, describe, expect, it } from "vitest";
import { POST as createBooking } from "@/app/api/bookings/route";
import { POST as payDemo } from "@/app/api/payments/demo/route";
import { allTrips } from "@/data/queries";
import { bookingTotal, singleSupplementFor } from "@/lib/booking-total";
import { getPrisma } from "@/lib/prisma";
import { releaseBooking } from "@/lib/seat-ledger";
import { createMockRequest, bookingRequest } from "./helpers";

const slug = "spiti-high-desert-circuit--spi-2027-07-17--delhi";
const prisma = () => getPrisma()!;
const made: string[] = [];
afterAll(async () => {
  for (const id of made) await prisma().$transaction((tx) => releaseBooking(tx, id, "CANCELLED"));
});

const book = async (extra: Record<string, unknown>) =>
  createBooking(
    await bookingRequest({
      method: "POST",
      body: { packageSlug: slug, travellers: 2, leadName: "Room Total", leadEmail: `room_${Math.random().toString(36).slice(2)}@example.com`, leadPhone: "+919988776611", ...extra },
    })
  );

describe("Booking total", () => {
  it("charges the trip's own supplement per person, and nothing for a shared room", async () => {
    const pkg = await prisma().package.findUniqueOrThrow({ where: { slug } });
    const supplement = singleSupplementFor(slug)!;
    expect(supplement).toBeGreaterThan(0);
    for (const room of ["twin", "single"] as const) {
      const shown = bookingTotal({ pricePerPerson: Number(pkg.priceFrom), travellers: 2, room, singleSupplement: supplement }).total;
      const res = await book({ roomPreference: room, payableAmount: shown });
      expect(res.status).toBe(201);
      const { data } = await res.json();
      const row = await prisma().booking.findUniqueOrThrow({ where: { bookingNumber: data.bookingNumber } });
      made.push(row.id);
      expect(data.totalAmount).toBe(shown);
      expect(Number(row.totalAmount)).toBe(Number(pkg.priceFrom) * 2 + (room === "single" ? supplement * 2 : 0));
      const req = createMockRequest("/api/payments/demo", { method: "POST", body: { bookingNumber: data.bookingNumber, paymentChoice: "full" } });
      req.headers.set("x-booking-token", data.accessToken);
      const paid = await payDemo(req);
      expect(paid.status).toBe(200);
      const payment = await prisma().payment.findFirstOrThrow({ where: { bookingId: row.id } });
      expect(Number(payment.amount)).toBe(shown);
    }
  });

  it("books nothing when the page showed a different price", async () => {
    const email = `stale_${Date.now()}@example.com`;
    const res = await book({ leadEmail: email, roomPreference: "single", payableAmount: 1 });
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("PRICE_CHANGED");
    expect(await prisma().booking.count({ where: { leadEmail: email } })).toBe(0);
  });

  it("knows the supplement for every departure in the catalogue", () => {
    for (const t of allTrips()) for (const d of t.departures) for (const o of d.origins) expect(singleSupplementFor(`${t.slug}--${d.id}--${o.city}`)).toBe(o.singleSupplement);
    expect(singleSupplementFor("no--such--trip")).toBeNull();
  });
});
