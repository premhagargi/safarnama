import { afterAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST as postVisit } from "@/app/api/visits/route";
import { GET as go } from "@/app/go/[code]/route";
import { POST as createLink } from "@/app/api/admin/links/route";
import { POST as createBooking } from "@/app/api/bookings/route";
import { POST as createInquiry } from "@/app/api/inquiries/route";
import { GET as getReport } from "@/app/api/admin/campaigns/route";
import { cleanDestination, cleanSource, cleanTag, withUtms } from "@/lib/campaign-sources";
import { isBot, newVisitorId, purgeOldVisits, readTouch } from "@/lib/attribution";
import { campaignReport } from "@/lib/admin/campaign-report";
import { csvCell } from "@/lib/admin/csv";
import { getPrisma } from "@/lib/prisma";
import { releaseBooking } from "@/lib/seat-ledger";
import { createMockRequest, bookingRequest } from "./helpers";

const prisma = () => getPrisma()!;
const admin = { sub: "admin_1", role: "SUPER_ADMIN" };
const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
const slug = "spiti-high-desert-circuit--spi-2027-07-17--delhi";
const tag = `t${Date.now()}`;
const made: string[] = [];
afterAll(async () => {
  for (const id of made) await prisma().$transaction((tx) => releaseBooking(tx, id, "CANCELLED"));
});

const visit = (search: string, opts: { referrer?: string; cookie?: string; ua?: string } = {}) =>
  postVisit(
    new NextRequest("http://localhost:3000/api/visits/", {
      method: "POST",
      headers: { "content-type": "application/json", host: "localhost:3000", "user-agent": opts.ua ?? PHONE, ...(opts.cookie ? { cookie: opts.cookie } : {}) },
      body: JSON.stringify({ path: "/tours/", search, referrer: opts.referrer ?? "" }),
    })
  );
const cookieOf = (res: Response) => /oxd_vid=[a-f0-9]{32}/.exec(res.headers.get("set-cookie") ?? "")?.[0] ?? "";
const click = (code: string, ua = PHONE) => go(new NextRequest(`http://localhost:3000/go/${code}/`, { headers: { "user-agent": ua } }), { params: Promise.resolve({ code }) });

async function book(cookie?: string) {
  const res = await createBooking(
    await bookingRequest({
      method: "POST",
      rawCookie: cookie,
      body: { packageSlug: slug, travellers: 1, leadName: "Came From", leadEmail: `from_${Math.random().toString(36).slice(2)}@example.com`, leadPhone: "+919988776612" },
    })
  );
  expect(res.status).toBe(201);
  const row = await prisma().booking.findUniqueOrThrow({ where: { bookingNumber: (await res.json()).data.bookingNumber } });
  made.push(row.id);
  return row;
}

