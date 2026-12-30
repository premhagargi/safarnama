/** Group bookings paid in shares: friends pay by link, the lead pays what's left, the booking stays. */
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { POST as createBooking } from "@/app/api/bookings/route";
import { POST as demoPay } from "@/app/api/payments/demo/route";
import { GET as getSplit, POST as postSplit, DELETE as deleteSplit } from "@/app/api/user/bookings/[bookingNumber]/split/route";
import { GET as getShare, POST as payShare } from "@/app/api/pay/[token]/route";
import { splitPaise, splitSummary } from "@/lib/split-pay";
import { getPrisma } from "@/lib/prisma";
import { bookingRequest, createMockRequest, memberToken } from "./helpers";

const prisma = getPrisma()!;
const SLUG = "udaipur-lake-house--udr-2027-02-22--delhi";
const tag = () => `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
const phone = () => `+9194${Math.floor(10000000 + Math.random() * 89999999)}`;

async function bookFor(n: number) {
  const email = `split_${tag()}@example.com`;
  const manifest = Array.from({ length: n }, (_, i) => ({ fullName: ["Asha Rao", "Ben Paul", "Chitra N"][i] ?? `T${i}`, age: 30 + i }));
  const res = await createBooking(await bookingRequest({ body: { packageSlug: SLUG, travellers: n, leadName: "Asha Rao", leadEmail: email, leadPhone: phone(), manifest } }));
  expect(res.status).toBe(201);
  const { bookingNumber } = (await res.json()).data;
  return { bookingNumber, token: await memberToken(email), ctx: { params: Promise.resolve({ bookingNumber }) } };
}
const tokenOf = (path: string) => path.split("/pay/")[1].replace(/\/$/, "");
const shareCtx = (path: string) => ({ params: Promise.resolve({ token: tokenOf(path) }) });

describe("Shares", () => {
  it("split the total exactly, the lead taking the rounding", () => {
    expect(splitPaise(1_000_000, 3)).toEqual([333_334, 333_333, 333_333]);
    expect(splitPaise(999, 2).reduce((a, b) => a + b)).toBe(999);
  });
  it("say the window has closed after 48 hours", () => {
    const shares = [{ id: "a", position: 1, label: "A", amount: 100, dueAt: "2027-01-01T00:00:00Z", paidAt: null, paidByLead: false }];
    expect(splitSummary(shares, new Date("2026-12-31T00:00:00Z")).windowClosed).toBe(false);
    expect(splitSummary(shares, new Date("2027-01-02T00:00:00Z"))).toMatchObject({ windowClosed: true, left: 100, unpaid: 1 });
  });
});

describe("A split booking", () => {
  it("is paid by link and by the lead, never twice, and stays booked", async () => {
    const b = await bookFor(3);
    const made = await postSplit(createMockRequest("/x", { method: "POST", token: b.token, body: {} }), b.ctx);
    expect(made.status).toBe(201);
    const split = (await made.json()).data;
    expect(split.shares.map((s: { label: string }) => s.label)).toEqual(["Asha Rao", "Ben Paul", "Chitra N"]);
    const booking = await prisma.booking.findUniqueOrThrow({ where: { bookingNumber: b.bookingNumber } });
    const sum = split.shares.reduce((t: number, s: { amount: number }) => t + Math.round(s.amount * 100), 0);
    expect(sum).toBe(Math.round(Number(booking.totalAmount) * 100));

    // Splitting again returns the same shares; paying in full is refused.
    expect((await (await postSplit(createMockRequest("/x", { method: "POST", token: b.token, body: {} }), b.ctx)).json()).data.shares[0].id).toBe(split.shares[0].id);
    const full = await demoPay(createMockRequest("/api/payments/demo", { method: "POST", token: b.token, body: { bookingNumber: b.bookingNumber } }));
    expect(full.status).toBe(409);
    expect((await full.json()).code).toBe("SPLIT_BOOKING");

    // Someone else can't see or change it.
    const stranger = await memberToken(`stranger_${tag()}@example.com`);
    expect((await getSplit(createMockRequest("/x", { token: stranger }), b.ctx)).status).toBe(404);

    // Ben pays from his link: the booking confirms.
    const ben = split.shares[1];
    const info = (await (await getShare(new NextRequest("http://localhost/x"), shareCtx(ben.path))).json()).data;
    expect(info).toMatchObject({ for: "Ben Paul", from: "Asha", amount: ben.amount, paidAt: null, open: true });
    const pay = (r = "10.12.0.1") => payShare(new NextRequest("http://localhost/x", { method: "POST", headers: { "x-forwarded-for": r } }), shareCtx(ben.path));
    expect((await pay()).status).toBe(200);
    expect((await prisma.booking.findUniqueOrThrow({ where: { bookingNumber: b.bookingNumber } })).status).toBe("CONFIRMED");
    expect((await (await pay()).json()).data.alreadyPaid).toBe(true);

    // Nobody can take the split away now.
    expect((await deleteSplit(createMockRequest("/x", { method: "DELETE", token: b.token }), b.ctx)).status).toBe(409);

    // The lead pays their own share, then the rest.
    await postSplit(createMockRequest("/x", { method: "POST", token: b.token, body: { pay: "mine" } }), b.ctx);
    const rest = (await (await postSplit(createMockRequest("/x", { method: "POST", token: b.token, body: { pay: "rest" } }), b.ctx)).json()).data;
    expect(rest.summary).toMatchObject({ left: 0, unpaid: 0 });
    expect(rest.shares[2]).toMatchObject({ paidByLead: true });
    expect(rest.shares.every((s: { path: string | null }) => s.path === null)).toBe(true);

    const payments = await prisma.payment.findMany({ where: { booking: { bookingNumber: b.bookingNumber }, status: "CAPTURED" } });
    expect(payments).toHaveLength(3);
    expect(payments.reduce((t, p) => t + Math.round(Number(p.amount) * 100), 0)).toBe(Math.round(Number(booking.totalAmount) * 100));
  });

  it("can't be made for one traveller, and can be taken away while nobody has paid", async () => {
    const solo = await bookFor(1);
    expect((await postSplit(createMockRequest("/x", { method: "POST", token: solo.token, body: {} }), solo.ctx)).status).toBe(409);
    const pair = await bookFor(2);
    await postSplit(createMockRequest("/x", { method: "POST", token: pair.token, body: {} }), pair.ctx);
    const undone = await deleteSplit(createMockRequest("/x", { method: "DELETE", token: pair.token }), pair.ctx);
    expect(undone.status).toBe(200);
    expect((await undone.json()).data.shares).toEqual([]);
    expect((await demoPay(createMockRequest("/api/payments/demo", { method: "POST", token: pair.token, body: { bookingNumber: pair.bookingNumber } }))).status).toBe(200);
  });

  it("refuses a made-up link", async () => {
    expect((await getShare(new NextRequest("http://localhost/x"), { params: Promise.resolve({ token: "nope" }) })).status).toBe(404);
  });
});
