import { afterAll, describe, expect, it } from "vitest";
import { POST as register } from "@/app/api/auth/register/route";
import { POST as sendCode } from "@/app/api/auth/otp/send/route";
import { GET as quote, POST as cancel } from "@/app/api/user/bookings/[bookingNumber]/cancel/route";
import { POST as download, DELETE as remove } from "@/app/api/user/data/route";
import { getPrisma } from "@/lib/prisma";
import { refundTerms } from "@/lib/cancellation-policy";
import { indiaDay } from "@/lib/attribution";
import { addDays } from "@/lib/reviews/eligibility";
import { createMockRequest } from "./helpers";

const prisma = () => getPrisma()!;
const run = Date.now();
const users: string[] = [];
const packages: string[] = [];
let n = 0;

afterAll(async () => {
  await prisma().booking.deleteMany({ where: { userId: { in: users } } });
  await prisma().package.deleteMany({ where: { id: { in: packages } } });
  await prisma().user.deleteMany({ where: { id: { in: users } } });
});

async function person(extra: { passwordHash?: string } = {}) {
  const u = await prisma().user.create({ data: { email: `c${run}-${++n}@guest-mail.in`, name: "Asha", role: "MEMBER", ...extra } });
  users.push(u.id);
  return u;
}
async function booking(userId: string, opts: { daysOut: number; paid?: number; payments?: number; offline?: boolean; bookedHoursAgo?: number }) {
  const i = ++n;
  const slug = `thailand-islands-and-krabi--x-${addDays(indiaDay(), opts.daysOut)}--c${run}${i}`;
  const pkg = await prisma().package.create({ data: { slug, name: "Krabi", destination: "x", durationDays: 5, durationNights: 4, priceFrom: 10000, seatsTotal: 10, seatsAvailable: 8 } });
  packages.push(pkg.id);
  const paid = opts.paid ?? 0;
  return prisma().booking.create({
    data: {
      bookingNumber: `OXD-BK-CMP-${run}-${i}`,
      userId,
      packageId: pkg.id,
      travellers: 1,
      leadName: "Asha Rao",
      leadEmail: `lead${run}${i}@guest-mail.in`,
      leadPhone: "+919900000001",
      status: paid ? "CONFIRMED" : "PENDING",
      totalAmount: paid || 10000,
      createdAt: new Date(Date.now() - (opts.bookedHoursAgo ?? 200) * 3_600_000),
      payments: paid
        ? { create: Array.from({ length: opts.payments ?? 1 }, (_, k) => ({ amount: paid, status: "CAPTURED" as const, gatewayOrderId: `order_demo_${run}${i}${k}`, gatewayPaymentId: opts.offline ? null : `pay_demo_${run}${i}${k}` })) }
        : undefined,
    },
  });
}

const at = (bookingNumber: string) => ({ params: Promise.resolve({ bookingNumber }) });
let calls = 0;
const req = (url: string, userId: string | null, body?: unknown, method = body ? "POST" : "GET") => {
  const r = createMockRequest(url, {
    method,
    body,
    token: userId ? { sub: userId, role: "MEMBER" } : undefined,
  });
  // Rate limits are per address.
  r.headers.set("x-forwarded-for", `10.20.0.${++calls}`);
  return r;
};
const read = async (res: Response) => (await res.json()) as { data?: any; error?: string; code?: string };

async function code(email: string) {
  const res = await read(await sendCode(req("/api/auth/otp/send", null, { email, purpose: "account" })));
  return { code: res.data.debugOtp as string, challengeToken: res.data.challengeToken as string };
}

describe("Cancellation policy", () => {
  const now = new Date("2027-01-01T06:00:00Z");
  const on = (days: number) => addDays("2027-01-01", days);
  it.each([
    [45, 97500],
    [30, 97500],
    [29, 75000],
    [21, 75000],
    [20, 50000],
    [14, 50000],
    [13, 25000],
    [7, 25000],
    [6, 0],
    [0, 0],
  ])("%i days out returns %i of 100000", (days, refund) => {
    expect(refundTerms(100000, on(days), null, now).refund).toBe(refund);
  });
  it("gives everything back within 48 hours, only if the trip is far enough off", () => {
    const justBooked = new Date(now.getTime() - 3_600_000);
    expect(refundTerms(50000, on(20), justBooked, now).refund).toBe(50000);
    expect(refundTerms(50000, on(10), justBooked, now).refund).toBe(12500);
  });
  it("caps the processing fee", () => expect(refundTerms(500000, on(60), null, now).deduction).toBe(2500));
});

