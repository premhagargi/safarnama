import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mail = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("@/lib/email", async (original) => ({
  ...(await original<typeof import("@/lib/email")>()),
  emailConfigured: () => true,
  sendDocumentRequestEmail: mail.send,
}));

import { NextRequest } from "next/server";
import { POST as upload } from "@/app/api/documents/[token]/route";
import { GET as mine } from "@/app/api/documents/mine/route";
import { GET as bookingDocs } from "@/app/api/admin/bookings/[bookingNumber]/documents/route";
import { GET as list } from "@/app/api/admin/documents/route";
import { PATCH as decide } from "@/app/api/admin/documents/[id]/route";
import { POST as reveal } from "@/app/api/admin/documents/[id]/reveal/route";
import { GET as fileRoute } from "@/app/api/admin/documents/[id]/file/route";
import { GET as getTravellers, POST as addTraveller } from "@/app/api/user/travellers/route";
import { PATCH as editTraveller } from "@/app/api/user/travellers/[id]/route";
import { POST as postVisit } from "@/app/api/visits/route";
import { getPrisma } from "@/lib/prisma";
import { indiaDay } from "@/lib/attribution";
import { open, seal, sealText } from "@/lib/pii";
import { addDays } from "@/lib/reviews/eligibility";
import { docsUrl, readDocsToken, signDocsToken } from "@/lib/documents/link";
import { purgeDocuments } from "@/lib/documents/service";
import { runDocumentRequests } from "@/lib/documents/requests";
import { createMockRequest } from "./helpers";
import { COOKIE_NAME, signToken } from "@/lib/auth";

const prisma = () => getPrisma()!;
const admin = { sub: "admin_1", role: "SUPER_ADMIN" };
const START = addDays(indiaDay(), 40);
const packages: string[] = [];
const bookings: string[] = [];
let n = 0;

beforeAll(() => {
  process.env.PII_KEY = Buffer.alloc(32, 7).toString("base64");
});
beforeEach(() => mail.send.mockReset().mockResolvedValue(true));
afterAll(async () => {
  const docs = await prisma().travellerDocument.findMany({ where: { bookingId: { in: bookings } } });
  await prisma().documentFile.deleteMany({ where: { documentId: { in: docs.map((d) => d.id) } } });
  await prisma().travellerDocument.deleteMany({ where: { bookingId: { in: bookings } } });
  await prisma().documentRequest.deleteMany({ where: { bookingId: { in: bookings } } });
  await prisma().documentAccessLog.deleteMany({ where: { bookingId: { in: bookings } } });
  await prisma().payment.deleteMany({ where: { bookingId: { in: bookings } } });
  await prisma().booking.deleteMany({ where: { id: { in: bookings } } });
  await prisma().package.deleteMany({ where: { id: { in: packages } } });
});

async function booking(opts: { trip?: string; start?: string; status?: "CONFIRMED" | "PENDING"; travellers?: number } = {}) {
  const i = ++n;
  const slug = `${opts.trip ?? "thailand-islands-and-krabi"}--doc-${opts.start ?? START}--c${Date.now()}${i}`;
  const pkg = await prisma().package.create({
    data: { slug, name: "Docs · 1 Jan", destination: "x", durationDays: 5, durationNights: 4, priceFrom: 1000, seatsTotal: 10, seatsAvailable: 10 },
  });
  packages.push(pkg.id);
  const b = await prisma().booking.create({
    data: {
      bookingNumber: `OXD-BK-DOC-${Date.now()}-${i}`,
      userId: "admin_1",
      packageId: pkg.id,
      travellers: opts.travellers ?? 2,
      leadName: "Ravi Menon",
      leadEmail: `ravi${i}${Date.now()}@guest-mail.in`,
      leadPhone: "+919988776615",
      status: opts.status ?? "CONFIRMED",
      totalAmount: 1000,
    },
  });
  bookings.push(b.id);
  return b;
}