describe("Tags and destinations", () => {
  it("gives one spelling per source", () => {
    expect(["Instagram", " insta ", "IG"].map(cleanSource)).toEqual(["instagram", "instagram", "instagram"]);
    expect(cleanTag(" Spiti  Summer! 2027 ")).toBe("spiti-summer-2027");
  });
  it("only ever sends people to our own public pages", () => {
    for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "/..//evil.com", "javascript:alert(1)", "/admin/", "/api/x", "/go/ab12cd", "tours", "", null]) {
      expect(cleanDestination(bad)).toBeNull();
    }
    expect(cleanDestination("/tours/spiti?from=delhi&utm_source=x#dates")).toBe("/tours/spiti/?from=delhi#dates");
  });
  it("keeps the page's own query when adding tags", () => {
    expect(withUtms("/tours/?from=delhi#dates", { code: "ab12cd", source: "instagram", medium: "bio", campaign: "c" })).toBe(
      "/tours/?from=delhi&utm_source=instagram&utm_medium=bio&utm_campaign=c&utm_id=ab12cd#dates"
    );
  });
  it("reads the source from tags, ad ids, then the referrer", () => {
    expect(readTouch("?utm_source=fb&utm_medium=paid&utm_campaign=X", "", "onexdestiny.com")).toMatchObject({ source: "facebook", medium: "paid", campaign: "x" });
    expect(readTouch("?gclid=1", "https://www.google.com/", "onexdestiny.com")).toMatchObject({ source: "google", medium: "paid" });
    expect(readTouch("", "https://www.google.co.in/", "onexdestiny.com")).toMatchObject({ source: "google", medium: "organic" });
    expect(readTouch("", "https://l.instagram.com/", "onexdestiny.com")).toMatchObject({ source: "instagram", medium: "social" });
    expect(readTouch("", "https://blog.example.org/x", "onexdestiny.com")).toMatchObject({ source: "blog.example.org", medium: "referral" });
    expect(readTouch("", "", "onexdestiny.com")).toMatchObject({ source: "direct" });
    expect(readTouch("", "https://www.onexdestiny.com/tours/", "onexdestiny.com")).toBeNull();
  });
  it("tells robots and link previews from people", () => {
    for (const ua of ["Googlebot/2.1", "facebookexternalhit/1.1", "WhatsApp/2.24", "curl/8", null]) expect(isBot(ua)).toBe(true);
    expect(isBot(PHONE)).toBe(false);
    expect(isBot("Mozilla/5.0 (Linux; Android 14; CUBOT X70) Chrome/130 Mobile Safari/537.36")).toBe(false);
  });
  it("never lets a campaign name run as a spreadsheet formula", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe(`"'=HYPERLINK(1)"`);
    expect(csvCell(-500)).toBe('"-500"');
  });
});

