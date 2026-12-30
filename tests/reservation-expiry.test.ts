/** Bookings reserved without payment keep their seats for 48 hours, then the seats go back. */
import { describe, it, expect } from "vitest";
import { POST as createBooking } from "@/app/api/bookings/route";
import { expireLapsedHolds } from "@/lib/seat-ledger";
import { getPrisma } from "@/lib/prisma";
import { bookingRequest } from "./helpers";

const prisma = getPrisma()!;
const SLUG = "udaipur-lake-house--udr-2027-02-22--delhi";
const tag = () => `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
const phone = () => `+9193${Math.floor(10000000 + Math.random() * 89999999)}`;

describe("Unpaid reservations", () => {
  it("give their seats back after 48 hours, and not before", async () => {
    const res = await createBooking(await bookingRequest({ body: { packageSlug: SLUG, travellers: 2, leadName: "Late Payer", leadEmail: `late_${tag()}@example.com`, leadPhone: phone() } }));
    expect(res.status).toBe(201);
    const { bookingNumber } = (await res.json()).data;
    const booking = await prisma.booking.findUniqueOrThrow({ where: { bookingNumber }, include: { package: true } });
    expect(booking.expiresAt).toBeNull();
    const before = booking.package.seatsAvailable;

    await expireLapsedHolds(prisma, { packageId: booking.packageId, now: new Date(booking.createdAt.getTime() + 47 * 3_600_000) });
    expect((await prisma.booking.findUniqueOrThrow({ where: { bookingNumber } })).status).toBe("PENDING");

    await expireLapsedHolds(prisma, { packageId: booking.packageId, now: new Date(booking.createdAt.getTime() + 49 * 3_600_000) });
    expect((await prisma.booking.findUniqueOrThrow({ where: { bookingNumber } })).status).toBe("EXPIRED");
    expect((await prisma.package.findUniqueOrThrow({ where: { id: booking.packageId } })).seatsAvailable).toBeGreaterThanOrEqual(before + 2);
  });
});
