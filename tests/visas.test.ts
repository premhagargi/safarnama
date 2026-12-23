import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as guestUpload } from "@/app/api/documents/[token]/visa/route";
import { GET as guestDownload } from "@/app/api/documents/[token]/visa/[index]/route";
import { GET as teamFile, PATCH as teamDecide, POST as teamUpload } from "@/app/api/admin/visas/[bookingNumber]/[index]/route";
import { GET as bookingDocs } from "@/app/api/admin/bookings/[bookingNumber]/documents/route";
import { getPrisma } from "@/lib/prisma";
import { indiaDay } from "@/lib/attribution";
import { addDays } from "@/lib/reviews/eligibility";
import { signDocsToken } from "@/lib/documents/link";
import { visaRuleFor, visaDoneBy } from "@/lib/visas/rules";
import { purgeVisas } from "@/lib/visas/service";
import { OPEN_DAYS, uploadWindow } from "@/lib/documents/window";
import { findDocBooking } from "@/lib/documents/service";
import { createMockRequest } from "./helpers";
import { COOKIE_NAME, signToken } from "@/lib/auth";

const GUEST = `${COOKIE_NAME}=${signToken({ sub: "admin_1", role: "MEMBER" })}`;
const OTHER = `${COOKIE_NAME}=${signToken({ sub: "someone_else", role: "MEMBER" })}`;

const prisma = () => getPrisma()!;
const admin = { sub: "admin_1", role: "SUPER_ADMIN" };
const START = addDays(indiaDay(), 45);
const packages: string[] = [];
const bookings: string[] = [];
let n = 0;

const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6]);
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 10]);

beforeAll(() => {
  process.env.PII_KEY = Buffer.alloc(32, 5).toString("base64");
});
afterAll(async () => {
  const visas = await prisma().travellerVisa.findMany({ where: { bookingId: { in: bookings } } });
  await prisma().visaFile.deleteMany({ where: { visaId: { in: visas.map((v) => v.id) } } });
  await prisma().travellerVisa.deleteMany({ where: { bookingId: { in: bookings } } });
  await prisma().documentAccessLog.deleteMany({ where: { bookingId: { in: bookings } } });
  await prisma().booking.deleteMany({ where: { id: { in: bookings } } });
  await prisma().package.deleteMany({ where: { id: { in: packages } } });
});

async function booking(trip: string, start = START) {
  const i = ++n;
  const pkg = await prisma().package.create({
    data: { slug: `${trip}--visa-${start}--c${Date.now()}${i}`, name: "Visa test", destination: "x", durationDays: 5, durationNights: 4, priceFrom: 1000, seatsTotal: 10, seatsAvailable: 10 },
  });
  packages.push(pkg.id);
  const b = await prisma().booking.create({
    data: {
      bookingNumber: `OXD-BK-VISA-${Date.now()}-${i}`,
      userId: "admin_1",
      packageId: pkg.id,
      travellers: 2,
      leadName: "Ravi Menon",
      leadEmail: `visa${i}${Date.now()}@guest-mail.in`,
      leadPhone: "+919988776615",
      status: "CONFIRMED",
      totalAmount: 1000,
    },
  });
  bookings.push(b.id);
  return { booking: b, token: signDocsToken(b.bookingNumber, start) };
}

const upload = (token: string, fields: Record<string, string>, bytes: Uint8Array<ArrayBuffer>, name = "f.jpg", type = "image/jpeg", cookie: string | null = GUEST) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  f.set("file", new File([bytes], name, { type }));
  const req = new NextRequest(`http://localhost:3000/api/documents/${token}/visa`, { method: "POST", body: f, headers: { "x-forwarded-for": `10.40.0.${++n}`, ...(cookie ? { cookie } : {}) } });
  return guestUpload(req, { params: Promise.resolve({ token }) });
};
const at = (bookingNumber: string, index: number) => ({ params: Promise.resolve({ bookingNumber, index: String(index) }) });
const decide = (bookingNumber: string, index: number, body: Record<string, unknown>) =>
  teamDecide(createMockRequest("/x", { method: "PATCH", token: admin, body }), at(bookingNumber, index));

describe("Visa rules for Indian passports", () => {
  it("knows who applies in each country", () => {
    expect(visaRuleFor("thailand", "2027-02-10")?.route).toBe("NONE");
    expect(visaRuleFor("dubai", "2027-02-10")?.route).toBe("TEAM");
    expect(visaRuleFor("singapore", "2027-02-10")?.route).toBe("TEAM");
    expect(visaRuleFor("vietnam", "2027-02-10")?.route).toBe("GUEST");
    expect(visaRuleFor("kashmir", "2027-02-10")).toBeNull();
  });
  it("switches Malaysia to an eVISA for trips from 1 Jan 2027", () => {
    expect(visaRuleFor("malaysia", "2026-12-30")?.route).toBe("NONE");
    const rule = visaRuleFor("malaysia", "2027-01-01")!;
    expect(rule.route).toBe("GUEST");
    expect(rule.official.map((o) => o.url).join(" ")).toContain("imi.gov.my");
  });
  it("gives a done-by date before the trip", () => {
    const rule = visaRuleFor("vietnam", "2027-03-01")!;
    expect(visaDoneBy(rule, "2027-03-01") < "2027-03-01").toBe(true);
  });
});

