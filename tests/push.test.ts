import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { PATCH as choose, GET as choices } from "@/app/api/user/push/choices/route";
import { DELETE as unregister, PUT as register } from "@/app/api/user/push/route";
import { PUT as look } from "@/app/api/user/looked/route";
import { allTrips } from "@/data/queries";
import { startAppSession, endAppSession, isAppClient } from "@/lib/app-session";
import { deleteAccount } from "@/lib/account-data";
import { getPrisma } from "@/lib/prisma";
import { pushBookingConfirmed, pushCancelled, pushHelpReply } from "@/lib/push/events";
import { newsOf, runLooked, type OpenDate } from "@/lib/push/looked";
import { runReminders } from "@/lib/push/reminders";
import { DEFAULTS, isAppPath, isNight, LOOKED_CONSENT, morningAfter, pick } from "@/lib/push/rules";
import { notify, tidyPush } from "@/lib/push/send";
import * as words from "@/lib/push/words";

const prisma = getPrisma()!;
const at = (clock: string, day = "2027-01-05") => new Date(`${day}T${clock}:00+05:30`);
const DAY = 86_400_000;

/* A stand-in for Expo's push service. Nothing here reaches a real phone. */
interface Sent {
  to: string;
  title: string;
  body: string;
  data: { path: string; kind: string };
  channelId: string;
  sound?: string;
  interruptionLevel?: string;
}
let sent: Sent[] = [];
let dead: string[] = [];
let down = false;
let late: string[] = [];
let service: Server;
beforeAll(async () => {
  service = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      if (down) return res.writeHead(503).end();
      const body = JSON.parse(raw);
      res.setHeader("content-type", "application/json");
      if (req.url === "/getReceipts") {
        return res.end(JSON.stringify({ data: Object.fromEntries((body.ids as string[]).map((id) => [id, late.includes(id) ? { status: "error", details: { error: "DeviceNotRegistered" } } : { status: "ok" }])) }));
      }
      const tickets = (body as Sent[]).map((m) => {
        if (dead.includes(m.to)) return { status: "error", message: "gone", details: { error: "DeviceNotRegistered" } };
        sent.push(m);
        return { status: "ok", id: `r-${m.to}` };
      });
      return res.end(JSON.stringify({ data: tickets }));
    });
  });
  await new Promise<void>((r) => service.listen(0, "127.0.0.1", r));
  process.env.PUSH_SERVICE_URL = `http://127.0.0.1:${(service.address() as AddressInfo).port}`;
});

const users: string[] = [];
const packages: string[] = [];
let n = 0;
async function guest({ phones = 1 } = {}) {
  const id = `${Date.now()}-${++n}`;
  const user = await prisma.user.create({ data: { email: `push-${id}@test.local`, name: "Asha Rao" } });
  users.push(user.id);
  const all = [];
  for (let i = 0; i < phones; i++) {
    const s = await startAppSession(prisma, user, "Test phone");
    const token = `ExponentPushToken[test-${id}-${i}]`;
    const res = await register(ask(s.accessToken, { refreshToken: s.refreshToken, token, platform: "android" }));
    expect(res.status).toBe(200);
    all.push({ ...s, token });
  }
  return { user, phones: all, token: all[0]?.accessToken ?? "" };
}
const ask = (token: string, body?: unknown) =>
  new NextRequest("http://localhost/api", { method: body ? "PUT" : "GET", ...(body ? { body: JSON.stringify(body) } : {}), headers: { "content-type": "application/json", "x-oxd-client": "app", authorization: `Bearer ${token}` } });

async function booking(userId: string, tripSlug: string, o: { start?: string; travellers?: number; status?: "CONFIRMED" | "CANCELLED"; names?: string[]; createdAt?: Date } = {}) {
  const trip = allTrips().find((t) => t.slug === tripSlug)!;
  const start = o.start ?? "2027-05-20";
  const tag = `${Date.now()}${++n}`;
  // A made-up date of a real trip, so no real departure's seats are touched.
  const pack = await prisma.package.create({ data: { slug: `${tripSlug}--t${tag}-${start}--delhi`, name: `${trip.name} · test`, destination: trip.destination, durationDays: trip.days, durationNights: trip.nights, priceFrom: 1000, seatsTotal: 10, seatsAvailable: 10 } });
  packages.push(pack.id);
  const b = await prisma.booking.create({
    data: { bookingNumber: `OXD-T-${tag}`, userId, packageId: pack.id, travellers: o.travellers ?? 1, leadName: "Asha Rao", leadEmail: "push@test.local", leadPhone: "+919800000000", status: o.status ?? "CONFIRMED", totalAmount: 1000, createdAt: o.createdAt ?? new Date(Date.now() - 30 * DAY) },
  });
  if (o.names) await prisma.inquiry.create({ data: { kind: "TRIP", name: "Asha Rao", email: "push@test.local", subject: b.bookingNumber, payload: { manifest: o.names.map((fullName) => ({ fullName })) } } });
  return b;
}
const ready = [{ title: "Hello", body: "There" }] as [words.Words];

