import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const mail = vi.hoisted(() => ({ send: vi.fn(), ready: true }));
vi.mock("@/lib/email", async (original) => ({
  ...(await original<typeof import("@/lib/email")>()),
  emailConfigured: () => mail.ready,
  sendReviewRequestEmail: mail.send,
}));

import { POST as writeReview } from "@/app/api/reviews/write/[token]/route";
import { PATCH as moderate } from "@/app/api/admin/reviews/[id]/route";
import { GET as listReviews } from "@/app/api/admin/reviews/route";
import { GET as bookingReview, POST as bookingReviewAction } from "@/app/api/admin/bookings/[bookingNumber]/review/route";
import { GET as cron } from "@/app/api/cron/daily/route";
import { getPrisma } from "@/lib/prisma";
import { indiaDay } from "@/lib/attribution";
import { addDays, reviewEligibility, tripDates } from "@/lib/reviews/eligibility";
import { readReviewToken, signReviewToken } from "@/lib/reviews/link";
import { ratingSummaries, tripReviews } from "@/lib/reviews/public";
import { REVIEWS_START, runReviewRequests } from "@/lib/reviews/requests";
import { createMockRequest } from "./helpers";

const prisma = () => getPrisma()!;
const admin = { sub: "admin_1", role: "SUPER_ADMIN" };
const TRIP = `review-trip-${Date.now()}`;
const START = addDays(indiaDay(), -12); // 5 days long, so it ended 8 days ago
const packages: string[] = [];
const bookings: string[] = [];
let n = 0;

async function booking(opts: { start?: string; status?: "CONFIRMED" | "CANCELLED" | "PENDING" | "COMPLETED"; demo?: boolean; email?: string } = {}) {
  const i = ++n;
  const pkg = await prisma().package.create({
    data: { slug: `${TRIP}--dep-${opts.start ?? START}--city${i}`, name: "Test Valley · 1 Dec", destination: "x", durationDays: 5, durationNights: 4, priceFrom: 1000, seatsTotal: 10, seatsAvailable: 10 },
  });
  packages.push(pkg.id);
  const b = await prisma().booking.create({
    data: {
      bookingNumber: `OXD-BK-RV-${Date.now()}-${i}`,
      userId: "admin_1",
      packageId: pkg.id,
      leadName: "Meera Rao",
      leadEmail: opts.email ?? `meera${i}@guest-mail.in`,
      leadPhone: "+919988776614",
      status: opts.status ?? "CONFIRMED",
      totalAmount: 1000,
      payments: { create: { amount: 1000, status: "CAPTURED", gatewayOrderId: `${opts.demo ? "order_demo_" : "order_"}rv${Date.now()}${i}` } },
    },
  });
  bookings.push(b.id);
  return b;
}

const good = { rating: 5, body: "The host knew every village by name.", displayName: "Meera", publishConsent: true };
let writes = 0;
/** Each write comes from its own address, so the rate limit doesn't stop the suite. */
const write = (token: string, body: Record<string, unknown> = good) => {
  const req = createMockRequest("/api/reviews/write/x", { method: "POST", body });
  req.headers.set("x-forwarded-for", `10.0.0.${++writes}`);
  return writeReview(req, { params: Promise.resolve({ token }) });
};
const decide = async (bookingId: string, body: Record<string, unknown>, seen?: string) => {
  const r = await prisma().review.findUniqueOrThrow({ where: { bookingId } });
  return moderate(createMockRequest(`/api/admin/reviews/${r.id}`, { method: "PATCH", token: admin, body: { seen: seen ?? r.updatedAt.toISOString(), ...body } }), {
    params: Promise.resolve({ id: r.id }),
  });
};

beforeEach(() => {
  mail.ready = true;
  mail.send.mockReset().mockResolvedValue(true);
});
afterAll(async () => {
  await prisma().review.deleteMany({ where: { bookingId: { in: bookings } } });
  await prisma().reviewRequest.deleteMany({ where: { bookingId: { in: bookings } } });
  await prisma().booking.deleteMany({ where: { id: { in: bookings } } });
  await prisma().package.deleteMany({ where: { id: { in: packages } } });
});

