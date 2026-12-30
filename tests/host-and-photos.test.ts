/** The host's private page, the lead guest's photo answer, and emergency numbers. */
import { describe, it, expect, afterAll } from "vitest";
import jwt from "jsonwebtoken";
import { POST as planPost } from "@/app/api/admin/departures/[id]/plan/route";
import { POST as hostLink } from "@/app/api/admin/departures/[id]/host-link/route";
import { PATCH as photos } from "@/app/api/user/bookings/[bookingNumber]/photos/route";
import { GET as myBookings } from "@/app/api/user/bookings/route";
import HostSheet from "@/app/host/[token]/page";
import { readHostToken, hostLinkClosesAt } from "@/lib/host-link";
import { manifestFor } from "@/lib/admin/departures";
import { emergencyFor } from "@/data/emergency";
import { getJwtSecret } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { createMockRequest, bookingRequest } from "./helpers";
import { POST as createBooking } from "@/app/api/bookings/route";
import { renderToStaticMarkup } from "react-dom/server";

const prisma = getPrisma()!;
const DEP = "udaipur-lake-house--udr-2027-02-22";
const ctx = { params: Promise.resolve({ id: DEP }) };
const admin = { sub: "admin_1", role: "SUPER_ADMIN" };
const tokenOf = (url: string) => url.split("/host/")[1].replace(/\/$/, "");
const sheet = async (token: string) => renderToStaticMarkup(await HostSheet({ params: Promise.resolve({ token }) }));

afterAll(async () => {
  await prisma.hostLink.deleteMany({ where: { departureId: DEP } });
  await prisma.departureHost.deleteMany({ where: { departureId: DEP } });
});

describe("Host link", () => {
  it("needs a host with a phone, opens the sheet, and stops when replaced or the host changes", async () => {
    await prisma.hostLink.deleteMany({ where: { departureId: DEP } });
    await prisma.departureHost.deleteMany({ where: { departureId: DEP } });
    expect((await hostLink(createMockRequest(`/x`, { method: "POST", token: admin, body: {} }), ctx)).status).toBe(409);

    await planPost(createMockRequest(`/x`, { method: "POST", token: admin, body: { host: { hostName: "Meera", hostPhone: "+919800000077", briefing: "Meet at City Palace gate, 8 am" } } }), ctx);
    const first = (await (await hostLink(createMockRequest(`/x`, { method: "POST", token: admin, body: {} }), ctx)).json()).data.url as string;
    const html = await sheet(tokenOf(first));
    expect(html).toContain("Host sheet for Meera");
    expect(html).toContain("Meet at City Palace gate");
    expect(html).toContain("Emergency numbers in India");
    expect(html).toContain("112");

    // A briefing edit keeps the link; copying again gives a link that also works.
    await planPost(createMockRequest(`/x`, { method: "POST", token: admin, body: { host: { hostName: "Meera", hostPhone: "+919800000077", briefing: "Gate 2 now" } } }), ctx);
    expect(await sheet(tokenOf(first))).toContain("Gate 2 now");

    // Replace: the old link stops opening, the new one opens.
    const second = (await (await hostLink(createMockRequest(`/x`, { method: "POST", token: admin, body: { replace: true } }), ctx)).json()).data.url as string;
    expect(await sheet(tokenOf(first))).toContain("open any more");
    expect(await sheet(tokenOf(second))).toContain("Host sheet for Meera");

    // A different host: every earlier link stops.
    await planPost(createMockRequest(`/x`, { method: "POST", token: admin, body: { host: { hostName: "Arjun", hostPhone: "+919800000088" } } }), ctx);
    expect(await sheet(tokenOf(second))).toContain("open any more");
  });

  it("refuses tampered or other kinds of tokens, and closes three days after the trip", async () => {
    expect(await sheet("not-a-token")).toContain("open any more");
    const review = jwt.sign({ typ: "review", bk: "OXD-BK-1" }, getJwtSecret()).replaceAll(".", "~");
    expect(readHostToken(review)).toBeNull();
    expect(hostLinkClosesAt("2027-02-26")).toBe(Math.floor(Date.parse("2027-02-26T23:59:59+05:30") / 1000) + 3 * 86_400);
  });
});