describe("From link to booking", () => {
  it("counts the click, remembers the visit, and credits the booking and enquiry", async () => {
    const made1 = await createLink(
      createMockRequest("/api/admin/links", { method: "POST", token: admin, body: { name: "Reel", path: "/tours/", source: "instagram", medium: "social", campaign: tag } })
    );
    expect(made1.status).toBe(201);
    const { code, id } = (await made1.json()).data;

    const hop = await click(code);
    expect(hop.status).toBe(302);
    const to = hop.headers.get("location")!;
    expect(to).toContain(`utm_campaign=${tag}`);
    await click(code, "WhatsApp/2.24"); // a link preview isn't a click
    await vi.waitFor(async () => expect((await prisma().linkClickDay.findFirst({ where: { linkId: id } }))?.clicks).toBe(1));

    const res = await visit(to.slice(to.indexOf("?")));
    expect(res.headers.get("set-cookie")).toMatch(/HttpOnly/i);
    const cookie = cookieOf(res);
    // A later direct visit doesn't take the credit.
    await prisma().visit.updateMany({ where: { linkCode: code }, data: { createdAt: new Date(Date.now() - 2 * 86_400_000) } });
    await visit("", { cookie });

    const booking = await book(cookie);
    const a = await prisma().attribution.findUniqueOrThrow({ where: { kind_refId: { kind: "BOOKING", refId: booking.id } } });
    expect(a).toMatchObject({ lastSource: "instagram", lastCampaign: tag, lastLinkCode: code, firstCampaign: tag });

    const enquiry = await createInquiry(createMockRequest("/api/inquiries", { method: "POST", rawCookie: cookie, body: { kind: "LEAD", name: "Asha Guest", phone: "+919988776613" } }));
    expect(enquiry.status).toBe(201);

    // Paid for real, part refunded.
    const payment = await prisma().payment.create({ data: { bookingId: booking.id, amount: 1000, status: "PARTIAL_REFUND", gatewayOrderId: `order_${tag}` } });
    await prisma().refund.create({ data: { refundNumber: `RF-${tag}`, bookingId: booking.id, paymentId: payment.id, amount: 250, status: "PROCESSED" } });
    const report = await campaignReport(prisma(), { days: 7, credit: "last", includeDemo: false });
    expect(report.rows.find((r) => r.campaign === tag)).toMatchObject({ clicks: 1, visits: 1, enquiries: 1, bookings: 1, paidBookings: 1, paid: 1000, refunded: 250, net: 750 });
  });

  it("gives first and last credit to different campaigns", async () => {
    const cookie = cookieOf(await visit(`?utm_source=youtube&utm_medium=social&utm_campaign=${tag}-first`));
    await visit(`?utm_source=google&utm_medium=paid&utm_campaign=${tag}-last`, { cookie });
    await book(cookie);
    const has = async (credit: "first" | "last", c: string) =>
      (await campaignReport(prisma(), { days: 7, credit, includeDemo: false })).rows.find((r) => r.campaign === c)?.bookings ?? 0;
    expect(await has("last", `${tag}-last`)).toBe(1);
    expect(await has("last", `${tag}-first`)).toBe(0);
    expect(await has("first", `${tag}-first`)).toBe(1);
  });

  it("leaves demo money out, and counts every other booking exactly once", async () => {
    const before = await campaignReport(prisma(), { days: 7, credit: "last", includeDemo: false });
    const b = await book();
    await prisma().payment.create({ data: { bookingId: b.id, amount: 5000, status: "CAPTURED", gatewayOrderId: `order_demo_${tag}` } });
    const after = await campaignReport(prisma(), { days: 7, credit: "last", includeDemo: false });
    expect(after.totals.paid).toBe(before.totals.paid);
    expect(after.demoBookings).toBe(before.demoBookings + 1);
    const withDemo = await campaignReport(prisma(), { days: 7, credit: "last", includeDemo: true });
    expect(withDemo.totals.bookings).toBe(after.totals.bookings + after.demoBookings);
  });

  it("still books when attribution breaks", async () => {
    const spy = vi.spyOn(prisma().visit, "findFirst").mockRejectedValue(new Error("down"));
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const b = await book(`oxd_vid=${newVisitorId()}`);
    expect(await prisma().attribution.count({ where: { refId: b.id } })).toBe(0);
    spy.mockRestore();
    log.mockRestore();
  });

  it("ignores robots, and repeats within half an hour", async () => {
    expect((await visit("?utm_source=x", { ua: "Googlebot/2.1" })).headers.get("set-cookie")).toBeNull();
    const c = `${tag}-twice`;
    const cookie = cookieOf(await visit(`?utm_source=x&utm_campaign=${c}`));
    await visit(`?utm_source=x&utm_campaign=${c}`, { cookie });
    expect(await prisma().visit.count({ where: { campaign: c } })).toBe(1);
  });

  it("sends an unknown code home", async () => {
    expect((await click("zzzzzz")).headers.get("location")).toBe("/");
  });

  it("clears old visits but keeps those that led to a booking", async () => {
    const old = new Date(Date.now() - 500 * 86_400_000);
    const [gone, kept] = [newVisitorId(), newVisitorId()];
    const row = { source: "direct", medium: "none", landingPath: "/", createdAt: old };
    await prisma().visit.createMany({ data: [{ ...row, visitorId: gone }, { ...row, visitorId: kept }] });
    await prisma().attribution.create({
      data: { kind: "INQUIRY", refId: `${tag}-kept`, visitorId: kept, firstSource: "direct", firstMedium: "none", firstAt: old, lastSource: "direct", lastMedium: "none", lastLanding: "/", lastAt: old },
    });
    await purgeOldVisits(prisma());
    expect(await prisma().visit.count({ where: { visitorId: gone } })).toBe(0);
    expect(await prisma().visit.count({ where: { visitorId: kept } })).toBe(1);
  });

  it("keeps the report to the team, and downloads as CSV", async () => {
    expect((await getReport(createMockRequest("/api/admin/campaigns"))).status).toBe(401);
    const csv = await getReport(createMockRequest("/api/admin/campaigns", { token: admin, searchParams: { format: "csv" } }));
    expect(csv.headers.get("content-type")).toContain("text/csv");
    expect(await csv.text()).toContain(tag);
  });
});