describe("Only the booking's own account", () => {
  it("can send or download anything: the link alone opens nothing", async () => {
    const { token } = await booking("dubai-skylines-and-desert-dunes");
    expect((await upload(token, { traveller: "0", consent: "yes" }, JPG, "f.jpg", "image/jpeg", null)).status).toBe(401);
    expect((await upload(token, { traveller: "0", consent: "yes" }, JPG, "f.jpg", "image/jpeg", OTHER)).status).toBe(401);
    const nobody = await guestDownload(new NextRequest("http://localhost/x"), { params: Promise.resolve({ token, index: "0" }) });
    expect(nobody.status).toBe(401);
  });
});

describe("Visas where we apply (Dubai)", () => {
  it("takes a photo, then the team applies, uploads the visa, and the guest downloads it", async () => {
    const { booking: b, token } = await booking("dubai-skylines-and-desert-dunes");

    expect((await upload(token, { traveller: "0", consent: "yes" }, PDF, "p.pdf", "application/pdf")).status).toBe(400);
    expect((await upload(token, { traveller: "0" }, JPG)).status).toBe(400);
    expect((await upload(token, { traveller: "5", consent: "yes" }, JPG)).status).toBe(400);
    expect((await upload(token, { traveller: "0", consent: "yes" }, JPG)).status).toBe(201);

    const row = await prisma().travellerVisa.findFirstOrThrow({ where: { bookingId: b.id, travellerIndex: 0 } });
    expect(row.status).toBe("SUBMITTED");
    const stored = await prisma().visaFile.findFirstOrThrow({ where: { visaId: row.id } });
    expect(Buffer.from(stored.data).includes(Buffer.from(JPG))).toBe(false);

    const crm = await (await bookingDocs(createMockRequest("/x", { token: admin }), { params: Promise.resolve({ bookingNumber: b.bookingNumber }) })).json();
    expect(crm.data.visa.route).toBe("TEAM");
    expect(crm.data.visas[0]).toMatchObject({ travellerIndex: 0, status: "SUBMITTED", hasPhoto: true, hasVisa: false });

    const photo = await teamFile(createMockRequest("/x", { token: admin, searchParams: { kind: "PHOTO" } }), at(b.bookingNumber, 0));
    expect(photo.status).toBe(200);
    expect(Buffer.from(await photo.arrayBuffer()).equals(Buffer.from(JPG))).toBe(true);

    expect((await decide(b.bookingNumber, 0, { action: "applied" })).status).toBe(200);
    expect((await upload(token, { traveller: "0", consent: "yes" }, JPG)).status).toBe(409);
    // Not ready yet, so the guest can't download anything.
    expect((await guestDownload(new NextRequest("http://localhost/x", { headers: { cookie: GUEST } }), { params: Promise.resolve({ token, index: "0" }) })).status).toBe(404);

    const f = new FormData();
    f.set("file", new File([PDF], "visa.pdf", { type: "application/pdf" }));
    f.set("validUntil", addDays(START, 60));
    const up = await teamUpload(new NextRequest("http://localhost/x", { method: "POST", body: f, headers: { cookie: createMockRequest("/x", { token: admin }).headers.get("cookie")! } }), at(b.bookingNumber, 0));
    expect(up.status).toBe(201);

    const got = await guestDownload(new NextRequest("http://localhost/x", { headers: { cookie: GUEST } }), { params: Promise.resolve({ token, index: "0" }) });
    expect(got.status).toBe(200);
    expect(got.headers.get("cache-control")).toContain("no-store");
    expect(Buffer.from(await got.arrayBuffer()).equals(Buffer.from(PDF))).toBe(true);

    const log = await prisma().documentAccessLog.findMany({ where: { bookingId: b.id }, select: { action: true } });
    expect(log.map((l) => l.action).sort()).toEqual(["VISA_APPLIED", "VISA_PHOTO", "VISA_UPLOAD"]);
  });
});