describe("Who can review", () => {
  it("works the dates out from the slug when a departure is gone", () => {
    expect(tripDates("old-trip--dep-2026-11-01--delhi", 5)).toEqual({ start: "2026-11-01", end: "2026-11-05" });
    expect(tripDates("old-trip--nodate--delhi", 5)).toBeNull();
  });
  it("needs a confirmed or completed booking, from the day after the trip ends", () => {
    const b = { id: "x", bookingNumber: "x", leadName: "x", leadEmail: "x", payments: [], package: { slug: "t--d-2026-11-01--c", name: "T", durationDays: 5 } };
    expect(reviewEligibility({ ...b, status: "CONFIRMED" }, "2026-11-05").ok).toBe(false);
    expect(reviewEligibility({ ...b, status: "CONFIRMED" }, "2026-11-06").ok).toBe(true);
    expect(reviewEligibility({ ...b, status: "COMPLETED" }, "2026-11-06").ok).toBe(true);
    for (const status of ["PENDING", "CANCELLED", "REFUNDED", "EXPIRED"]) expect(reviewEligibility({ ...b, status }, "2026-12-01").ok).toBe(false);
  });
  it("refuses a wrong, changed or expired link", async () => {
    const b = await booking();
    const token = signReviewToken(b.bookingNumber);
    expect(token).toMatch(/^[A-Za-z0-9_~-]+$/);
    expect(readReviewToken(token)).toBe(b.bookingNumber);
    for (const bad of ["nope", `${token}x`, signReviewToken(b.bookingNumber, -1), "%E0%A4%A"]) expect((await write(bad)).status).toBe(401);
  });
  it("refuses a cancelled booking and a trip still running", async () => {
    const cancelled = await booking({ status: "CANCELLED" });
    const running = await booking({ start: addDays(indiaDay(), -1) });
    expect((await write(signReviewToken(cancelled.bookingNumber))).status).toBe(409);
    expect((await write(signReviewToken(running.bookingNumber))).status).toBe(409);
  });
});

describe("Writing and publishing", () => {
  it("checks the form", async () => {
    const token = signReviewToken((await booking()).bookingNumber);
    for (const bad of [{ rating: 0 }, { rating: 6 }, { rating: 4.5 }, { body: "ok" }, { displayName: " " }, { body: "x".repeat(2001) }]) {
      expect((await write(token, { ...good, ...bad })).status).toBe(400);
    }
  });

  it("keeps one review per booking, editable until it's published", async () => {
    const b = await booking();
    const token = signReviewToken(b.bookingNumber);
    const both = await Promise.all([write(token), write(token)]);
    expect(both.every((r) => r.status < 300)).toBe(true);
    expect(await prisma().review.count({ where: { bookingId: b.id } })).toBe(1);
    expect(await tripReviews(TRIP)).toBeNull(); // nothing public before approval

    const stale = (await prisma().review.findUniqueOrThrow({ where: { bookingId: b.id } })).updatedAt.toISOString();
    await write(token, { ...good, rating: 4 });
    expect((await decide(b.id, { action: "approve" }, stale)).status).toBe(409); // the team hasn't read the new words

    expect((await decide(b.id, { action: "approve" })).status).toBe(200);
    const live = await tripReviews(TRIP);
    expect(live).toMatchObject({ average: 4, count: 1, stars: [0, 0, 0, 1, 0] });
    expect(JSON.stringify(live)).not.toContain(b.bookingNumber);
    expect((await write(token)).status).toBe(409);
  });

  it("averages the same on the card and the trip page", async () => {
    for (const rating of [5, 5]) {
      const b = await booking();
      await write(signReviewToken(b.bookingNumber), { ...good, rating });
      await decide(b.id, { action: "approve" });
    }
    const page = await tripReviews(TRIP);
    expect(page).toMatchObject({ average: 4.7, count: 3 });
    expect((await ratingSummaries())[TRIP]).toEqual({ average: 4.7, count: 3 });
  });

  it("never publishes without consent, or from a demo booking", async () => {
    const quiet = await booking();
    await write(signReviewToken(quiet.bookingNumber), { ...good, publishConsent: false });
    expect((await (await decide(quiet.id, { action: "approve" })).json()).code).toBe("NO_CONSENT");
    const demo = await booking({ demo: true });
    await write(signReviewToken(demo.bookingNumber));
    expect((await (await decide(demo.id, { action: "approve" })).json()).code).toBe("DEMO_BOOKING");
  });

  it("needs a real reason to turn one down, and shows what was turned down by star", async () => {
    const b = await booking();
    await write(signReviewToken(b.bookingNumber), { ...good, rating: 1 });
    expect((await decide(b.id, { action: "reject", reason: "LOW_RATING" })).status).toBe(400);
    expect((await decide(b.id, { action: "reject", reason: "OFFENSIVE" })).status).toBe(200);
    const list = (await (await listReviews(createMockRequest("/api/admin/reviews", { token: admin }))).json()).data;
    expect(list.rejectedByStar[0]).toBeGreaterThanOrEqual(1);
    expect((await listReviews(createMockRequest("/api/admin/reviews"))).status).toBe(401);
  });
});

