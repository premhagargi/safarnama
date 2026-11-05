import { describe, it, expect, beforeAll } from "vitest";
import { getPrisma } from "@/lib/prisma";
import { POST as createBookingRoute } from "@/app/api/bookings/route";
import { GET as getBookingRoute } from "@/app/api/bookings/[bookingNumber]/route";
import { PATCH as patchBookingRoute } from "@/app/api/admin/bookings/[bookingNumber]/route";
import { GET as getPackageSlugRoute } from "@/app/api/packages/[slug]/route";
import { createMockRequest } from "./helpers";

describe("Bookings & Seat Allocation Engine", () => {
  beforeAll(async () => {
    const prisma = getPrisma();
    if (prisma) {
      await prisma.package.updateMany({
        where: {
          slug: {
            in: [
              "spiti-high-desert-circuit--spi-2027-06-12--delhi",
              "jaisalmer-desert-nights--jsm-2027-01-15--delhi",
              "varanasi-river-and-ritual--vns-2026-12-18--delhi",
            ],
          },
        },
        data: { seatsTotal: 12, seatsAvailable: 12, seatsOnHold: 0 },
      });
    }
  });
  it("rejects booking requests with missing required fields", async () => {
    const req = createMockRequest("/api/bookings", {
      method: "POST",
      body: { packageSlug: "spiti-high-desert-circuit--spi-2027-06-12--delhi" }, // missing lead name, email, phone
    });
    const res = await createBookingRoute(req);
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
  });

  it("rejects booking requests when seats are unavailable (overbooking guard)", async () => {
    const req = createMockRequest("/api/bookings", {
      method: "POST",
      body: {
        packageSlug: "spiti-high-desert-circuit--spi-2027-06-12--delhi",
        travellers: 9999, // impossible count
        leadName: "Overbook Tester",
        leadEmail: "overbook@test.com",
        leadPhone: "+919876543210",
      },
    });
    const res = await createBookingRoute(req);
    const json = await res.json();

    expect(res.status).toBe(400); // validated max travellers 20
    expect(json.success).toBe(false);
  });

  it("atomically decrements seats on booking creation and restores on cancellation", async () => {
    const slug = "jaisalmer-desert-nights--jsm-2027-01-15--delhi";

    // 1. Check current seats
    const pkgReq = createMockRequest(`/api/packages/${slug}`);
    const beforeRes = await getPackageSlugRoute(pkgReq, { params: Promise.resolve({ slug }) });
    const initialSeats = (await beforeRes.json()).data.seatsLeft;

    // 2. Book 2 seats
    const uniqueEmail = `pax_${Date.now()}@example.com`;
    const bookReq = createMockRequest("/api/bookings", {
      method: "POST",
      body: {
        packageSlug: slug,
        travellers: 2,
        leadName: "Gokarna Explorer",
        leadEmail: uniqueEmail,
        leadPhone: "+919988776655",
      },
    });
    const bookRes = await createBookingRoute(bookReq);
    const bookJson = await bookRes.json();

    expect(bookRes.status).toBe(201);
    expect(bookJson.success).toBe(true);
    expect(bookJson.data.bookingNumber).toMatch(/^OXD-BK-/);
    const bookingNumber = bookJson.data.bookingNumber;

    // 3. Confirm seats decremented by exactly 2
    const afterRes = await getPackageSlugRoute(pkgReq, { params: Promise.resolve({ slug }) });
    const decrementedSeats = (await afterRes.json()).data.seatsLeft;
    expect(decrementedSeats).toBe(initialSeats - 2);

    // 4. View booking confirmation details
    const confirmReq = createMockRequest(`/api/bookings/${bookingNumber}`, {
      token: { sub: "admin_override", role: "ADMIN" },
    });
    const confirmRes = await getBookingRoute(confirmReq, {
      params: Promise.resolve({ bookingNumber }),
    });
    const confirmJson = await confirmRes.json();
    expect(confirmRes.status).toBe(200);
    expect(confirmJson.data.bookingNumber).toBe(bookingNumber);
    expect(confirmJson.data.travellers).toBe(2);

    // 5. Cancel booking via Admin and verify seats are restored
    const cancelReq = createMockRequest(`/api/admin/bookings/${bookingNumber}`, {
      method: "PATCH",
      token: { sub: "admin_1", role: "ADMIN" },
      body: { status: "CANCELLED" },
    });
    const cancelRes = await patchBookingRoute(cancelReq, {
      params: Promise.resolve({ bookingNumber }),
    });
    expect(cancelRes.status).toBe(200);

    // 6. Verify seats are restored to initial count
    const restoredRes = await getPackageSlugRoute(pkgReq, { params: Promise.resolve({ slug }) });
    const restoredSeats = (await restoredRes.json()).data.seatsLeft;
    expect(restoredSeats).toBe(initialSeats);
  });

  it("handles idempotency keys to prevent duplicate booking charges", async () => {
    const slug = "varanasi-river-and-ritual--vns-2026-12-18--delhi";
    const iKey = `idempotency_test_${Date.now()}`;

    const body = {
      packageSlug: slug,
      travellers: 1,
      leadName: "Idempotent Buyer",
      leadEmail: "idempotent@test.com",
      leadPhone: "+919123412345",
      idempotencyKey: iKey,
    };

    // First attempt
    const req1 = createMockRequest("/api/bookings", { method: "POST", body });
    const res1 = await createBookingRoute(req1);
    const json1 = await res1.json();
    expect(res1.status).toBe(201);
    const firstBookingNumber = json1.data.bookingNumber;

    // Second attempt with same key
    const req2 = createMockRequest("/api/bookings", { method: "POST", body });
    const res2 = await createBookingRoute(req2);
    const json2 = await res2.json();
    expect(res2.status).toBe(200); // 200 with duplicate flag
    expect(json2.data.duplicate).toBe(true);
    expect(json2.data.bookingNumber).toBe(firstBookingNumber);
  });
});