describe("Visas the guest applies for (Vietnam)", () => {
  it("takes the guest's approved visa, which the team checks or sends back with a note", async () => {
    const { booking: b, token } = await booking("vietnam-ha-long-bay-and-hanoi");
    expect((await upload(token, { traveller: "1", consent: "yes" }, PDF, "v.pdf", "application/pdf")).status).toBe(201);

    expect((await decide(b.bookingNumber, 1, { action: "reject" })).status).toBe(400);
    expect((await decide(b.bookingNumber, 1, { action: "reject", note: "The dates don't match your trip" })).status).toBe(200);
    expect((await prisma().travellerVisa.findFirstOrThrow({ where: { bookingId: b.id, travellerIndex: 1 } })).note).toBe("The dates don't match your trip");

    expect((await upload(token, { traveller: "1", consent: "yes" }, PDF, "v.pdf", "application/pdf")).status).toBe(201);
    expect((await decide(b.bookingNumber, 1, { action: "approve" })).status).toBe(200);
    expect((await upload(token, { traveller: "1", consent: "yes" }, PDF, "v.pdf", "application/pdf")).status).toBe(409);
  });

  it("refuses a visa upload on a trip that needs none", async () => {
    const { token } = await booking("thailand-islands-and-krabi");
    expect((await upload(token, { traveller: "0", consent: "yes" }, JPG)).status).toBe(400);
  });

  it("keeps the team's routes to signed-in team members", async () => {
    const { booking: b } = await booking("vietnam-ha-long-bay-and-hanoi");
    const guest = createMockRequest("/x", { method: "PATCH", token: { sub: "admin_1", role: "MEMBER" }, body: { action: "approve" } });
    expect((await teamDecide(guest, at(b.bookingNumber, 0))).status).toBeGreaterThanOrEqual(401);
  });
});

describe("Visa clean-up", () => {
  it("deletes the files 30 days after the trip and logs it", async () => {
    const { booking: b, token } = await booking("vietnam-ha-long-bay-and-hanoi");
    await upload(token, { traveller: "0", consent: "yes" }, PDF, "v.pdf", "application/pdf");
    const row = await prisma().travellerVisa.findFirstOrThrow({ where: { bookingId: b.id } });
    expect(await purgeVisas(prisma(), new Date(row.deleteAfter.getTime() - 1000))).toBe(0);
    expect(await purgeVisas(prisma(), new Date(row.deleteAfter.getTime() + 1000))).toBeGreaterThanOrEqual(1);
    expect(await prisma().visaFile.count({ where: { visaId: row.id } })).toBe(0);
    expect((await prisma().travellerVisa.findUniqueOrThrow({ where: { id: row.id } })).purgedAt).not.toBeNull();
    expect(await prisma().documentAccessLog.count({ where: { bookingId: b.id, action: "VISA_PURGE" } })).toBe(1);
  });
});

describe("When the upload page closes", () => {
  it("closes once everything is in, opens again when something is sent back, and closes after 14 days", async () => {
    const { booking: b, token } = await booking("dubai-skylines-and-desert-dunes");
    await prisma().booking.update({ where: { id: b.id }, data: { travellers: 1 } });
    const doc = await findDocBooking(prisma(), b.bookingNumber);
    expect((await uploadWindow(prisma(), doc!)).state).toBe("open");

    // Passport and visa photo in: nothing more to send, so uploads stop.
    await prisma().travellerDocument.create({
      data: { bookingId: b.id, travellerIndex: 0, docType: "PASSPORT", secret: "x", last4: "4567", status: "SUBMITTED", consentAt: new Date(), deleteAfter: new Date(Date.now() + 9e9) },
    });
    expect((await upload(token, { traveller: "0", consent: "yes" }, JPG)).status).toBe(201);
    expect((await uploadWindow(prisma(), doc!)).state).toBe("done");
    const locked = await upload(token, { traveller: "0", consent: "yes" }, JPG);
    expect(locked.status).toBe(409);
    expect((await locked.json()).code).toBe("DONE");

    // The team sends the photo back: the page opens for that fix.
    expect((await decide(b.bookingNumber, 0, { action: "reject", note: "Needs a white background" })).status).toBe(200);
    expect((await uploadWindow(prisma(), doc!)).state).toBe("open");

    // Fourteen days on with nothing new, it has closed.
    const later = new Date(Date.now() + (OPEN_DAYS + 1) * 86_400_000);
    expect((await uploadWindow(prisma(), doc!, later)).state).toBe("expired");
    // A fresh link from us starts a new window.
    await prisma().documentRequest.upsert({ where: { bookingId: b.id }, create: { bookingId: b.id, lastSentAt: later }, update: { lastSentAt: later } });
    expect((await uploadWindow(prisma(), doc!, new Date(later.getTime() + 1000))).state).toBe("open");
    await prisma().travellerDocument.deleteMany({ where: { bookingId: b.id } });
    await prisma().documentRequest.deleteMany({ where: { bookingId: b.id } });
  });
});
