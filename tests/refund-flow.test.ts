import { afterAll, describe, it, expect } from "vitest";
import { POST as createBookingRoute } from "@/app/api/bookings/route";
import { GET as getPackageSlugRoute } from "@/app/api/packages/[slug]/route";
import { PATCH as patchBooking, DELETE as deleteBooking } from "@/app/api/admin/bookings/[bookingNumber]/route";
import { getPrisma } from "@/lib/prisma";
import { confirmBooking, releaseBooking } from "@/lib/seat-ledger";
import { failedCancellationRefund, settlePaymentRefunds, unsettledPaidPaise } from "@/lib/refund-ledger";
import { createMockRequest, bookingRequest } from "./helpers";

// A departure no other test books, so parallel files can't move its seat count.
const slug = "jaisalmer-desert-nights--jsm-2027-01-15--hyderabad";
const admin = { sub: "admin_1", role: "SUPER_ADMIN" };
const prisma = () => getPrisma()!;

const seatsLeft = async () => {
  const res = await getPackageSlugRoute(createMockRequest(`/api/packages/${slug}`), { params: Promise.resolve({ slug }) });
  return (await res.json()).data.seatsLeft as number;
};

// Every booking made here is ended afterwards, so repeat runs never sell the departure out.
const created: string[] = [];
afterAll(async () => {
  for (const id of created) await prisma().$transaction((tx) => releaseBooking(tx, id, "CANCELLED"));
});

/** A confirmed booking for one guest with a captured ₹10,000 payment (unless unpaid). */
async function paidBooking(opts: { paid?: boolean } = {}) {
  const res = await createBookingRoute(
    await bookingRequest({
      method: "POST",
      body: { packageSlug: slug, travellers: 1, leadName: "Money Flow", leadEmail: `money_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@example.com`, leadPhone: "+919988776611" },
    })
  );
  expect(res.status).toBe(201);
  const { bookingNumber } = (await res.json()).data;
  const booking = await prisma().booking.findUniqueOrThrow({ where: { bookingNumber }, select: { id: true } });
  created.push(booking.id);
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
  it("stay off sale while the refund is with the bank, and go back on sale if the bank fails it", async () => {
    const b = await paidBooking();
    const before = await seatsLeft();

    // Cancellation under policy: ₹8,000 back, ₹2,000 kept as the fee.
    const first = await addRefund(b, 8000, 2000);
    await settle(b.paymentId);
    expect(await statusOf(b.bookingId)).toBe("REFUND_PENDING");
    expect(await seatsLeft()).toBe(before);
    expect(await prisma().$transaction((tx) => unsettledPaidPaise(tx, b.bookingId))).toBe(0);

    // The bank fails it: the trip stays cancelled, the seat goes back on sale
    // once, and the money shows as owed against the failed refund.
    await prisma().refund.update({ where: { id: first.id }, data: { status: "FAILED" } });
    const failed = await settle(b.paymentId);
    expect(failed).toMatchObject({ bookingStatus: "CANCELLED", seatsReleased: 1 });
    expect(await statusOf(b.bookingId)).toBe("CANCELLED");
    expect(await seatsLeft()).toBe(before + 1);
    const owed = await prisma().$transaction((tx) => failedCancellationRefund(tx, b.bookingId));
    expect(owed).toMatchObject({ owedPaise: 1_000_000, refund: { refundNumber: first.refundNumber, amount: 8000, deductionAmount: 2000 } });
    // Settling again (a webhook retry) moves nothing.
    await settle(b.paymentId);
    expect(await seatsLeft()).toBe(before + 1);

    // Sent again: still cancelled while it's with the bank, no longer owed.
    const retry = await addRefund(b, 8000, 2000);
    await settle(b.paymentId);
    expect(await statusOf(b.bookingId)).toBe("CANCELLED");
    expect(await prisma().$transaction((tx) => failedCancellationRefund(tx, b.bookingId))).toBeNull();

    // Paid out: the booking reads refunded and no seat moves a second time.
    await prisma().refund.update({ where: { id: retry.id }, data: { status: "PROCESSED", processedAt: new Date() } });
    const done = await settle(b.paymentId);
    expect(done).toMatchObject({ fullyPaidOut: true, seatsReleased: 0, paymentStatus: "PARTIAL_REFUND" });
    expect(await statusOf(b.bookingId)).toBe("REFUNDED");
    expect(await seatsLeft()).toBe(before + 1);

    // A webhook retry settles again and changes nothing.
    await settle(b.paymentId);
    expect(await seatsLeft()).toBe(before + 1);
  });

  it("come back on the first payout when the cancellation refund goes straight through", async () => {
    const b = await paidBooking();
    const before = await seatsLeft();
    const r = await addRefund(b, 10000);
    await settle(b.paymentId);
    await prisma().refund.update({ where: { id: r.id }, data: { status: "PROCESSED", processedAt: new Date() } });
    expect(await settle(b.paymentId)).toMatchObject({ fullyPaidOut: true, seatsReleased: 1, paymentStatus: "REFUNDED" });
    expect(await seatsLeft()).toBe(before + 1);
    const credited = await prisma().refund.findUniqueOrThrow({ where: { id: r.id }, select: { seatsRestored: true } });
    expect(credited.seatsRestored).toBe(1);
  });

  it("stay with a guest whose partial refund fails", async () => {
    const b = await paidBooking();
    const before = await seatsLeft();
    const r = await addRefund(b, 3000);
    await settle(b.paymentId);
    expect(await statusOf(b.bookingId)).toBe("CONFIRMED");
    await prisma().refund.update({ where: { id: r.id }, data: { status: "FAILED" } });
    await settle(b.paymentId);
    expect(await statusOf(b.bookingId)).toBe("CONFIRMED");
    expect(await seatsLeft()).toBe(before);
    expect(await prisma().$transaction((tx) => failedCancellationRefund(tx, b.bookingId))).toBeNull();
  });

  it("leave a partly refunded booking as it is", async () => {
    const b = await paidBooking();
    await addRefund(b, 3000, 0, "PROCESSED");
    const res = await settle(b.paymentId);
    expect(res).toMatchObject({ paymentStatus: "PARTIAL_REFUND", fullyPaidOut: false });
    expect(await statusOf(b.bookingId)).toBe("CONFIRMED");
  });
});