// The booking's own account, signed in on the site. The link alone opens nothing.
const GUEST = `${COOKIE_NAME}=${signToken({ sub: "admin_1", role: "MEMBER" })}`;
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6]);
const passport = { traveller: "0", docType: "PASSPORT", fullName: "Ravi Menon", number: "Z1234567", nationality: "Indian", dob: "1990-04-02", expiry: "2032-01-01", consent: "yes" };
let calls = 0;
async function send(bookingNumber: string, fields: Record<string, string> = {}, file: Buffer | null = JPG, token = signDocsToken(bookingNumber, START), cookie: string | null = GUEST) {
  const form = new FormData();
  for (const [k, v] of Object.entries({ ...passport, ...fields })) form.set(k, v);
  if (file) form.set("file", new File([new Uint8Array(file)], "p.jpg", { type: "image/jpeg" }));
  const req = new NextRequest("http://localhost:3000/api/documents/x", { method: "POST", body: form, headers: { "x-forwarded-for": `10.9.0.${++calls}`, ...(cookie ? { cookie } : {}) } });
  return upload(req, { params: Promise.resolve({ token }) });
}
const docOf = (bookingId: string, i = 0) => prisma().travellerDocument.findUniqueOrThrow({ where: { bookingId_travellerIndex: { bookingId, travellerIndex: i } } });
const as = (id: string) => ({ params: Promise.resolve({ id }) });

describe("Encryption", () => {
  it("opens only with the same context, and never stores the plain value", () => {
    const sealed = seal(Buffer.from("Z1234567"), "doc:a:0");
    expect(sealed.toString("latin1")).not.toContain("Z1234567");
    expect(open(sealed, "doc:a:0").toString()).toBe("Z1234567");
    expect(() => open(sealed, "doc:b:0")).toThrow();
    sealed[sealed.length - 1] ^= 1;
    expect(() => open(sealed, "doc:a:0")).toThrow();
    expect(sealText("Z1234567", "x")).not.toEqual(sealText("Z1234567", "x"));
  });
});