describe("Photo consent", () => {
  it("is saved at booking, changeable by the owner only, and shown to the host", async () => {
    const withRecord = await prisma.inquiry.findMany({ where: { kind: "TRIP" }, select: { subject: true } });
    const booking = await prisma.booking.findFirst({
      where: { status: "CONFIRMED", bookingNumber: { in: withRecord.map((r) => r.subject).filter((s): s is string => !!s) }, package: { slug: { startsWith: `${DEP}--` } } },
      select: { bookingNumber: true, userId: true },
    });
    expect(booking).toBeTruthy();
    const owner = await prisma.user.findUnique({ where: { id: booking!.userId! }, select: { id: true, role: true } });
    const ref = { params: Promise.resolve({ bookingNumber: booking!.bookingNumber }) };
    const me = { sub: owner!.id, role: owner!.role };

    expect((await photos(createMockRequest(`/x`, { method: "PATCH", token: me, body: {} }), ref)).status).toBe(400);
    expect((await photos(createMockRequest(`/x`, { method: "PATCH", token: { sub: "someone-else", role: "CUSTOMER" }, body: { allowed: true } }), ref)).status).toBe(401);
    expect((await photos(createMockRequest(`/x`, { method: "PATCH", token: me, body: { allowed: true } }), ref)).status).toBe(200);
    let lines = await manifestFor(prisma, DEP);
    expect(lines.find((l) => l.bookingNumber === booking!.bookingNumber && l.index === 1)?.photos).toBe("yes");
    expect(lines.filter((l) => l.index > 1).every((l) => l.photos === "ask")).toBe(true);

    const mine = (await (await myBookings(createMockRequest("/api/user/bookings", { token: me }))).json()).data.bookings;
    expect(mine.find((b: { bookingNumber: string }) => b.bookingNumber === booking!.bookingNumber).photoConsent).toBe(true);

    expect((await photos(createMockRequest(`/x`, { method: "PATCH", token: me, body: { allowed: false } }), ref)).status).toBe(200);
    lines = await manifestFor(prisma, DEP);
    expect(lines.find((l) => l.bookingNumber === booking!.bookingNumber && l.index === 1)?.photos).toBe("no");
  });
});

describe("Photo consent at checkout", () => {
  it("is off unless the guest ticks it", async () => {
    const tag = `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
    const make = async (extra: Record<string, unknown>) => {
      const res = await createBooking(await bookingRequest({ body: { packageSlug: `${DEP}--delhi`, travellers: 1, leadName: "Photo Guest", leadEmail: `photo_${tag}@example.com`, leadPhone: `+9196${Math.floor(10000000 + Math.random() * 89999999)}`, ...extra } }));
      expect(res.status).toBeLessThan(300);
      const number = (await res.json()).data.bookingNumber as string;
      return ((await prisma.inquiry.findFirst({ where: { kind: "TRIP", subject: number } }))?.payload ?? {}) as Record<string, unknown>;
    };
    expect((await make({ photoConsent: true })).photoConsent).toBe(true);
    expect((await make({})).photoConsent).toBe(false);
  });
});

describe("Emergency numbers", () => {
  it("has numbers for every destination we sell", () => {
    expect(emergencyFor("dubai").lines.map((l) => l.number)).toEqual(["999", "998", "997"]);
    expect(emergencyFor("thailand").lines[0].number).toBe("1155");
    expect(emergencyFor("spiti")).toMatchObject({ country: "India", abroad: false });
    for (const d of ["thailand", "dubai", "malaysia", "singapore", "vietnam"]) expect(emergencyFor(d).abroad).toBe(true);
  });
});