describe("A guest cancelling", () => {
  it("is quoted, refunded that amount, and the seat comes back", async () => {
    const u = await person();
    const b = await booking(u.id, { daysOut: 25, paid: 10000 });
    const q = (await read(await quote(req("/c", u.id), at(b.bookingNumber)))).data;
    expect(q).toMatchObject({ allowed: true, paid: 10000, refund: 7500 });
    const res = await cancel(req("/c", u.id, { expectedRefund: 7500 }), at(b.bookingNumber));
    expect(res.status).toBe(200);
    const after = await prisma().booking.findUniqueOrThrow({ where: { id: b.id }, include: { refunds: true, package: true } });
    expect(after.status).toBe("REFUNDED");
    expect(after.cancelledAt).not.toBeNull();
    expect(after.refunds.map((r) => Number(r.amount))).toEqual([7500]);
    expect(after.package.seatsAvailable).toBe(9);
  });

  it("is refused if the amount shown is out of date, and nothing changes", async () => {
    const u = await person();
    const b = await booking(u.id, { daysOut: 25, paid: 10000 });
    const res = await cancel(req("/c", u.id, { expectedRefund: 10000 }), at(b.bookingNumber));
    expect(res.status).toBe(409);
    expect((await prisma().booking.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("CONFIRMED");
  });

  it("can't touch someone else's booking", async () => {
    const [owner, other] = [await person(), await person()];
    const b = await booking(owner.id, { daysOut: 40, paid: 10000 });
    expect((await quote(req("/c", other.id), at(b.bookingNumber))).status).toBe(404);
    expect((await quote(req("/c", null), at(b.bookingNumber))).status).toBe(401);
  });

  it("drops an unpaid hold, cancels a no-refund booking, and sends awkward ones to the team", async () => {
    const u = await person();
    const hold = await booking(u.id, { daysOut: 25 });
    expect((await cancel(req("/c", u.id, { expectedRefund: 0 }), at(hold.bookingNumber))).status).toBe(200);
    const late = await booking(u.id, { daysOut: 3, paid: 10000 });
    expect((await cancel(req("/c", u.id, { expectedRefund: 0 }), at(late.bookingNumber))).status).toBe(200);
    expect(await prisma().refund.count({ where: { bookingId: late.id } })).toBe(0);
    for (const awkward of [{ offline: true }, { payments: 2 }]) {
      const b = await booking(u.id, { daysOut: 40, paid: 10000, ...awkward });
      expect((await read(await quote(req("/c", u.id), at(b.bookingNumber)))).data).toMatchObject({ allowed: false, askTeam: true });
    }
  });
});

describe("Creating an account", () => {
  const body = (email: string, extra: object = {}) => ({ name: "Asha", email, password: "secret123", ...extra });

  it("can't claim a guest's account without the code from their inbox", async () => {
    const guest = await person();
    const res = await register(req("/api/auth/register", null, body(guest.email)));
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect((await prisma().user.findUniqueOrThrow({ where: { id: guest.id } })).passwordHash).toBeNull();
  });

  it("works with the code, once", async () => {
    const guest = await person();
    const proof = await code(guest.email);
    expect((await register(req("/api/auth/register", null, body(guest.email, proof)))).status).toBe(200);
    expect((await register(req("/api/auth/register", null, body(guest.email, proof)))).status).toBe(401);
  });

  it("doesn't log an ownership check as a sales lead", async () => {
    const email = `lead-${run}@guest-mail.in`;
    await code(email);
    expect(await prisma().inquiry.count({ where: { email } })).toBe(0);
  });
});

describe("My data", () => {
  it("is handed over only with the emailed code", async () => {
    const u = await person();
    await prisma().inquiry.create({ data: { kind: "LEAD", name: "Asha", email: u.email.toUpperCase() } });
    expect((await download(req("/api/user/data", u.id, { code: "000000", challengeToken: "nope" }))).status).toBe(400);
    const out = (await read(await download(req("/api/user/data", u.id, await code(u.email))))).data;
    expect(out.profile.email).toBe(u.email);
    expect(out.profile.passwordHash).toBeUndefined();
    expect(out.enquiries).toHaveLength(1);
    await prisma().inquiry.deleteMany({ where: { email: u.email.toUpperCase() } });
  });

  it("can't be deleted while a trip is coming up", async () => {
    const u = await person();
    await booking(u.id, { daysOut: 20, paid: 10000 });
    const res = await remove(req("/api/user/data", u.id, await code(u.email), "DELETE"));
    expect((await read(res)).code).toBe("DELETE_BLOCKED");
  });

  it("removes an account with no bookings entirely", async () => {
    const u = await person();
    await prisma().inquiry.create({ data: { kind: "LEAD", name: "Asha", email: u.email } });
    const res = await remove(req("/api/user/data", u.id, await code(u.email), "DELETE"));
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toContain("Max-Age=0");
    expect(await prisma().user.findUnique({ where: { id: u.id } })).toBeNull();
    expect(await prisma().inquiry.count({ where: { email: u.email } })).toBe(0);
  });

  it("keeps a past booking for the accounts, on an account nobody can use", async () => {
    const u = await person({ passwordHash: "x" });
    const b = await booking(u.id, { daysOut: -30, paid: 10000 });
    expect((await remove(req("/api/user/data", u.id, await code(u.email), "DELETE"))).status).toBe(200);
    const after = await prisma().user.findUniqueOrThrow({ where: { id: u.id } });
    expect(after).toMatchObject({ name: "Deleted account", passwordHash: null, phone: null });
    expect(after.email).toContain("deleted.invalid");
    expect(await prisma().booking.count({ where: { id: b.id } })).toBe(1);
  });
});
