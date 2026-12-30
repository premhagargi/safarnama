/** A city that didn't fill: move its guests to another city of the same date, or cancel and refund in full. */
import { describe, it, expect, afterAll } from "vitest";
import { POST as createBooking } from "@/app/api/bookings/route";
import { POST as demoPay } from "@/app/api/payments/demo/route";
import { POST as postSplit } from "@/app/api/user/bookings/[bookingNumber]/split/route";
import { GET as cities, POST as act } from "@/app/api/admin/departures/[id]/below-minimum/route";
import { getPrisma } from "@/lib/prisma";
import { releaseBooking } from "@/lib/seat-ledger";
import { bookingRequest, createMockRequest, memberToken } from "./helpers";

const prisma = getPrisma()!;
const DEP = "spiti-high-desert-circuit--spi-2027-07-17";
const ctx = { params: Promise.resolve({ id: DEP }) };
const admin = { sub: "admin_1", role: "SUPER_ADMIN" };
const tag = () => `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
const phone = () => `+9192${Math.floor(10000000 + Math.random() * 89999999)}`;
const made: string[] = [];

async function book(city: string, travellers: number, pay: "full" | "split" | "none") {
  const email = `bm_${tag()}@example.com`;
  const res = await createBooking(await bookingRequest({ body: { packageSlug: `${DEP}--${city}`, travellers, leadName: "Below Min", leadEmail: email, leadPhone: phone() } }));
  expect(res.status).toBe(201);
  const n = (await res.json()).data.bookingNumber as string;
  made.push(n);
  const token = await memberToken(email);
  const bctx = { params: Promise.resolve({ bookingNumber: n }) };
  if (pay === "full") expect((await demoPay(createMockRequest("/x", { method: "POST", token, body: { bookingNumber: n } }))).status).toBe(200);
  if (pay === "split") {
    await postSplit(createMockRequest("/x", { method: "POST", token, body: {} }), bctx);
    await postSplit(createMockRequest("/x", { method: "POST", token, body: { pay: "mine" } }), bctx);
    await postSplit(createMockRequest("/x", { method: "POST", token, body: { pay: "rest" } }), bctx);
  }
  return n;
}
const seats = async (city: string) => (await prisma.package.findUnique({ where: { slug: `${DEP}--${city}` } }))?.seatsAvailable ?? null;

afterAll(async () => {
  // End anything this file booked that is still open, giving its seats back, for other tests.
  const open = await prisma.booking.findMany({ where: { bookingNumber: { in: made }, status: { in: ["PENDING", "CONFIRMED"] } }, select: { id: true } });
  for (const b of open) await prisma.$transaction((tx) => releaseBooking(tx, b.id, "CANCELLED"));
});

describe("A city below its minimum", () => {
  it("is for a super admin only", async () => {
    expect((await act(createMockRequest("/x", { method: "POST", token: { sub: "a", role: "ADMIN" }, body: { action: "cancel", city: "delhi" } }), ctx)).status).toBe(403);
    expect((await act(createMockRequest("/x", { method: "POST", token: admin, body: { action: "cancel", city: "nowhere" } }), ctx)).status).toBe(400);
  });

  it("moves every booking to another city, seats and all, at the same price", async () => {
    const a = await book("bengaluru", 2, "full");
    const b = await book("bengaluru", 1, "none");
    const beforeFrom = (await seats("bengaluru"))!;
    const beforeDelhi = (await seats("delhi")) ?? 0;
    const paidBefore = Number((await prisma.booking.findUniqueOrThrow({ where: { bookingNumber: a } })).totalAmount);
    const res = await act(createMockRequest("/x", { method: "POST", token: admin, body: { action: "move", from: "bengaluru", to: "delhi" } }), ctx);
    expect(res.status).toBe(200);
    const out = (await res.json()).data;
    expect(out.moved).toBeGreaterThanOrEqual(2);
    const moved = await prisma.booking.findMany({ where: { bookingNumber: { in: [a, b] } }, include: { package: true } });
    expect(moved.every((m) => m.package.slug === `${DEP}--delhi`)).toBe(true);
    expect(Number(moved.find((m) => m.bookingNumber === a)!.totalAmount)).toBe(paidBefore);
    expect((await seats("bengaluru"))! - beforeFrom).toBe(out.travellers);
    expect(beforeDelhi - (await seats("delhi"))!).toBe(out.travellers);
    const list = (await (await cities(createMockRequest("/x", { token: admin }), ctx)).json()).data.cities;
    expect(list.find((c: { city: string }) => c.city === "bengaluru").bookings).toBe(0);
  });

  it("cancels every booking from a city: unpaid released, paid refunded in full, split refunded payer by payer", async () => {
    const unpaid = await book("delhi", 1, "none");
    const paid = await book("delhi", 2, "full");
    const split = await book("delhi", 3, "split");
    const before = (await seats("delhi"))!;
    const res = await act(createMockRequest("/x", { method: "POST", token: admin, body: { action: "cancel", city: "delhi" } }), ctx);
    expect(res.status).toBe(200);
    const out = (await res.json()).data;
    expect(out.failed, JSON.stringify(out)).toEqual([]);
    const after = await prisma.booking.findMany({ where: { bookingNumber: { in: [unpaid, paid, split] } }, include: { payments: { include: { refunds: true } } } });
    for (const b of after) expect(["CANCELLED", "REFUNDED"]).toContain(b.status);
    for (const b of after.filter((x) => x.bookingNumber !== unpaid)) {
      const paidIn = b.payments.filter((p) => p.status !== "INITIATED").reduce((s, p) => s + Number(p.amount), 0);
      const back = b.payments.flatMap((p) => p.refunds).filter((r) => r.status === "PROCESSED").reduce((s, r) => s + Number(r.amount), 0);
      expect(back).toBeCloseTo(paidIn, 2);
    }
    const sp = after.find((b) => b.bookingNumber === split)!;
    expect(sp.payments.length).toBeGreaterThan(1);
    expect(sp.payments.every((p) => p.refunds.length > 0)).toBe(true);
    expect(sp.status).toBe("REFUNDED");
    expect((await seats("delhi"))! - before).toBeGreaterThanOrEqual(6);
  });
});