describe("Asking by email", () => {
  const mailsTo = (email: string) => mail.send.mock.calls.filter(([m]) => m.to === email).map(([m]) => m);
  // Days past the launch date, so these hold whatever day the suite runs on.
  const start = addDays(REVIEWS_START, 10);
  const end = addDays(start, 4);

  it("asks once at day two and once more at day seven", async () => {
    const b = await booking({ start, status: "CONFIRMED" });
    await prisma().booking.update({ where: { id: b.id }, data: { createdAt: new Date("2026-12-01") } });
    const at = (d: number) => runReviewRequests(prisma(), 40_000, addDays(end, d));
    await at(1);
    expect(mailsTo(b.leadEmail)).toHaveLength(0);
    await Promise.all([at(2), at(2)]);
    await at(3);
    expect(mailsTo(b.leadEmail)).toHaveLength(1);
    expect(mailsTo(b.leadEmail)[0]).toMatchObject({ reminder: false });
    expect(readReviewToken(mailsTo(b.leadEmail)[0].url.split("/review/")[1].replace("/", ""))).toBe(b.bookingNumber);

    await prisma().reviewRequest.updateMany({ where: { bookingId: b.id }, data: { sentAt: new Date(`${addDays(end, 2)}T06:00:00Z`) } });
    await at(7);
    await at(8);
    await at(20);
    expect(mailsTo(b.leadEmail).map((m) => m.reminder)).toEqual([false, true]);
  });

  it("leaves out demo and test bookings, opt-outs, and trips from before launch", async () => {
    const demo = await booking({ start, demo: true });
    const test = await booking({ start, email: "someone@example.com" });
    const early = await booking({ start: addDays(REVIEWS_START, -8) });
    const out = await booking({ start });
    await bookingReviewAction(createMockRequest("/x", { method: "POST", token: admin, body: { action: "optout" } }), { params: Promise.resolve({ bookingNumber: out.bookingNumber }) });
    await runReviewRequests(prisma(), 40_000, addDays(end, 2));
    await runReviewRequests(prisma(), 40_000, addDays(REVIEWS_START, 5));
    for (const b of [demo, test, early, out]) expect(mailsTo(b.leadEmail)).toHaveLength(0);
  });

  it("tries a failed email again, three times at most", async () => {
    const b = await booking({ start });
    mail.send.mockResolvedValue(false);
    for (let i = 0; i < 5; i++) await runReviewRequests(prisma(), 40_000, addDays(end, 2));
    expect(mailsTo(b.leadEmail)).toHaveLength(3);
  });

  it("sends nothing, and marks nobody as asked, when email isn't set up", async () => {
    const b = await booking({ start });
    mail.ready = false;
    expect((await runReviewRequests(prisma(), 40_000, addDays(end, 2))).reason).toMatch(/email/i);
    expect(await prisma().reviewRequest.count({ where: { bookingId: b.id } })).toBe(0);
  });

  it("sends one mail for a double click from the CRM", async () => {
    const b = await booking();
    const params = Promise.resolve({ bookingNumber: b.bookingNumber });
    const press = () => bookingReviewAction(createMockRequest("/x", { method: "POST", token: admin, idempotencyKey: "same-click-1", body: { action: "send" } }), { params });
    await press();
    await press();
    expect(mailsTo(b.leadEmail)).toHaveLength(1);
    const state = (await (await bookingReview(createMockRequest("/x", { token: admin }), { params })).json()).data;
    expect(state).toMatchObject({ canReview: true, optedOut: false });
    expect(state.lastSentAt).toBeTruthy();
  });

  it("keeps the daily job behind its secret", async () => {
    process.env.CRON_SECRET = "s3cret";
    expect((await cron(createMockRequest("/api/cron/daily"))).status).toBe(401);
    const req = createMockRequest("/api/cron/daily");
    req.headers.set("authorization", "Bearer s3cret");
    expect((await cron(req)).status).toBe(200);
  });
});
