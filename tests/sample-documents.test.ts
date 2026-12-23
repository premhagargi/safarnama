import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as bookingDocs } from "@/app/api/admin/bookings/[bookingNumber]/documents/route";
import { GET as count, POST as add, DELETE as remove } from "@/app/api/admin/sample-documents/route";
import { getPrisma } from "@/lib/prisma";
import { TRIPS } from "@/data/trips";
import { addDays } from "@/lib/reviews/eligibility";
import { indiaDay } from "@/lib/attribution";
import { readDetails } from "@/lib/documents/service";
import { countSampleBookings } from "@/lib/sample-bookings";
import { SAMPLE_DOCS_PREFIX } from "@/lib/sample-documents";
import { createMockRequest } from "./helpers";

const prisma = () => getPrisma()!;
const admin = { sub: "admin_1", role: "ADMIN" };
const email = `sample-docs-${Date.now()}@guest-mail.in`;
const made: string[] = [];

beforeAll(async () => {
  process.env.PII_KEY = Buffer.alloc(32, 7).toString("base64");
  await prisma().user.create({ data: { email, name: "Prem Hagaragi" } });
  // The packages the samples book onto, as the live site has them.
  for (const slug of ["thailand-islands-and-krabi", "dubai-skylines-and-desert-dunes", "vietnam-ha-long-bay-and-hanoi", "malaysia-towers-and-rainforest", "singapore-futuristic-garden-city"]) {
    const trip = TRIPS.find((t) => t.slug === slug)!;
    const dep = trip.departures.find((d) => d.start > addDays(indiaDay(), 7) && d.origins[0])!;
    const pkgSlug = `${slug}--${dep.id}--${dep.origins[0].city}`;
    if (await prisma().package.findUnique({ where: { slug: pkgSlug } })) continue;
    const p = await prisma().package.create({ data: { slug: pkgSlug, name: trip.name, destination: "x", durationDays: 5, durationNights: 4, priceFrom: 50000, seatsTotal: 10, seatsAvailable: 10 } });
    made.push(p.id);
  }
});
afterAll(async () => {
  await remove(createMockRequest("/x", { method: "DELETE", token: admin, headers: { "idempotency-key": `rm-${Date.now()}` } }));
  await prisma().user.deleteMany({ where: { email } });
  await prisma().package.deleteMany({ where: { id: { in: made } } });
});

const post = (key: string) => add(createMockRequest("/x", { method: "POST", token: admin, body: { email }, headers: { "idempotency-key": key } }));

describe("Sample passports and visas", () => {
  it("adds five bookings covering every state, once, on an existing account", async () => {
    expect((await add(createMockRequest("/x", { method: "POST", token: admin, body: { email: "nobody@guest-mail.in" }, headers: { "idempotency-key": "k0" } }))).status).toBe(404);
    const res = await post(`k1-${Date.now()}`);
    expect(res.status).toBe(201);
    const lines = (await res.json()).data.lines as { result: string }[];
    expect(lines.map((l) => l.result)).toEqual(Array(5).fill("added"));
    const again = (await (await post(`k2-${Date.now()}`)).json()).data.lines as { result: string }[];
    expect(again.every((l) => l.result === "already there")).toBe(true);

    expect((await (await count(createMockRequest("/x", { token: admin }))).json()).data).toMatchObject({ count: 5, email });
    // The other sample card doesn't count these.
    expect((await countSampleBookings(prisma())).count).toBe(0);

    const dubai = await (await bookingDocs(createMockRequest("/x", { token: admin }), { params: Promise.resolve({ bookingNumber: `${SAMPLE_DOCS_PREFIX}2` }) })).json();
    expect(dubai.data.documents.map((d: { status: string; nameMatch: string }) => [d.status, d.nameMatch])).toEqual([
      ["CHECKED", "PARTIAL"],
      ["SUBMITTED", "SAME"],
    ]);
    expect(dubai.data.visas.map((v: { status: string; hasPhoto: boolean; hasVisa: boolean }) => [v.status, v.hasPhoto, v.hasVisa])).toEqual([
      ["APPROVED", true, true],
      ["SUBMITTED", true, false],
    ]);
    expect(dubai.data.visas[0].validUntil < dubai.data.tripEnd).toBe(true);

    const doc = await prisma().travellerDocument.findFirstOrThrow({ where: { bookingId: (await prisma().booking.findUniqueOrThrow({ where: { bookingNumber: `${SAMPLE_DOCS_PREFIX}1` } })).id, travellerIndex: 1 } });
    expect(readDetails(doc).fullName).toBe("MENON ASHA");
  });

  it("removes them all, with their files", async () => {
    const res = await remove(createMockRequest("/x", { method: "DELETE", token: admin, headers: { "idempotency-key": `rm1-${Date.now()}` } }));
    expect((await res.json()).data.bookings).toBe(5);
    expect(await prisma().booking.count({ where: { bookingNumber: { startsWith: SAMPLE_DOCS_PREFIX } } })).toBe(0);
    expect(await prisma().inquiry.count({ where: { subject: { startsWith: SAMPLE_DOCS_PREFIX } } })).toBe(0);
  });
});
