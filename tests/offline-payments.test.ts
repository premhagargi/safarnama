import { afterAll, describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { POST as createBookingRoute } from "@/app/api/bookings/route";
import { GET as getPackageSlugRoute } from "@/app/api/packages/[slug]/route";
import { GET as getBooking, PATCH as patchBooking } from "@/app/api/admin/bookings/[bookingNumber]/route";
import { POST as createRefund } from "@/app/api/admin/refunds/route";
import { POST as previewRefund } from "@/app/api/admin/refunds/preview/route";
import { getPrisma } from "@/lib/prisma";
import { releaseBooking } from "@/lib/seat-ledger";
import { createMockRequest, bookingRequest } from "./helpers";

// A departure no other test books, so parallel files can't move its seat count.
const slug = "spiti-high-desert-circuit--spi-2027-07-17--bengaluru";
const admin = { sub: "admin_1", role: "SUPER_ADMIN" };
const prisma = () => getPrisma()!;
const created: string[] = [];

afterAll(async () => {
  for (const id of created) await prisma().$transaction((tx) => releaseBooking(tx, id, "CANCELLED"));
});

const seatsLeft = async () => {
  const res = await getPackageSlugRoute(createMockRequest(`/api/packages/${slug}`), { params: Promise.resolve({ slug }) });
  return (await res.json()).data.seatsLeft as number;
};

/** An unpaid booking for one guest, holding a seat. */
async function unpaidBooking() {
  const res = await createBookingRoute(
    await bookingRequest({
      method: "POST",
      body: { packageSlug: slug, travellers: 1, leadName: "Offline Money", leadEmail: `offline_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@example.com`, leadPhone: "+919988776622" },
    })
  );
  expect(res.status).toBe(201);
  const { bookingNumber } = (await res.json()).data;
  const booking = await prisma().booking.findUniqueOrThrow({ where: { bookingNumber }, select: { id: true, totalAmount: true } });
  created.push(booking.id);
  return { bookingNumber, bookingId: booking.id, price: Number(booking.totalAmount) };
}

const patch = (bookingNumber: string, body: Record<string, unknown>) =>
  patchBooking(createMockRequest(`/api/admin/bookings/${bookingNumber}`, { method: "PATCH", token: admin, body }), {
    params: Promise.resolve({ bookingNumber }),
  });

function withKey(req: NextRequest, key: string) {
  req.headers.set("idempotency-key", key);
  return req;
}
const refund = (body: Record<string, unknown>) =>
  createRefund(withKey(createMockRequest("/api/admin/refunds", { method: "POST", token: admin, body }), `t-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`));

const statusOf = async (bookingId: string) => (await prisma().booking.findUniqueOrThrow({ where: { id: bookingId }, select: { status: true } })).status;

describe("Confirming a booking paid outside the gateway", () => {
  it("asks for the money first, then records it as a payment", async () => {
    const b = await unpaidBooking();

    const bare = await patch(b.bookingNumber, { status: "CONFIRMED" });
    expect(bare.status).toBe(409);
    expect((await bare.json()).code).toBe("PAYMENT_REQUIRED");
    expect(await statusOf(b.bookingId)).not.toBe("CONFIRMED");

    const noRef = await patch(b.bookingNumber, { status: "CONFIRMED", received: { amount: b.price, method: "bank_transfer" } });
    expect(noRef.status).toBe(400);

    const tooMuch = await patch(b.bookingNumber, { status: "CONFIRMED", received: { amount: b.price + 1, method: "cash" } });
    expect(tooMuch.status).toBe(400);

    const ok = await patch(b.bookingNumber, {
      status: "CONFIRMED",
      received: { amount: b.price, method: "bank_transfer", reference: "UTR123456789", receivedOn: "2026-12-10" },
    });
    expect(ok.status).toBe(200);
    expect(await statusOf(b.bookingId)).toBe("CONFIRMED");

    const detail = await getBooking(createMockRequest(`/api/admin/bookings/${b.bookingNumber}`, { token: admin }), {
      params: Promise.resolve({ bookingNumber: b.bookingNumber }),
    });
    const payments = (await detail.json()).data.booking.payments;
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({ amount: b.price, status: "CAPTURED", gatewayPaymentId: null });
    expect(payments[0].offline).toMatchObject({ method: "Bank transfer", reference: "UTR123456789", receivedOn: "2026-12-10" });
  });

  it("can be confirmed with nothing paid when a reason is given", async () => {
    const b = await unpaidBooking();
    const res = await patch(b.bookingNumber, { status: "CONFIRMED", noPaymentReason: "Complimentary seat for a partner" });
    expect(res.status).toBe(200);
    expect(await statusOf(b.bookingId)).toBe("CONFIRMED");
    expect(await prisma().payment.count({ where: { bookingId: b.bookingId } })).toBe(0);
  });
});

describe("Refunding money paid outside the gateway", () => {
  async function paidByHand() {
    const b = await unpaidBooking();
    const res = await patch(b.bookingNumber, { status: "CONFIRMED", received: { amount: b.price, method: "upi", reference: "UPI-998877" } });
    expect(res.status).toBe(200);
    return b;
  }

  it("asks how the team paid it back, and never calls the gateway", async () => {
    const b = await paidByHand();
    const preview = await previewRefund(createMockRequest("/api/admin/refunds/preview", { method: "POST", token: admin, body: { bookingNumber: b.bookingNumber } }));
    expect((await preview.json()).data.payment.offline).toBe(true);

    const bare = await refund({ bookingNumber: b.bookingNumber, amount: 1000 });
    expect(bare.status).toBe(400);
    const noRef = await refund({ bookingNumber: b.bookingNumber, amount: 1000, paidBack: { method: "bank_transfer" } });
    expect(noRef.status).toBe(400);

    // A partial refund paid back by hand: done at once, the guest keeps their trip.
    const part = await refund({ bookingNumber: b.bookingNumber, amount: 1000, paidBack: { method: "bank_transfer", reference: "UTR555" } });
    expect(part.status).toBe(200);
    const data = (await part.json()).data;
    expect(data.refund).toMatchObject({ status: "PROCESSED", speedProcessed: "offline", arn: "UTR555", gatewayRefundId: null });
    expect(data.payment.status).toBe("PARTIAL_REFUND");
    expect(await statusOf(b.bookingId)).toBe("CONFIRMED");
  });

  it("cancels and returns the seat as soon as the refund is recorded", async () => {
    const b = await paidByHand();
    const before = await seatsLeft();
    const res = await refund({
      bookingNumber: b.bookingNumber,
      amount: b.price - 500,
      cancelBooking: true,
      paidBack: { method: "cash" },
    });
    expect(res.status).toBe(200);
    const data = (await res.json()).data;
    expect(data.booking.status).toBe("REFUNDED");
    expect(data.refund.seatsRestored).toBe(1);
    expect(await seatsLeft()).toBe(before + 1);
    const row = await prisma().refund.findFirstOrThrow({ where: { bookingId: b.bookingId } });
    expect(Number(row.deductionAmount)).toBe(500);
  });
});