describe("Sending documents", () => {
  it("refuses a wrong or closed link", async () => {
    const b = await booking();
    expect((await send(b.bookingNumber, {}, JPG, "nonsense")).status).toBe(401);
    expect(readDocsToken(signDocsToken(b.bookingNumber, addDays(indiaDay(), -1)))).toBeNull();
    const pending = await booking({ status: "PENDING" });
    expect((await send(pending.bookingNumber)).status).toBe(409);
  });

  it("takes nothing from the link alone: it needs the booking's own account signed in", async () => {
    const b = await booking();
    const token = signDocsToken(b.bookingNumber, START);
    expect((await send(b.bookingNumber, {}, JPG, token, null)).status).toBe(401);
    const other = `${COOKIE_NAME}=${signToken({ sub: "someone_else", role: "MEMBER" })}`;
    expect((await send(b.bookingNumber, {}, JPG, token, other)).status).toBe(401);
    expect(await prisma().travellerDocument.count({ where: { bookingId: b.id } })).toBe(0);
  });

  it("checks the details and the file", async () => {
    const b = await booking();
    const bad: Array<[Record<string, string>, Buffer | null]> = [
      [{ docType: "VOTER_ID" }, JPG],
      [{ number: "123412341234" }, JPG],
      [{ expiry: addDays(START, 30) }, JPG],
      [{ dob: "2999-01-01" }, JPG],
      [{ consent: "" }, JPG],
      [{ traveller: "2" }, JPG],
      [{}, null],
      [{}, Buffer.from("<script>alert(1)</script>")],
    ];
    for (const [fields, file] of bad) expect((await send(b.bookingNumber, fields, file)).status).toBe(400);
    expect((await send(b.bookingNumber, {}, Buffer.concat([JPG, Buffer.alloc(4_000_000)]))).status).toBe(413);
    expect(await prisma().travellerDocument.count({ where: { bookingId: b.id } })).toBe(0);
  });

  it("stores only encrypted data, one record per traveller", async () => {
    const b = await booking();
    expect((await send(b.bookingNumber)).status).toBe(201);
    expect((await send(b.bookingNumber, { number: "M7654321" })).status).toBe(201);
    const rows = await prisma().travellerDocument.findMany({ where: { bookingId: b.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].last4).toBe("4321");
    expect(JSON.stringify(rows)).not.toMatch(/M7654321|Ravi|1990-04-02/);
    const file = await prisma().documentFile.findUniqueOrThrow({ where: { documentId: rows[0].id } });
    expect(Buffer.from(file.data).includes(JPG)).toBe(false);
  });
});

describe("In the CRM", () => {
  it("hides numbers until asked, and logs every look", async () => {
    const b = await booking();
    await send(b.bookingNumber);
    const doc = await docOf(b.id);
    const params = { params: Promise.resolve({ bookingNumber: b.bookingNumber }) };

    const status = await (await bookingDocs(createMockRequest("/x", { token: admin }), params)).text();
    expect(status).toContain("4567");
    expect(status).not.toContain("Z1234567");

    for (const res of [await reveal(createMockRequest("/x", { method: "POST" }), as(doc.id)), await fileRoute(createMockRequest("/x"), as(doc.id))]) {
      expect(res.status).toBe(401);
    }
    const shown = await reveal(createMockRequest("/x", { method: "POST", token: admin }), as(doc.id));
    expect((await shown.json()).data.number).toBe("Z1234567");
    expect(shown.headers.get("cache-control")).toBe("no-store");
    const scan = await fileRoute(createMockRequest("/x", { token: admin }), as(doc.id));
    expect(Buffer.from(await scan.arrayBuffer()).equals(JPG)).toBe(true);
    expect(scan.headers.get("content-type")).toBe("image/jpeg");

    const actions = (await prisma().documentAccessLog.findMany({ where: { documentId: doc.id } })).map((l) => l.action).sort();
    expect(actions).toEqual(["FILE", "REVEAL"]);
  });

  it("locks a checked document until it's sent back with a reason", async () => {
    const b = await booking();
    await send(b.bookingNumber);
    const doc = await docOf(b.id);
    const patch = (body: Record<string, unknown>) => decide(createMockRequest("/x", { method: "PATCH", token: admin, body }), as(doc.id));
    expect((await patch({ action: "check" })).status).toBe(200);
    expect((await send(b.bookingNumber)).status).toBe(409);
    expect((await patch({ action: "reject" })).status).toBe(400);
    expect((await patch({ action: "reject", note: "Blurred photo" })).status).toBe(200);
    expect((await send(b.bookingNumber)).status).toBe(201);
    expect((await docOf(b.id)).status).toBe("SUBMITTED");
  });

  it("lists upcoming trips abroad, not Indian trips nobody asked about", async () => {
    const abroad = await booking();
    const home = await booking({ trip: "spiti-high-desert-circuit" });
    const res = await (await list(createMockRequest("/api/admin/documents", { token: admin, searchParams: { limit: "100", q: "Ravi" } }))).json();
    const numbers = res.data.rows.map((r: { bookingNumber: string }) => r.bookingNumber);
    expect(numbers).toContain(abroad.bookingNumber);
    expect(numbers).not.toContain(home.bookingNumber);
    const link = await (await mine(createMockRequest("/api/documents/mine", { token: admin, searchParams: { booking: home.bookingNumber } }))).json();
    expect(link.data.needed).toBeNull();
  });
});

describe("What the guest's app is told", () => {
  it("says where the window stands, and why something came back only to the account that booked", async () => {
    const b = await booking({ travellers: 1 });
    const ask = async (token: { sub: string; role: string }) => (await (await mine(createMockRequest("/api/documents/mine", { token, searchParams: { booking: b.bookingNumber } }))).json()).data?.needed;
    expect((await ask({ sub: "admin_1", role: "MEMBER" })).window.state).toBe("open");
    await send(b.bookingNumber);
    expect((await ask({ sub: "admin_1", role: "MEMBER" })).window.state).toBe("done");
    await prisma().travellerDocument.update({ where: { bookingId_travellerIndex: { bookingId: b.id, travellerIndex: 0 } }, data: { status: "REJECTED", note: "Too dark" } });
    const back = await ask({ sub: "admin_1", role: "MEMBER" });
    expect(back.window.state).toBe("open");
    expect(back.people[0]).toMatchObject({ doc: "REJECTED", docNote: "Too dark" });
    expect(JSON.stringify(back)).not.toContain("Z1234567");
    expect(await ask({ sub: "someone_else", role: "MEMBER" })).toBeUndefined();
  });
});

describe("Reminders and deletion", () => {
  const to = (email: string) => mail.send.mock.calls.filter(([m]) => m.to === email).length;

  it("asks once, then at 21 and 7 days, and stops when everyone has sent", async () => {
    const b = await booking({ travellers: 1 });
    const run = (daysBefore: number) => runDocumentRequests(prisma(), 30_000, addDays(START, -daysBefore));
    await run(40);
    await Promise.all([run(39), run(39)]);
    expect(to(b.leadEmail)).toBe(1);
    await run(21);
    await run(20);
    await run(7);
    await run(3);
    expect(to(b.leadEmail)).toBe(3);

    const done = await booking({ travellers: 1 });
    await send(done.bookingNumber);
    await run(30);
    expect(to(done.leadEmail)).toBe(0);
    expect(docsUrl(b.bookingNumber, START)).toContain("/documents/");
  });

  it("asks demo-checkout guests too, but never sample, cancelled or finished bookings", async () => {
    const run = () => runDocumentRequests(prisma(), 30_000, addDays(START, -30));
    const demo = await booking({ travellers: 1 });
    await prisma().payment.create({ data: { bookingId: demo.id, amount: 1000, status: "CAPTURED", gatewayOrderId: `order_demo_${demo.id}` } });
    const cancelled = await booking({ travellers: 1 });
    await prisma().booking.update({ where: { id: cancelled.id }, data: { status: "CANCELLED" } });
    const sample = await booking({ travellers: 1 });
    await prisma().booking.update({ where: { id: sample.id }, data: { bookingNumber: `OXD-BK-DEMO-${sample.id}` } });
    const left = await booking({ travellers: 1, start: addDays(START, -31) });
    await run();
    await run();
    expect(to(demo.leadEmail)).toBe(1);
    expect(to(cancelled.leadEmail) + to(sample.leadEmail) + to(left.leadEmail)).toBe(0);
  });

  it("deletes numbers and scans 30 days after the trip, or on cancellation", async () => {
    const kept = await booking();
    const cancelled = await booking();
    await send(kept.bookingNumber);
    await send(cancelled.bookingNumber);
    await prisma().booking.update({ where: { id: cancelled.id }, data: { status: "CANCELLED" } });
    await purgeDocuments(prisma());
    expect((await docOf(kept.id)).secret).not.toBe("");
    const gone = await docOf(cancelled.id);
    expect(gone).toMatchObject({ secret: "", last4: "" });
    expect(await prisma().documentFile.count({ where: { documentId: gone.id } })).toBe(0);

    await purgeDocuments(prisma(), new Date(Date.parse(`${addDays(START, 4 + 31)}T12:00:00Z`)));
    expect((await docOf(kept.id)).purgedAt).not.toBeNull();
    expect((await reveal(createMockRequest("/x", { method: "POST", token: admin }), as(gone.id))).status).toBe(404);
  });
});

describe("Saved travellers", () => {
  const auth = { sub: "admin_1", role: "MEMBER" };
  it("never sends the number back, and keeps it when an edit leaves it blank", async () => {
    const made = await addTraveller(createMockRequest("/x", { method: "POST", token: auth, body: { fullName: "Saved One", idType: "PASSPORT", idNumber: "K9988776" } }));
    const { traveller } = (await made.json()).data;
    expect(traveller).toMatchObject({ idLast4: "8776" });
    expect(JSON.stringify(traveller)).not.toContain("K9988776");
    const row = () => prisma().savedTraveller.findUniqueOrThrow({ where: { id: traveller.id } });
    const stored = (await row()).idNumber!;
    expect(stored).not.toContain("K9988776");
    expect(await (await getTravellers(createMockRequest("/x", { token: auth }))).text()).not.toContain(stored);

    const patch = (body: Record<string, unknown>) => editTraveller(createMockRequest("/x", { method: "PATCH", token: auth, body }), { params: Promise.resolve({ id: traveller.id }) });
    await patch({ fullName: "Saved Two" });
    expect((await row()).idNumber).toBe(stored);
    expect((await patch({ idType: "AADHAAR", idNumber: "1234 1234 1234" })).status).toBe(400);
    await patch({ idNumber: "" });
    expect((await row()).idNumber).toBeNull();
    await prisma().savedTraveller.delete({ where: { id: traveller.id } });
  });

  it("never records a private link as a visited page", async () => {
    const before = await prisma().visit.count();
    for (const path of ["/documents/abc/", "/review/abc/"]) {
      await postVisit(createMockRequest("/api/visits", { method: "POST", body: { path, search: "?utm_source=x", referrer: "" } }));
    }
    expect(await prisma().visit.count()).toBe(before);
  });
});
