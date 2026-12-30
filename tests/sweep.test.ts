import { describe, it, expect } from "vitest";
import { POST as createBookingRoute } from "@/app/api/bookings/route";
import { GET as getPackageSlugRoute } from "@/app/api/packages/[slug]/route";
import { GET as getOverviewRoute } from "@/app/api/admin/overview/route";
import { GET as listBookings } from "@/app/api/admin/bookings/route";
import { getPrisma } from "@/lib/prisma";
import { median } from "@/lib/admin/service-health";
import { createMockRequest, bookingRequest } from "./helpers";

// A departure no other test books, so parallel files can't move its seat count.
const slug = "jaisalmer-desert-nights--jsm-2027-01-15--bengaluru";
const seatsLeft = async () => {
  const res = await getPackageSlugRoute(createMockRequest(`/api/packages/${slug}`), { params: Promise.resolve({ slug }) });
  return (await res.json()).data.seatsLeft as number;
};

describe("Seats held by guests who never paid", () => {
  it("come back once the hold lapses, and the booking reads Expired", async () => {
    const before = await seatsLeft();
    const res = await createBookingRoute(
      await bookingRequest({
        method: "POST",
        body: { packageSlug: slug, travellers: 1, leadName: "Lapsed Hold", leadEmail: `lapse_${Date.now()}@example.com`, leadPhone: "+919988776655" },
      })
    );
    expect(res.status).toBe(201);
    const { bookingNumber } = (await res.json()).data;
    expect(await seatsLeft()).toBe(before - 1);

    await getPrisma()!.booking.update({ where: { bookingNumber }, data: { expiresAt: new Date(Date.now() - 60_000) } });
    expect(await seatsLeft()).toBe(before);
    const row = await getPrisma()!.booking.findUnique({ where: { bookingNumber }, select: { status: true } });
    expect(row?.status).toBe("EXPIRED");
  });
});

describe("Admin overview service health", () => {
  it("reports where customers are waiting", async () => {
    const res = await getOverviewRoute(createMockRequest("/api/admin/overview", { token: { sub: "admin_1", role: "ADMIN" }, searchParams: { fresh: "1" } }));
    expect(res.status).toBe(200);
    const { service } = (await res.json()).data;
    expect(service).toMatchObject({
      ticketsAwaitingReply: expect.any(Number),
      slaBreached: expect.any(Number),
      pendingRefunds: expect.any(Number),
      holdsExpiring: expect.any(Number),
    });
  });

  it("takes the median of first reply times", () => {
    expect(median([])).toBeNull();
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe("Admin lists with bad page numbers", () => {
  it("fall back to page 1 instead of failing", async () => {
    const res = await listBookings(createMockRequest("/api/admin/bookings", { token: { sub: "admin_1", role: "ADMIN" }, searchParams: { page: "abc", limit: "x" } }));
    expect(res.status).toBe(200);
  });

  it("refuse a token whose account is no longer an admin", async () => {
    const res = await listBookings(createMockRequest("/api/admin/bookings", { token: { sub: "ghost_admin", role: "ADMIN" } }));
    expect(res.status).toBe(401);
  });
});