beforeEach(() => {
  sent = [];
  dead = [];
  late = [];
  down = false;
});
afterAll(async () => {
  await prisma.inquiry.deleteMany({ where: { subject: { startsWith: "OXD-T-" }, email: "push@test.local" } });
  await prisma.ticket.deleteMany({ where: { userId: { in: users } } });
  await prisma.booking.deleteMany({ where: { userId: { in: users } } });
  await prisma.package.deleteMany({ where: { id: { in: packages } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  service.close();
});

describe("when notifications may arrive", () => {
  it("is quiet from 9 at night to 9 in the morning, India time", () => {
    expect(["08:59", "09:00", "20:59", "21:00", "00:30"].map((c) => isNight(at(c)))).toEqual([true, false, false, true, true]);
    expect(morningAfter(at("23:10")).toISOString()).toBe(at("09:00", "2027-01-06").toISOString());
    expect(morningAfter(at("02:00")).toISOString()).toBe(at("09:00").toISOString());
  });
  it("opens only screens of the app", () => {
    expect(["/booked/OXD-BK-2026-1", "/checkout/jaisalmer-desert-nights?dep=jsm-2027-02-12"].every(isAppPath)).toBe(true);
    expect(["https://evil.test", "//evil.test/a", "/admin/x", "/trip/../admin", "/trip/a?next=b"].some(isAppPath)).toBe(false);
  });
});

describe("the words", () => {
  const facts = { place: "Jaisalmer", destination: "jaisalmer", dates: "12 to 15 Feb", price: "₹18,900", less: "₹2,000", city: "Delhi", seats: 4, day: "Fri 12 Feb", name: "Vikram", what: "passport", by: "1 Jan", count: 3, time: "2:15 pm", from: "Delhi", at: "the haveli", first: "Sunrise on the dunes", number: "T-1", country: "Vietnam" };
  const all = Object.entries(words).flatMap(([k, v]) => (typeof v === "function" ? (v as (f: unknown) => words.Words[])({ ...facts, day: k === "tomorrowsPlan" ? 2 : facts.day }).map((w) => [k, w] as const) : []));

  it("fit a lock screen, and name nothing we call ourselves any more", () => {
    expect(all.length).toBeGreaterThan(35);
    for (const [k, w] of all) {
      expect(w.title.length, `${k}: ${w.title}`).toBeLessThanOrEqual(48);
      expect(w.body.length, `${k}: ${w.body}`).toBeLessThanOrEqual(125);
      expect(`${w.title} ${w.body}`).not.toMatch(/undefined|—|Safarnama|flight/i);
    }
  });
  it("carry the fact in every playful line", () => {
    for (const [k, w] of all) {
      const text = `${w.title} ${w.body}`;
      if (k === "priceDropped") expect(text).toMatch(/₹18,900.*12 to 15 Feb/);
      if (k === "seatsLow") expect(text).toMatch(/4 seats left[\s\S]*Fri 12 Feb/);
      if (k === "newDate") expect(text).toMatch(/12 to 15 Feb/);
      if (k === "leftCheckout") expect(text).toMatch(/12 to 15 Feb/);
    }
  });
  it("never put money, a document or a reason for private things on a lock screen", () => {
    for (const [k, w] of all) if (/refund|cancel|sentBack|visa|document/i.test(k)) expect(`${w.title} ${w.body}`).not.toMatch(/₹|\d{4,}/);
  });
  it("give the same guest the same version", () => expect(pick(["a", "b", "c"], "k")).toBe(pick(["a", "b", "c"], "k")));
});

describe("sending", () => {
  const note = (userId: string, key: string, more = {}) => ({ key: `${key}-${userId}`, kind: "bookings" as const, userId, words: ready, path: "/booked/OXD-1", atNight: "wait" as const, ...more });

  it("reaches every phone once, however often it's asked", async () => {
    const { user } = await guest({ phones: 2 });
    expect(await notify(prisma, note(user.id, "a"), at("11:00"))).toBe("sent");
    expect(await notify(prisma, note(user.id, "a"), at("11:01"))).toBe("already");
    expect(sent).toHaveLength(2);
    const both = await Promise.all([1, 2, 3].map(() => notify(prisma, note(user.id, "race"), at("12:00"))));
    expect(both.filter((r) => r === "sent")).toHaveLength(1);
    expect(sent).toHaveLength(4);
  });
  it("holds what comes at night until morning, and drops what the email already has", async () => {
    const { user } = await guest();
    const night = new Date(Date.UTC(2027, 0, 5, 18, 0)); // 11:30 pm in India
    expect(await notify(prisma, note(user.id, "wait"), night)).toBe("held");
    expect(await notify(prisma, note(user.id, "drop", { atNight: "drop" }), night)).toBe("dropped");
    expect(sent).toHaveLength(0);
    expect((await tidyPush(prisma, new Date(night.getTime() + 60_000))).sent).toBe(0);
    await tidyPush(prisma, at("10:00", "2027-01-06"));
    await tidyPush(prisma, at("10:05", "2027-01-06"));
    expect(sent).toHaveLength(1);
    expect(await notify(prisma, note(user.id, "hush", { atNight: "hush", kind: "help" }), night)).toBe("sent");
    expect(sent[1]).toMatchObject({ channelId: "hush", interruptionLevel: "passive" });
    expect(sent[1].sound).toBeUndefined();
  });
  it("tries again when the service was down, and doesn't chase old news", async () => {
    const { user } = await guest();
    down = true;
    expect(await notify(prisma, note(user.id, "down"), at("11:00"))).toBe("failed");
    down = false;
    await tidyPush(prisma, at("10:00", "2027-01-07"));
    expect(sent).toHaveLength(0);
    await tidyPush(prisma, at("10:00", "2027-01-06"));
    expect(sent).toHaveLength(1);
  });
  it("forgets a phone that deleted the app, told now or later", async () => {
    const { user, phones } = await guest({ phones: 2 });
    dead = [phones[0].token];
    expect(await notify(prisma, note(user.id, "dead"), new Date())).toMatch(/sent|held/);
    if (sent.length === 0) await tidyPush(prisma, morningAfter(new Date(Date.now() + 60_000)));
    expect(await prisma.pushDevice.count({ where: { userId: user.id } })).toBe(1);
    late = [`r-${phones[1].token}`];
    await prisma.pushMessage.updateMany({ where: { userId: user.id }, data: { sentAt: new Date(Date.now() - 3_600_000) } });
    await tidyPush(prisma);
    expect(await prisma.pushDevice.count({ where: { userId: user.id } })).toBe(0);
  });
});

describe("phones", () => {
  it("are removed at sign-out, and move to the guest who signs in next", async () => {
    const a = await guest();
    const b = await guest({ phones: 0 });
    const s = await startAppSession(prisma, b.user, "Same phone");
    await register(ask(s.accessToken, { refreshToken: s.refreshToken, token: a.phones[0].token, platform: "ios" }));
    expect(await prisma.pushDevice.findMany({ where: { token: a.phones[0].token }, select: { userId: true } })).toEqual([{ userId: b.user.id }]);
    await endAppSession(prisma, s.refreshToken!);
    expect(await prisma.pushDevice.count({ where: { token: a.phones[0].token } })).toBe(0);
    expect(await notify(prisma, { key: `x-${b.user.id}`, kind: "bookings", userId: b.user.id, words: ready, path: "/booked/A", atNight: "wait" })).toBe("no-phone");
  });
  it("can't be registered with someone else's session, or a made-up address", async () => {
    const a = await guest();
    const b = await guest();
    expect((await register(ask(b.token, { refreshToken: a.phones[0].refreshToken, token: "ExponentPushToken[aaaaaaaaaaaa]", platform: "ios" }))).status).toBe(401);
    expect((await register(ask(a.token, { refreshToken: a.phones[0].refreshToken, token: "https://evil.test", platform: "ios" }))).status).toBe(400);
    expect((await unregister(ask(a.token, { refreshToken: a.phones[0].refreshToken }))).status).toBe(200);
    expect(await prisma.pushDevice.count({ where: { userId: a.user.id } })).toBe(0);
    expect(isAppClient(ask(a.token))).toBe(true);
  });
  it("go with the account when it's deleted, even when bookings must be kept", async () => {
    const g = await guest();
    await booking(g.user.id, "jaisalmer-desert-nights");
    await deleteAccount(prisma, g.user.id);
    expect(await prisma.appSession.count({ where: { userId: g.user.id } })).toBe(0);
    expect(await prisma.pushDevice.count({ where: { userId: g.user.id } })).toBe(0);
  });
});

describe("what the guest chose", () => {
  it("stops a kind they switched off", async () => {
    const g = await guest();
    expect((await (await choices(ask(g.token))).json()).data.choices).toEqual(DEFAULTS);
    expect((await choose(ask(g.token, { travel: false }))).status).toBe(200);
    expect(await notify(prisma, { key: `t-${g.user.id}`, kind: "travel", userId: g.user.id, words: ready, path: "/booked/A", atNight: "wait" }, at("11:00"))).toBe("off");
    expect(await notify(prisma, { key: `b-${g.user.id}`, kind: "bookings", userId: g.user.id, words: ready, path: "/booked/A", atNight: "wait" }, at("11:00"))).toBe("sent");
  });
  it("turns trip news on only with a yes to today's words, and keeps that yes", async () => {
    const g = await guest();
    expect((await choose(ask(g.token, { looked: true }))).status).toBe(409);
    expect((await choose(ask(g.token, { looked: true, agreed: "Something older" }))).status).toBe(409);
    expect((await choose(ask(g.token, { looked: true, agreed: LOOKED_CONSENT }))).status).toBe(200);
    const row = await prisma.pushChoices.findUniqueOrThrow({ where: { userId: g.user.id } });
    expect(row.lookedWords).toBe(LOOKED_CONSENT);
    expect(row.lookedAt).not.toBeNull();
    expect((await choose(ask(g.token, { nonsense: true }))).status).toBe(400);
  });
});

describe("bookings, documents and leaving", () => {
  it("tells them a booking is confirmed or cancelled, once, and a reply opens the conversation", async () => {
    const g = await guest();
    const b = await booking(g.user.id, "jaisalmer-desert-nights");
    const night = isNight(new Date());
    expect(await pushBookingConfirmed(prisma, b.id)).toBe(night ? "dropped" : "sent");
    expect(await pushCancelled(prisma, b.id)).toBeNull();
    await prisma.booking.update({ where: { id: b.id }, data: { status: "CANCELLED" } });
    expect(await pushCancelled(prisma, b.id)).toBe(night ? "held" : "sent");
    expect(await pushCancelled(prisma, b.id)).toBe("already");
    const t = await prisma.ticket.create({ data: { ticketNumber: `OXD-T-${Date.now()}`, userId: g.user.id, customerName: "Asha", customerEmail: "push@test.local", subject: "Hi" } as never });
    sent = [];
    expect(await pushHelpReply(prisma, t.id, "m1")).toBe("sent");
    expect(sent[0].data.path).toBe(`/help/${t.ticketNumber}`);
  });
  it("asks for a missing passport by first name, not on a day an email went", async () => {
    process.env.PII_KEY ??= "0".repeat(64);
    const g = await guest();
    const b = await booking(g.user.id, "thailand-islands-and-krabi", { start: "2027-06-20", travellers: 2, names: ["Asha Rao", "Vikram Shah"] });
    await prisma.travellerDocument.create({ data: { bookingId: b.id, travellerIndex: 0, docType: "PASSPORT", secret: "x", last4: "1234", status: "SUBMITTED", consentAt: new Date(), deleteAfter: new Date(Date.now() + DAY) } });
    const mine = () => prisma.pushMessage.findMany({ where: { userId: g.user.id }, orderBy: { createdAt: "asc" } });
    await runReminders(prisma, "2027-04-01");
    expect(await mine()).toHaveLength(0);
    await prisma.documentRequest.create({ data: { bookingId: b.id, lastSentAt: new Date("2027-06-10T10:00:00+05:30") } });
    await runReminders(prisma, "2027-06-10");
    expect(await mine()).toHaveLength(0);
    await runReminders(prisma, "2027-06-11");
    await runReminders(prisma, "2027-06-11");
    const [one, ...rest] = await mine();
    expect(rest).toHaveLength(0);
    expect(`${one.title} ${one.body}`).toMatch(/Vikram’s/);
    expect(`${one.title} ${one.body}`).not.toMatch(/Shah|1234/);
    expect(one.path).toBe(`/documents/${b.bookingNumber}`);
    await prisma.travellerDocument.deleteMany({ where: { bookingId: b.id } });
    await prisma.documentRequest.deleteMany({ where: { bookingId: b.id } });
  });
  it("reminds them the day before they set off, not the day before the trip's first date", async () => {
    const g = await guest();
    const trip = allTrips().find((t) => /^Day 0/.test(t.transit?.delhi?.[0]?.depart ?? ""))!;
    await booking(g.user.id, trip.slug, { start: "2027-05-20" });
    await runReminders(prisma, "2027-05-19");
    expect(await prisma.pushMessage.count({ where: { userId: g.user.id } })).toBe(0);
    await runReminders(prisma, "2027-05-18");
    const [m] = await prisma.pushMessage.findMany({ where: { userId: g.user.id } });
    expect(m.kind).toBe("travel");
    expect(m.body).toContain(trip.transit!.delhi![0].from);
  });
});

describe("trips they looked at", () => {
  const open = (o: Partial<OpenDate> = {}): OpenDate => ({ id: "d1", start: "2027-02-12", end: "2027-02-15", price: 20_000, seats: 9, ...o });
  const looked = { tripSlug: "x", city: "delhi", priceSeen: 20_000, datesSeen: ["d1"], departureId: null, leftCheckoutAt: null };
  const now = at("10:00");

  it("speaks only when something is new and true", () => {
    expect(newsOf(looked, [open(), open({ id: "d2" })].slice(0, 1), now)).toBeNull();
    expect(newsOf(looked, [open({ price: 19_800 })], now)).toBeNull();
    expect(newsOf(looked, [open({ price: 18_000 })], now)).toMatchObject({ why: "price", less: 2000 });
    expect(newsOf(looked, [open({ price: 22_000 })], now)).toBeNull();
    // A cheaper date that wasn't there before is a new date, not a price drop.
    expect(newsOf(looked, [open(), open({ id: "d2", price: 15_000 })], now)).toMatchObject({ why: "date", date: { id: "d2" } });
    expect(newsOf({ ...looked, datesSeen: ["d1", "d2"] }, [open({ seats: 3 }), open({ id: "d2" })], now)).toBeNull();
    expect(newsOf({ ...looked, departureId: "d1" }, [open({ seats: 3 })], now)).toMatchObject({ why: "seats" });
    const left = (h: number) => ({ ...looked, departureId: "d1", leftCheckoutAt: new Date(now.getTime() - h * 3_600_000) });
    expect(newsOf(left(3), [open()], now)).toBeNull();
    expect(newsOf(left(24), [open()], now)).toMatchObject({ why: "checkout" });
    expect(newsOf(left(24 * 6), [open()], now)).toBeNull();
  });

  it("remembers nothing without a yes, sends once a week at most, and forgets on no", async () => {
    const g = await guest();
    const slugs = ["jaisalmer-desert-nights", "udaipur-lake-house"];
    const put = (body: unknown) => look(ask(g.token, body)).then((r) => r.json());
    expect((await put({ trips: slugs, city: "delhi" })).data.remembered).toBe(0);
    await choose(ask(g.token, { looked: true, agreed: LOOKED_CONSENT }));
    expect((await put({ trips: slugs, city: "delhi" })).data.remembered).toBeGreaterThan(0);
    // The price they saw was ₹5,000 higher than today's, for every trip.
    for (const t of await prisma.lookedTrip.findMany({ where: { userId: g.user.id } })) await prisma.lookedTrip.update({ where: { userId_tripSlug: { userId: g.user.id, tripSlug: t.tripSlug } }, data: { priceSeen: t.priceSeen + 5000 } });
    const mine = () => prisma.pushMessage.findMany({ where: { userId: g.user.id, kind: "looked" } });
    const today = new Date().toISOString().slice(0, 10);
    await runLooked(prisma, at("23:00", today));
    expect(await mine()).toHaveLength(0);
    await runLooked(prisma, at("10:00", today));
    await runLooked(prisma, at("10:00", today));
    const [m, ...more] = await mine();
    expect(more).toHaveLength(0);
    expect(`${m.title} ${m.body}`).toContain("₹5,000");
    expect(m.path).toMatch(/^\/trip\//);
    await choose(ask(g.token, { looked: false }));
    expect(await prisma.lookedTrip.count({ where: { userId: g.user.id } })).toBe(0);
  });

  it("stops once they've booked that trip", async () => {
    const g = await guest();
    await choose(ask(g.token, { looked: true, agreed: LOOKED_CONSENT }));
    await look(ask(g.token, { trips: ["jaisalmer-desert-nights"], city: "delhi" }));
    await prisma.lookedTrip.updateMany({ where: { userId: g.user.id }, data: { priceSeen: 999_999 } });
    await booking(g.user.id, "jaisalmer-desert-nights");
    await runLooked(prisma, at("10:00", new Date().toISOString().slice(0, 10)));
    expect(await prisma.pushMessage.count({ where: { userId: g.user.id, kind: "looked" } })).toBe(0);
    expect(await prisma.lookedTrip.count({ where: { userId: g.user.id } })).toBe(0);
  });
});
