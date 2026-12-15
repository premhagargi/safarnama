import { describe, it, expect, afterAll } from "vitest";
import { GET as checkRoute, POST as fixRoute } from "@/app/api/admin/seat-recount/route";
import { expectedSeats } from "@/lib/seat-recount";
import { getPrisma } from "@/lib/prisma";
import { createMockRequest } from "./helpers";

const base = { seatsTotal: 20, seatsAvailable: 20, seatsOnHold: 0, offlineSold: 0, taken: 0, awaiting: 0 };

describe("Seat recount rule", () => {
  it("counts free seats from bookings and keeps offline sales taken", () => {
    expect(expectedSeats({ ...base, seatsAvailable: 9, seatsOnHold: -2, offlineSold: 4, taken: 5, awaiting: 2 })).toEqual({
      available: 11,
      onHold: 2,
    });
  });

  it("never goes below zero when bookings overfill a departure", () => {
    expect(expectedSeats({ ...base, offlineSold: 10, taken: 15 })).toEqual({ available: 0, onHold: 0 });
  });

  it("only pulls an unknown package back into range, never adds seats", () => {
    expect(expectedSeats({ ...base, offlineSold: null, seatsAvailable: 6, taken: 4 })).toEqual({ available: 6, onHold: 0 });
    expect(expectedSeats({ ...base, offlineSold: null, seatsAvailable: -3, taken: 4 })).toEqual({ available: 0, onHold: 0 });
    expect(expectedSeats({ ...base, offlineSold: null, seatsAvailable: 19, taken: 4 })).toEqual({ available: 16, onHold: 0 });
  });
});

describe("Seat recount route", () => {
  const slug = `recount-test-${Date.now()}`;
  afterAll(async () => {
    await getPrisma()?.package.deleteMany({ where: { slug } });
  });

  it("lists a departure whose counters are off, for the team only", async () => {
    await getPrisma()!.package.create({
      data: {
        slug,
        name: "Recount test",
        destination: "test",
        durationDays: 2,
        durationNights: 1,
        priceFrom: 1000,
        seatsTotal: 10,
        seatsAvailable: -3,
        seatsOnHold: -1,
        isActive: false,
      },
    });
    const res = await checkRoute(createMockRequest("/api/admin/seat-recount", { token: { sub: "admin_1", role: "SUPER_ADMIN" } }));
    expect(res.status).toBe(200);
    const { data } = await res.json();
    const line = data.lines.find((l: { slug: string }) => l.slug === slug);
    expect(line).toMatchObject({ now: { available: -3, onHold: -1 }, should: { available: 0, onHold: 0 } });

    const admin = await checkRoute(createMockRequest("/api/admin/seat-recount", { token: { sub: "a", role: "ADMIN" } }));
    expect(admin.status).toBe(200);
    const guest = await checkRoute(createMockRequest("/api/admin/seat-recount", { token: { sub: "guest_1", role: "USER" } }));
    expect([401, 403]).toContain(guest.status);
  });

  it("won't fix without an idempotency key", async () => {
    const res = await fixRoute(
      createMockRequest("/api/admin/seat-recount", { method: "POST", token: { sub: "admin_1", role: "SUPER_ADMIN" }, idempotencyKey: null })
    );
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
  });
});
