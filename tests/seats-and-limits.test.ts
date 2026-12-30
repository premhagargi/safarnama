/**
 * The last seat goes to one guest only, a tour departure's cities share one group,
 * and the sign-in limits hold in the database.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { getPrisma } from "@/lib/prisma";
import { POST as createBooking } from "@/app/api/bookings/route";
import { GET as packageRoute } from "@/app/api/packages/[slug]/route";
import { bookingRequest, createMockRequest } from "./helpers";
import { departurePrefix, poolCapFor, seatsLeftFor, takenByDeparture } from "@/lib/departure-pool";
import { sharedOver, sharedSpend, sharedUnspend } from "@/lib/shared-limit";

const run = () => `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
const phone = () => `+9196${Math.floor(10000000 + Math.random() * 89999999)}`;
const body = (slug: string, travellers = 1) => ({ packageSlug: slug, travellers, leadName: "Seat Racer", leadEmail: `race_${run()}@test.local`, leadPhone: phone() });

describe("Departure pool (pure)", () => {
  it("knows a tour departure's group size and city prefix", () => {
    expect(departurePrefix("kutch--knd-1--delhi")).toBe("kutch--knd-1--");
    expect(departurePrefix("nope")).toBeNull();
  });
  it("caps a city's seats at what the group has left", () => {
    const slug = "jaisalmer-desert-nights--jsm-2027-01-15--delhi";
    const cap = poolCapFor(slug);
    expect(cap).toBeGreaterThan(0);
    const taken = takenByDeparture([
      { slug: "jaisalmer-desert-nights--jsm-2027-01-15--delhi", seatsTotal: cap!, seatsAvailable: cap! - 3 },
      { slug: "jaisalmer-desert-nights--jsm-2027-01-15--hyderabad", seatsTotal: cap!, seatsAvailable: 2 },
    ]);
    expect(seatsLeftFor(cap! - 3, slug, taken)).toBe(Math.max(0, cap! - 3 - (cap! - 2)));
  });
  it("leaves vacations out of the pool", () => {
    expect(poolCapFor("udaipur-lake-house--udr-2027-02-22--delhi")).toBeNull();
  });
});

describe("The last seat", () => {
  const prisma = getPrisma();
  const slug = "jaisalmer-desert-nights--jsm-2027-02-12--delhi";

  beforeAll(async () => {
    if (!prisma) return;
    await createBooking(await bookingRequest({ body: body(slug) }));
    // One seat left in this city, and nobody else in the departure.
    const cap = poolCapFor(slug)!;
    await prisma.package.updateMany({ where: { slug: { startsWith: departurePrefix(slug)! } }, data: { seatsTotal: cap, seatsAvailable: cap, seatsOnHold: 0 } });
    await prisma.package.updateMany({ where: { slug }, data: { seatsAvailable: 1 } });
  });

  afterAll(async () => {
    await prisma?.package.updateMany({ where: { slug: { startsWith: departurePrefix(slug)! } }, data: { seatsAvailable: poolCapFor(slug)!, seatsOnHold: 0 } });
  });

  it("goes to exactly one of two guests asking at the same moment", async () => {
    if (!prisma) return;
    const [a, b] = await Promise.all([
      bookingRequest({ body: body(slug) }).then(createBooking),
      bookingRequest({ body: body(slug) }).then(createBooking),
    ]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([201, 409]);
    const row = await prisma.package.findUnique({ where: { slug }, select: { seatsAvailable: true } });
    expect(row?.seatsAvailable).toBe(0);
  });
});

describe("One group per tour departure", () => {
  const prisma = getPrisma();
  const delhi = "dubai-skylines-and-desert-dunes--dxb-2027-02-10--delhi";
  const bengaluru = "dubai-skylines-and-desert-dunes--dxb-2027-02-10--bengaluru";

  afterAll(async () => {
    await prisma?.package.updateMany({ where: { slug: { startsWith: departurePrefix(delhi)! } }, data: { seatsAvailable: poolCapFor(delhi)!, seatsOnHold: 0 } });
  });

  it("stops another city selling seats the group no longer has", async () => {
    if (!prisma) return;
    const cap = poolCapFor(delhi)!;
    await createBooking(await bookingRequest({ body: body(delhi) }));
    await createBooking(await bookingRequest({ body: body(bengaluru) }));
    // Delhi has sold all but one of the group; Bengaluru still lists its own full count.
    await prisma.package.updateMany({ where: { slug: { startsWith: departurePrefix(delhi)! } }, data: { seatsTotal: cap, seatsAvailable: cap, seatsOnHold: 0 } });
    await prisma.package.updateMany({ where: { slug: delhi }, data: { seatsAvailable: 1 } });

    const shown = await (await packageRoute(createMockRequest(`/api/packages/${bengaluru}`), { params: Promise.resolve({ slug: bengaluru }) })).json();
    expect(shown.data.seatsLeft).toBe(1);

    const two = await createBooking(await bookingRequest({ body: body(bengaluru, 2) }));
    expect(two.status).toBe(409);
    const one = await createBooking(await bookingRequest({ body: body(bengaluru, 1) }));
    expect(one.status).toBe(201);
  });
});

describe("Shared limits", () => {
  it("count across calls and spend a code once", async () => {
    const key = `test:${run()}`;
    expect((await sharedOver(key, 2, 60_000)).over).toBe(false);
    expect((await sharedOver(key, 2, 60_000)).over).toBe(false);
    expect((await sharedOver(key, 2, 60_000)).over).toBe(true);
    const code = `code:${run()}`;
    expect(await sharedSpend(code, 60_000)).toBe(true);
    expect(await sharedSpend(code, 60_000)).toBe(false);
    await sharedUnspend(code);
    expect(await sharedSpend(code, 60_000)).toBe(true);
  });
});
