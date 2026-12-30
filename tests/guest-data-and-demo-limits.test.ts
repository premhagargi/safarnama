/**
 * Two holes closed on 30 Dec 2026:
 *  1. An account's phone is typed in, never checked, so it must not decide whose bookings,
 *     invoices or tickets an account sees.
 *  2. While checkout is the demo (no money taken), a booking needs a signed-in account,
 *     each account has limits, and demo-paid bookings earn no Scout points.
 */
import { describe, it, expect, beforeAll } from "vitest";
import crypto from "crypto";
import { getPrisma } from "@/lib/prisma";
import { POST as createBooking } from "@/app/api/bookings/route";
import { POST as demoPay } from "@/app/api/payments/demo/route";
import { GET as myBookings } from "@/app/api/user/bookings/route";
import { GET as myInvoice } from "@/app/api/user/bookings/[bookingNumber]/invoice/route";
import { GET as myTickets } from "@/app/api/user/tickets/route";
import { GET as myWallet } from "@/app/api/user/wallet/route";
import { demoLimitProblem, demoLimits, PAID_FOR_REAL } from "@/lib/demo-booking-limits";
import { createMockRequest, bookingRequest, memberToken } from "./helpers";

const SLUG = "udaipur-lake-house--udr-2027-02-22--delhi";
const run = () => `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
const phone = () => `+9197${Math.floor(10000000 + Math.random() * 89999999)}`;

async function book(email: string, leadPhone: string, extra: Record<string, unknown> = {}) {
  const res = await createBooking(
    await bookingRequest({ body: { packageSlug: SLUG, travellers: 1, leadName: "Lead Guest", leadEmail: email, leadPhone, ...extra } })
  );
  return { res, json: await res.json() };
}

describe("Demo checkout limits (pure)", () => {
  const limits = { bookingsPerDay: 5, travellersPerDay: 20, openReservations: 2, perNetworkPerHour: 10 };
  it("lets a normal booking through", () => {
    expect(demoLimitProblem({ bookingsToday: 1, travellersToday: 2, openReservations: 0 }, 2, limits)).toBeNull();
  });
  it("stops a third unpaid reservation", () => {
    expect(demoLimitProblem({ bookingsToday: 2, travellersToday: 2, openReservations: 2 }, 1, limits)?.code).toBe("TOO_MANY_OPEN");
  });
  it("stops the sixth booking of the day", () => {
    expect(demoLimitProblem({ bookingsToday: 5, travellersToday: 5, openReservations: 0 }, 1, limits)?.code).toBe("DAILY_LIMIT");
  });
  it("stops a booking that would pass 20 travellers in a day", () => {
    expect(demoLimitProblem({ bookingsToday: 1, travellersToday: 18, openReservations: 0 }, 3, limits)?.code).toBe("DAILY_LIMIT");
  });
  it("has the agreed defaults", () => {
    expect(demoLimits()).toMatchObject({ bookingsPerDay: 5, travellersPerDay: 20, openReservations: 2 });
  });
});

describe("Bookings and the demo checkout", () => {
  const prisma = getPrisma();

  beforeAll(async () => {
    if (!prisma) return;
    // Make sure the departure row exists, then give it room for this file's bookings.
    await book(`seed_${run()}@test.local`, phone());
    await prisma.package.updateMany({ where: { slug: SLUG }, data: { seatsTotal: 200, seatsAvailable: 200, seatsOnHold: 0 } });
  });

  it("refuses a booking from someone who isn't signed in", async () => {
    const res = await createBooking(
      await bookingRequest({
        anonymous: true,
        body: { packageSlug: SLUG, travellers: 1, leadName: "No Account", leadEmail: `anon_${run()}@test.local`, leadPhone: phone() },
      })
    );
    const json = await res.json();
    expect(res.status).toBe(401);
    expect(json.code).toBe("SIGN_IN_REQUIRED");
  });

  it("files the booking under the signed-in account", async () => {
    if (!prisma) return;
    const email = `owner_${run()}@test.local`;
    const { res, json } = await book(email, phone());
    expect(res.status).toBe(201);
    const row = await prisma.booking.findUnique({ where: { bookingNumber: json.data.bookingNumber }, select: { user: { select: { email: true } } } });
    expect(row?.user.email).toBe(email);
  });

  it("stops a third unpaid reservation on one account", async () => {
    const email = `open_${run()}@test.local`;
    expect((await book(email, phone())).res.status).toBe(201);
    expect((await book(email, phone())).res.status).toBe(201);
    const third = await book(email, phone());
    expect(third.res.status).toBe(409);
    expect(third.json.code).toBe("TOO_MANY_OPEN");
  });

  it("stops the sixth booking of the day on one account", async () => {
    const email = `daily_${run()}@test.local`;
    const token = await memberToken(email);
    for (let i = 0; i < 5; i++) {
      const { res, json } = await book(email, phone());
      expect(res.status).toBe(201);
      // Pay each one, so unpaid reservations don't trip the other limit first.
      const paid = await demoPay(createMockRequest("/api/payments/demo", { method: "POST", token, body: { bookingNumber: json.data.bookingNumber } }));
      expect(paid.status).toBe(200);
    }
    const sixth = await book(email, phone());
    expect(sixth.res.status).toBe(429);
    expect(sixth.json.code).toBe("DAILY_LIMIT");
  });

  it("gives a retry of the same booking back without counting it again", async () => {
    const email = `retry_${run()}@test.local`;
    const key = `retry-${crypto.randomUUID()}`;
    const first = await book(email, phone(), { idempotencyKey: key });
    expect(first.res.status).toBe(201);
    await book(email, phone());
    // Two open reservations now; the same key still answers with the first booking.
    const again = await book(email, phone(), { idempotencyKey: key });
    expect(again.res.status).toBe(200);
    expect(again.json.data.bookingNumber).toBe(first.json.data.bookingNumber);
  });

  it("leaves demo-paid bookings out of Scout points", async () => {
    if (!prisma) return;
    const email = `scoutdemo_${run()}@test.local`;
    const token = await memberToken(email);
    const { json } = await book(email, phone());
    const bookingNumber = json.data.bookingNumber as string;
    await demoPay(createMockRequest("/api/payments/demo", { method: "POST", token, body: { bookingNumber } }));
    const counted = await prisma.booking.findMany({ where: { bookingNumber, ...PAID_FOR_REAL }, select: { id: true } });
    expect(counted).toHaveLength(0);
    // A booking with no demo payment still counts.
    const other = await book(`scoutreal_${run()}@test.local`, phone());
    const kept = await prisma.booking.findMany({ where: { bookingNumber: other.json.data.bookingNumber, ...PAID_FOR_REAL }, select: { id: true } });
    expect(kept).toHaveLength(1);
  });
});

describe("An account's phone opens nothing", () => {
  const prisma = getPrisma();

  it("doesn't show another guest's bookings, invoice, tickets or wallet to someone who claims their phone", async () => {
    if (!prisma) return;
    const victimEmail = `victim_${run()}@test.local`;
    const victimPhone = phone();
    const victimToken = await memberToken(victimEmail);
    const { json } = await book(victimEmail, victimPhone);
    const bookingNumber = json.data.bookingNumber as string;
    await demoPay(createMockRequest("/api/payments/demo", { method: "POST", token: victimToken, body: { bookingNumber } }));
    await prisma.ticket.create({
      data: {
        ticketNumber: `OXD-TK-T-${run()}`,
        customerName: "Lead Guest",
        customerEmail: victimEmail,
        customerPhone: victimPhone,
        subject: "Victim's private question",
      },
    });

    // Someone else, whose account carries the victim's phone (as an unchecked sign-in would have saved it).
    const attackerEmail = `attacker_${run()}@test.local`;
    const attacker = await memberToken(attackerEmail);
    await prisma.user.update({ where: { id: attacker.sub }, data: { phone: victimPhone } });

    const list = await (await myBookings(createMockRequest("/api/user/bookings", { token: attacker }))).json();
    const seen = JSON.stringify(list);
    expect(seen).not.toContain(bookingNumber);

    const invoice = await myInvoice(createMockRequest(`/api/user/bookings/${bookingNumber}/invoice`, { token: attacker }), {
      params: Promise.resolve({ bookingNumber }),
    });
    expect(invoice.status).toBe(404);

    const tickets = await (await myTickets(createMockRequest("/api/user/tickets", { token: attacker }))).json();
    expect(JSON.stringify(tickets)).not.toContain("Victim's private question");

    const wallet = await (await myWallet(createMockRequest("/api/user/wallet", { token: attacker }))).json();
    expect(JSON.stringify(wallet)).not.toContain(bookingNumber);

    // The victim still sees their own booking.
    const own = await (await myBookings(createMockRequest("/api/user/bookings", { token: victimToken }))).json();
    expect(JSON.stringify(own)).toContain(bookingNumber);
  });
});
