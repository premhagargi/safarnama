import { describe, it, expect, beforeAll } from "vitest";
import jwt from "jsonwebtoken";
import { getPrisma } from "@/lib/prisma";
import { POST as createBooking } from "@/app/api/bookings/route";
import { GET as getBooking } from "@/app/api/bookings/[bookingNumber]/route";
import { GET as getStatus } from "@/app/api/payments/[bookingNumber]/status/route";
import { POST as createOrder } from "@/app/api/payments/create-order/route";
import { POST as verifyPayment } from "@/app/api/payments/verify/route";
import { BOOKING_TOKEN_HEADER, signBookingToken, verifyBookingToken } from "@/lib/booking-access";
import { createMockRequest, bookingRequest } from "./helpers";

const SLUG = "spiti-high-desert-circuit--spi-2027-06-12--delhi";
const phone = () => `+9198${Math.floor(10000000 + Math.random() * 89999999)}`;

async function guestBooking(name = "Guest Buyer") {
  const req = await bookingRequest({
    method: "POST",
    body: { packageSlug: SLUG, travellers: 1, leadName: name, leadEmail: `g_${Date.now()}_${Math.random().toString(36).slice(2)}@test.com`, leadPhone: phone() },
  });
  const res = await createBooking(req);
  expect(res.status).toBe(201);
  return (await res.json()).data as { bookingNumber: string; accessToken: string };
}
const withToken = (path: string, token?: string, extra: Record<string, unknown> = {}) => {
  const r = createMockRequest(path, extra as never);
  if (token) r.headers.set(BOOKING_TOKEN_HEADER, token);
  return r;
};
const ctx = (bookingNumber: string) => ({ params: Promise.resolve({ bookingNumber }) });

describe("Guest booking access (the per-booking token)", () => {
  beforeAll(async () => {
    const prisma = getPrisma();
    if (prisma) {
      await prisma.package.update({
        where: { slug: SLUG },
        data: { seatsAvailable: 12, seatsOnHold: 0 },
      });
    }
  });

  it("hands a guest a token that is valid for exactly their booking", async () => {
    const b = await guestBooking();
    expect(verifyBookingToken(b.accessToken, b.bookingNumber)).toBe(true);
    expect(verifyBookingToken(b.accessToken, "OXD-BK-2026-000000")).toBe(false);
  });

  it("lets the holder read their booking and its payment status, and nobody else", async () => {
    const mine = await guestBooking("Mine");
    const theirs = await guestBooking("Theirs");

    expect((await getBooking(withToken(`/api/bookings/${mine.bookingNumber}`), ctx(mine.bookingNumber))).status).toBe(401); // no token
    expect((await getBooking(withToken(`/api/bookings/${mine.bookingNumber}`, mine.accessToken), ctx(mine.bookingNumber))).status).toBe(200);
    expect((await getStatus(withToken(`/api/payments/${mine.bookingNumber}/status`, mine.accessToken), ctx(mine.bookingNumber))).status).toBe(200);

    // My token must not open someone else's booking, even though both are guests.
    expect((await getBooking(withToken(`/api/bookings/${theirs.bookingNumber}`, mine.accessToken), ctx(theirs.bookingNumber))).status).toBe(401);
    expect((await getStatus(withToken(`/api/payments/${theirs.bookingNumber}/status`, mine.accessToken), ctx(theirs.bookingNumber))).status).toBe(401);
  });

  it("rejects a token signed with the wrong secret, an expired one, and a non-booking JWT", async () => {
    const b = await guestBooking();
    const forged = jwt.sign({ typ: "booking", bk: b.bookingNumber }, "not-the-secret");
    const secret = process.env.JWT_SECRET || "dev-secret-change-in-production";
    const expired = jwt.sign({ typ: "booking", bk: b.bookingNumber }, secret, { expiresIn: -10 });
    const loginToken = jwt.sign({ sub: "someone", role: "MEMBER" }, secret); // a login token is not a booking token
    for (const t of [forged, expired, loginToken]) {
      expect((await getBooking(withToken(`/api/bookings/${b.bookingNumber}`, t), ctx(b.bookingNumber))).status).toBe(401);
    }
  });

  it("still lets the owner and admins in by cookie, as before", async () => {
    const b = await guestBooking();
    const admin = createMockRequest(`/api/bookings/${b.bookingNumber}`, { token: { sub: "admin_1", role: "ADMIN" } });
    expect((await getBooking(admin, ctx(b.bookingNumber))).status).toBe(200);
    // a different logged-in member, no token: forbidden
    const other = createMockRequest(`/api/bookings/${b.bookingNumber}`, { token: { sub: "someone_else", role: "MEMBER" } });
    expect((await getBooking(other, ctx(b.bookingNumber))).status).toBe(403);
  });

  it("requires access to start a payment or verify one", async () => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_dummy";
    process.env.RAZORPAY_KEY_SECRET = "dummy_secret";
    const b = await guestBooking();

    const noTok = await createOrder(createMockRequest("/api/payments/create-order", { method: "POST", body: { bookingNumber: b.bookingNumber } }));
    expect(noTok.status).toBe(401);

    const v = { razorpay_order_id: "order_x", razorpay_payment_id: "pay_x", razorpay_signature: "bad", bookingNumber: b.bookingNumber };
    const noTokVerify = await verifyPayment(createMockRequest("/api/payments/verify", { method: "POST", body: v }));
    expect(noTokVerify.status).toBe(401);

    // With the token it gets past access control and fails on the *signature* instead.
    const r = createMockRequest("/api/payments/verify", { method: "POST", body: v });
    r.headers.set(BOOKING_TOKEN_HEADER, b.accessToken);
    const withTok = await verifyPayment(r);
    expect(withTok.status).not.toBe(401);
    expect(withTok.status).not.toBe(403);
    expect(withTok.status).toBeGreaterThanOrEqual(400); // bad signature, never a confirmation
  });

  it("signs tokens that expire", () => {
    const t = signBookingToken("OXD-BK-2026-123456");
    const p = jwt.decode(t) as { exp: number; iat: number };
    expect(p.exp - p.iat).toBeLessThanOrEqual(6 * 3600 + 1);
  });
});