describe("A demo refund that was cut short", () => {
  it("frees its money after a couple of minutes, so the refund can be sent again and completes", async () => {
    const { POST: refundRoute } = await import("@/app/api/admin/refunds/route");
    const b = await paidBooking();
    // Make the payment a demo payment, then leave a half-done reservation on it, three minutes old.
    await prisma().payment.update({ where: { id: b.paymentId }, data: { gatewayPaymentId: `pay_demo_${b.bookingNumber}` } });
    const stuck = await prisma().refund.create({
      data: {
        refundNumber: `OXD-RF-T-${Date.now()}-stuck`,
        paymentId: b.paymentId,
        bookingId: b.bookingId,
        amount: 9000,
        deductionAmount: 1000,
        status: "PENDING",
        createdAt: new Date(Date.now() - 3 * 60_000),
      },
    });

    const res = await refundRoute(
      createMockRequest("/api/admin/refunds", {
        method: "POST",
        token: admin,
        body: { bookingNumber: b.bookingNumber, amount: 9000, cancelBooking: true, reason: "GUEST_CANCELLATION" },
      })
    );
    expect(res.status).toBe(200);
    const data = (await res.json()).data;
    expect(data.refund.status).toBe("PROCESSED");
    expect((await prisma().refund.findUniqueOrThrow({ where: { id: stuck.id } })).status).toBe("FAILED");
    expect(await statusOf(b.bookingId)).toBe("REFUNDED");
  });

  it("is left alone while it may still be running", async () => {
    const { releaseStaleDemoReservations } = await import("@/lib/refund-ledger");
    const b = await paidBooking();
    await prisma().payment.update({ where: { id: b.paymentId }, data: { gatewayPaymentId: `pay_demo_${b.bookingNumber}` } });
    await prisma().refund.create({
      data: { refundNumber: `OXD-RF-T-${Date.now()}-fresh`, paymentId: b.paymentId, bookingId: b.bookingId, amount: 9000, status: "PENDING" },
    });
    expect(await releaseStaleDemoReservations(prisma(), { paymentId: b.paymentId })).toBe(0);
  });
});
