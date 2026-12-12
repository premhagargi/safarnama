import { describe, it, expect } from "vitest";
import { POST as createBookingRoute } from "@/app/api/bookings/route";
import { GET as getPackageSlugRoute } from "@/app/api/packages/[slug]/route";
import { PATCH as patchBooking, DELETE as deleteBooking } from "@/app/api/admin/bookings/[bookingNumber]/route";
import { getPrisma } from "@/lib/prisma";
import { confirmBooking } from "@/lib/seat-ledger";
import { settlePaymentRefunds, unsettledPaidPaise } from "@/lib/refund-ledger";
import { createMockRequest } from "./helpers";

// A departure no other test books, so parallel files can't move its seat count.
const slug = "jaisalmer-desert-nights--jsm-2027-01-15--hyderabad";
const admin = { sub: "admin_1", role: "SUPER_ADMIN" };
const prisma = () => getPrisma()!;

const seatsLeft = async () => {
  const res = await getPackageSlugRoute(createMockRequest(`/api/packages/${slug}`), { params: Promise.resolve({ slug }) });
  return (await res.json()).data.seatsLeft as number;
};

/** A confirmed booking for one guest with a captured ₹10,000 payment (unless unpaid). */
async function paidBooking(opts: { paid?: boolean } = {}) {
  const res = await createBookingRoute(
    createMockRequest("/api/bookings", {
      method: "POST",
      body: { packageSlug: slug, travellers: 1, leadName: "Money Flow", leadEmail: `money_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@example.com`, leadPhone: "+919988776611" },
    })
  );
  expect(res.status).toBe(201);
  const { bookingNumber } = (await res.json()).data;
  const booking = await prisma().booking.findUniqueOrThrow({ where: { bookingNumber }, select: { id: true } });
  if (opts.paid === false) return { bookingNumber, bookingId: booking.id, paymentId: "" };
  const payment = await prisma().payment.create({
    data: { bookingId: booking.id, amount: 10000, status: "CAPTURED", gatewayPaymentId: `pay_test_${bookingNumber}` },
  });
  await prisma().$transaction((tx) => confirmBooking(tx, booking.id));
  return { bookingNumber, bookingId: booking.id, paymentId: payment.id };
}

async function addRefund(b: { bookingId: string; paymentId: string }, amount: number, deduction = 0, status: "PENDING" | "PROCESSED" = "PENDING") {
  return prisma().refund.create({
    data: {
      refundNumber: `OXD-RF-T-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      gatewayRefundId: `rfnd_${Math.random().toString(36).slice(2, 12)}`,
      paymentId: b.paymentId,
      bookingId: b.bookingId,
      amount,
      deductionAmount: deduction,
      status,
      processedAt: status === "PROCESSED" ? new Date() : null,
    },
  });
}

const settle = (paymentId: string) => prisma().$transaction((tx) => settlePaymentRefunds(tx, paymentId));
const statusOf = async (bookingId: string) => (await prisma().booking.findUniqueOrThrow({ where: { id: bookingId }, select: { status: true } })).status;

describe("Cancelling a booking the guest paid for", () => {
  it("is refused until their money is decided, and no seats move", async () => {
    const b = await paidBooking();
    const before = await seatsLeft();
    const res = await patchBooking(
      createMockRequest(`/api/admin/bookings/${b.bookingNumber}`, { method: "PATCH", token: admin, body: { status: "CANCELLED" } }),
      { params: Promise.resolve({ bookingNumber: b.bookingNumber }) }
    );
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("REFUND_REQUIRED");
    expect(await statusOf(b.bookingId)).toBe("CONFIRMED");
    expect(await seatsLeft()).toBe(before);

    const del = await deleteBooking(createMockRequest(`/api/admin/bookings/${b.bookingNumber}`, { method: "DELETE", token: admin }), {
      params: Promise.resolve({ bookingNumber: b.bookingNumber }),
    });
    expect(del.status).toBe(409);
  });

  it("goes through with a stated reason, and the reason is kept on the payment", async () => {
    const b = await paidBooking();
    const before = await seatsLeft();
    const res = await patchBooking(
      createMockRequest(`/api/admin/bookings/${b.bookingNumber}`, {
        method: "PATCH",
        token: admin,
        body: { status: "CANCELLED", noRefundReason: "Refunded by bank transfer on 10 Dec" },
      }),
      { params: Promise.resolve({ bookingNumber: b.bookingNumber }) }
    );
    expect(res.status).toBe(200);
    expect(await seatsLeft()).toBe(before + 1);
    const payment = await prisma().payment.findUniqueOrThrow({ where: { id: b.paymentId }, select: { eventLog: true } });
    expect(JSON.stringify(payment.eventLog)).toContain("booking.cancelled_without_refund");
  });

  it("needs no reason when nothing was paid", async () => {
    const b = await paidBooking({ paid: false });
    const res = await patchBooking(
      createMockRequest(`/api/admin/bookings/${b.bookingNumber}`, { method: "PATCH", token: admin, body: { status: "CANCELLED" } }),
      { params: Promise.resolve({ bookingNumber: b.bookingNumber }) }
    );
    expect(res.status).toBe(200);
  });
});

describe("Seats on a refunded booking", () => {
  it("stay off sale while the refund is with the bank, and come back only once it's paid out", async () => {
    const b = await paidBooking();
    const before = await seatsLeft();

    // Cancellation under policy: ₹8,000 back, ₹2,000 kept as the fee.
    const first = await addRefund(b, 8000, 2000);
    await settle(b.paymentId);
    expect(await statusOf(b.bookingId)).toBe("REFUND_PENDING");
    expect(await seatsLeft()).toBe(before);
    expect(await prisma().$transaction((tx) => unsettledPaidPaise(tx, b.bookingId))).toBe(0);

    // The bank fails it: the guest keeps their place.
    await prisma().refund.update({ where: { id: first.id }, data: { status: "FAILED" } });
    await settle(b.paymentId);
    expect(await statusOf(b.bookingId)).toBe("CONFIRMED");
    expect(await seatsLeft()).toBe(before);

    // Retried and paid out: now the booking ends and the seat returns once.
    const retry = await addRefund(b, 8000, 2000);
    await settle(b.paymentId);
    expect(await statusOf(b.bookingId)).toBe("REFUND_PENDING");
    await prisma().refund.update({ where: { id: retry.id }, data: { status: "PROCESSED", processedAt: new Date() } });
    const done = await settle(b.paymentId);
    expect(done).toMatchObject({ fullyPaidOut: true, seatsReleased: 1, paymentStatus: "PARTIAL_REFUND" });
    expect(await statusOf(b.bookingId)).toBe("REFUNDED");
    expect(await seatsLeft()).toBe(before + 1);
    const credited = await prisma().refund.findUniqueOrThrow({ where: { id: retry.id }, select: { seatsRestored: true } });
    expect(credited.seatsRestored).toBe(1);

    // A webhook retry settles again and changes nothing.
    await settle(b.paymentId);
    expect(await seatsLeft()).toBe(before + 1);
  });

  it("leave a partly refunded booking as it is", async () => {
    const b = await paidBooking();
    await addRefund(b, 3000, 0, "PROCESSED");
    const res = await settle(b.paymentId);
    expect(res).toMatchObject({ paymentStatus: "PARTIAL_REFUND", fullyPaidOut: false });
    expect(await statusOf(b.bookingId)).toBe("CONFIRMED");
  });
});
