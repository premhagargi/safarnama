import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as createBookingRoute } from "@/app/api/bookings/route";
import { GET as listMessages } from "@/app/api/admin/whatsapp/messages/route";
import { POST as retryRoute } from "@/app/api/admin/whatsapp/messages/[id]/retry/route";
import { POST as testRoute } from "@/app/api/admin/whatsapp/test/route";
import { GET as setupRoute } from "@/app/api/admin/whatsapp/route";
import { GET as verifyWebhook, POST as postWebhook } from "@/app/api/webhooks/whatsapp/route";
import { getPrisma } from "@/lib/prisma";
import { confirmBooking, releaseBooking } from "@/lib/seat-ledger";
import {
  consentFor,
  deliver,
  enqueue,
  notifyBookingConfirmed,
  notifyTicketClosed,
  notifyTicketReply,
  recordOptIn,
  remindUnpaidHolds,
  retryMessage,
  sweepStuck,
} from "@/lib/whatsapp/outbox";
import { signMetaBody } from "@/lib/whatsapp/webhook";
import { createMockRequest, bookingRequest } from "./helpers";

// A departure no other test books.
const slug = "rann-salt-and-craft--knd-2027-02-19--delhi";
const admin = { sub: "admin_1", role: "SUPER_ADMIN" };
const prisma = () => getPrisma()!;
const created: string[] = [];

const ENV_KEYS = [
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_PHONE_NUMBER_ID",
  "WHATSAPP_TEST_NUMBERS",
  "WHATSAPP_SEND_MODE",
  "WHATSAPP_APP_SECRET",
  "WHATSAPP_VERIFY_TOKEN",
] as const;
const saved: Record<string, string | undefined> = {};

let fetchMock: ReturnType<typeof vi.fn>;
let nextMetaId = 0;

function metaOk() {
  nextMetaId += 1;
  return new Response(JSON.stringify({ messages: [{ id: `wamid.test${Date.now()}${nextMetaId}` }] }), { status: 200 });
}
function metaError(code: number, details = "x") {
  return new Response(JSON.stringify({ error: { code, message: "err", error_data: { details } } }), { status: 400 });
}

/** A random Indian mobile, so each test owns its consent record. */
const phone = () => `+9198${Math.floor(10_000_000 + Math.random() * 89_999_999)}`;

function testMode(numbers: string[]) {
  process.env.WHATSAPP_ACCESS_TOKEN = "test-token";
  process.env.WHATSAPP_PHONE_NUMBER_ID = "1234567890";
  process.env.WHATSAPP_TEST_NUMBERS = numbers.join(",");
  delete process.env.WHATSAPP_SEND_MODE;
}

beforeEach(() => {
  for (const k of ENV_KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
  fetchMock = vi.fn(async () => metaOk());
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

afterAll(async () => {
  for (const id of created) await prisma().$transaction((tx) => releaseBooking(tx, id, "CANCELLED"));
});

async function booking(leadPhone: string, opts: { whatsappUpdates?: boolean; confirm?: boolean; travellers?: number } = {}) {
  const res = await createBookingRoute(
    await bookingRequest({
      method: "POST",
      body: {
        packageSlug: slug,
        travellers: opts.travellers ?? 1,
        leadName: "Asha Rao",
        leadEmail: `wa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@example.com`,
        leadPhone,
        whatsappUpdates: opts.whatsappUpdates ?? true,
      },
    })
  );
  expect(res.status).toBe(201);
  const { bookingNumber } = (await res.json()).data;
  const b = await prisma().booking.findUniqueOrThrow({ where: { bookingNumber }, select: { id: true } });
  created.push(b.id);
  if (opts.confirm !== false) await prisma().$transaction((tx) => confirmBooking(tx, b.id));
  return { bookingNumber, bookingId: b.id };
}

type SentBody = { to: string; template: { name: string; components: { parameters: { text: string }[] }[] } };
const sentBodies = () =>
  fetchMock.mock.calls.map(([, init]) => JSON.parse(String((init as RequestInit).body)) as SentBody);

const withKey = (req: Request, key = `k-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`) => {
  req.headers.set("idempotency-key", key);
  return req as never;
};

describe("Consent", () => {
  it("records the opt-in from the checkout box, and nothing without it", async () => {
    const yes = phone();
    const no = phone();
    await booking(yes, { confirm: false });
    await booking(no, { whatsappUpdates: false, confirm: false });
    expect(await consentFor(prisma(), yes)).toBe("opted_in");
    expect(await consentFor(prisma(), no)).toBe("none");
  });

  it("sends nothing to a guest who didn't tick the box", async () => {
    const p = phone();
    testMode([p]);
    const b = await booking(p, { whatsappUpdates: false });
    expect(await notifyBookingConfirmed(prisma(), b.bookingId)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("Booking confirmation", () => {
  it("records but doesn't send while WhatsApp isn't connected", async () => {
    const b = await booking(phone());
    const row = await notifyBookingConfirmed(prisma(), b.bookingId);
    expect(row?.status).toBe("SKIPPED");
    expect(row?.reason).toMatch(/isn't connected/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("in test mode, only reaches numbers on the test list", async () => {
    const listed = phone();
    testMode([listed]);
    const other = await booking(phone());
    const skipped = await notifyBookingConfirmed(prisma(), other.bookingId);
    expect(skipped?.status).toBe("SKIPPED");
    expect(skipped?.reason).toMatch(/test list/);
    expect(fetchMock).not.toHaveBeenCalled();

    const mine = await booking(listed, { travellers: 2 });
    const sent = await notifyBookingConfirmed(prisma(), mine.bookingId);
    expect(sent?.status).toBe("SENT");
    expect(sent?.waMessageId).toMatch(/^wamid\./);
    const [body] = sentBodies();
    expect(body.to).toBe(listed.replace("+", ""));
    expect(body.template.name).toBe("booking_confirmed");
    const params = body.template.components[0].parameters.map((p: { text: string }) => p.text);
    expect(params[0]).toBe("Asha");
    expect(params[1]).toBe(mine.bookingNumber);
    expect(params[3]).toBe("19 Feb 2027");
    expect(params[4]).toBe("2 travellers");
  });

  it("messages the guest once, however many times confirmation fires", async () => {
    const p = phone();
    testMode([p]);
    const b = await booking(p);
    const [a, c, d] = await Promise.all([
      notifyBookingConfirmed(prisma(), b.bookingId),
      notifyBookingConfirmed(prisma(), b.bookingId),
      notifyBookingConfirmed(prisma(), b.bookingId),
    ]);
    expect(new Set([a?.id, c?.id, d?.id]).size).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("explains Meta's refusal in plain words, and sends again on retry", async () => {
    const p = phone();
    testMode([p]);
    fetchMock.mockImplementationOnce(async () => metaError(132001));
    const b = await booking(p);
    const failed = await notifyBookingConfirmed(prisma(), b.bookingId);
    expect(failed?.status).toBe("FAILED");
    expect(failed?.reason).toMatch(/booking_confirmed.*template/);

    const res = await retryRoute(withKey(createMockRequest(`/api/admin/whatsapp/messages/${failed!.id}/retry`, { method: "POST", token: admin })), {
      params: Promise.resolve({ id: failed!.id }),
    });
    expect(res.status).toBe(200);
    expect((await res.json()).data.message.status).toBe("SENT");

    // Retrying a message that already went out does nothing.
    const again = await retryMessage(prisma(), failed!.id);
    expect(again?.status).toBe("SENT");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("Payment reminders", () => {
  it("sends one reminder when an unpaid hold is about to lapse", async () => {
    const p = phone();
    testMode([p]);
    const b = await booking(p, { confirm: false });
    const now = new Date();
    await prisma().booking.update({
      where: { id: b.bookingId },
      data: { createdAt: new Date(now.getTime() - 10 * 60_000), expiresAt: new Date(now.getTime() + 4 * 60_000) },
    });

    await remindUnpaidHolds(prisma(), now);
    await remindUnpaidHolds(prisma(), now);
    const rows = await prisma().whatsAppMessage.findMany({ where: { bookingId: b.bookingId, kind: "PAYMENT_REMINDER" } });
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("SENT");
    const body = sentBodies().find((x) => x.template.name === "payment_reminder")!;
    const params = body.template.components[0].parameters.map((x: { text: string }) => x.text);
    expect(params[1]).toBe("1 seat");
    expect(params[4]).toMatch(/\/book\/rann-salt-and-craft\/$/);
  });

  it("leaves a fresh hold alone", async () => {
    const p = phone();
    testMode([p]);
    const b = await booking(p, { confirm: false });
    await remindUnpaidHolds(prisma(), new Date());
    expect(await prisma().whatsAppMessage.count({ where: { bookingId: b.bookingId } })).toBe(0);
  });
});

describe("Delivery receipts and STOP", () => {
  it("refuses unsigned webhooks and answers Meta's subscription check", async () => {
    process.env.WHATSAPP_APP_SECRET = "app-secret";
    process.env.WHATSAPP_VERIFY_TOKEN = "verify-me";
    const bad = await postWebhook(createMockRequest("/api/webhooks/whatsapp", { method: "POST", body: { object: "whatsapp_business_account" } }));
    expect(bad.status).toBe(401);

    const ok = await verifyWebhook(
      createMockRequest("/api/webhooks/whatsapp", { searchParams: { "hub.mode": "subscribe", "hub.verify_token": "verify-me", "hub.challenge": "12345" } })
    );
    expect(ok.status).toBe(200);
    expect(await ok.text()).toBe("12345");
    const wrong = await verifyWebhook(
      createMockRequest("/api/webhooks/whatsapp", { searchParams: { "hub.mode": "subscribe", "hub.verify_token": "nope", "hub.challenge": "1" } })
    );
    expect(wrong.status).toBe(403);
  });

  it("moves a message forward to read, never back, and STOP opts the number out", async () => {
    const p = phone();
    testMode([p]);
    process.env.WHATSAPP_APP_SECRET = "app-secret";
    const b = await booking(p);
    const sent = (await notifyBookingConfirmed(prisma(), b.bookingId))!;

    const post = async (value: unknown) => {
      const raw = JSON.stringify({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value }] }] });
      const req = new Request("http://localhost:3000/api/webhooks/whatsapp", {
        method: "POST",
        body: raw,
        headers: { "x-hub-signature-256": signMetaBody("app-secret", raw), "content-type": "application/json" },
      });
      const res = await postWebhook(req as never);
      expect(res.status).toBe(200);
    };
    const ts = String(Math.floor(Date.now() / 1000));
    await post({ statuses: [{ id: sent.waMessageId, status: "read", timestamp: ts }] });
    await post({ statuses: [{ id: sent.waMessageId, status: "delivered", timestamp: ts }] });
    const row = await prisma().whatsAppMessage.findUniqueOrThrow({ where: { id: sent.id } });
    expect(row.status).toBe("READ");
    expect(row.readAt).not.toBeNull();

    await post({ messages: [{ from: p.replace("+", ""), type: "text", text: { body: "Stop" } }] });
    expect(await consentFor(prisma(), p)).toBe("opted_out");
    const b2 = await booking(p, { whatsappUpdates: false });
    expect(await notifyBookingConfirmed(prisma(), b2.bookingId)).toBeNull();

    // Ticking the box on a new booking is a fresh yes.
    await recordOptIn(prisma(), p, "booking:test");
    expect(await consentFor(prisma(), p)).toBe("opted_in");
  });
});

describe("Support updates", () => {
  it("tells an opted-in guest about a reply once, and about the close", async () => {
    const p = phone();
    testMode([p]);
    await recordOptIn(prisma(), p, "test");
    const ticket = await prisma().ticket.create({
      data: {
        ticketNumber: `OXD-TK-WA-${Date.now()}${Math.floor(Math.random() * 1000)}`,
        customerName: "Ravi Menon",
        customerEmail: "ravi@example.com",
        customerPhone: p,
        subject: "Pickup point",
      },
    });
    const msgId = `msg-${ticket.id}`;
    const reply = await notifyTicketReply(prisma(), ticket.id, msgId);
    await notifyTicketReply(prisma(), ticket.id, msgId);
    expect(reply?.status).toBe("SENT");
    expect(reply?.kind).toBe("TICKET_REPLY");
    const params = sentBodies()[0].template.components[0].parameters.map((x: { text: string }) => x.text);
    expect(params[0]).toBe("Ravi");
    expect(params[2]).toContain(`/support/${ticket.ticketNumber}?t=`);

    expect(await notifyTicketClosed(prisma(), ticket.id)).toBeNull(); // not closed yet
    await prisma().ticket.update({ where: { id: ticket.id }, data: { status: "CLOSED", closedAt: new Date() } });
    expect((await notifyTicketClosed(prisma(), ticket.id))?.status).toBe("SENT");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await prisma().ticket.delete({ where: { id: ticket.id } });
  });
});

describe("Stuck messages", () => {
  it("sends a row nobody reached, and never resends one that may have gone out", async () => {
    const p = phone();
    testMode([p]);
    await recordOptIn(prisma(), p, "test");
    const old = new Date(Date.now() - 10 * 60_000);
    const { row: unclaimed } = await enqueue(prisma(), {
      dedupeKey: `test-stuck-a:${p}`,
      kind: "BOOKING_CONFIRMED",
      toPhone: p,
      template: "booking_confirmed",
      params: ["A", "B", "C", "D", "E"],
    });
    const { row: claimed } = await enqueue(prisma(), {
      dedupeKey: `test-stuck-b:${p}`,
      kind: "BOOKING_CONFIRMED",
      toPhone: p,
      template: "booking_confirmed",
      params: ["A", "B", "C", "D", "E"],
    });
    await prisma().$executeRaw`UPDATE "WhatsAppMessage" SET "createdAt" = ${old}, "updatedAt" = ${old} WHERE id = ${unclaimed.id}`;
    await prisma().$executeRaw`UPDATE "WhatsAppMessage" SET "createdAt" = ${old}, "updatedAt" = ${old}, attempts = 1 WHERE id = ${claimed.id}`;

    await sweepStuck(prisma());
    const a = await prisma().whatsAppMessage.findUniqueOrThrow({ where: { id: unclaimed.id } });
    const c = await prisma().whatsAppMessage.findUniqueOrThrow({ where: { id: claimed.id } });
    expect(a.status).toBe("SENT");
    expect(c.status).toBe("FAILED");
    expect(c.reason).toMatch(/couldn't confirm/);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // A second deliver on a sent row is a no-op.
    await deliver(prisma(), unclaimed.id);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("Admin API", () => {
  it("lists a booking's messages with the number masked", async () => {
    const p = phone();
    testMode([p]);
    const b = await booking(p);
    await notifyBookingConfirmed(prisma(), b.bookingId);
    const res = await listMessages(createMockRequest("/api/admin/whatsapp/messages", { token: admin, searchParams: { bookingNumber: b.bookingNumber } }));
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data.messages).toHaveLength(1);
    expect(data.messages[0].to).toBe(`+91 •••• ••${p.slice(-4)}`);
    expect(data.messages[0].bookingNumber).toBe(b.bookingNumber);
    expect(data.pagination.total).toBe(1);

    const unauth = await listMessages(createMockRequest("/api/admin/whatsapp/messages"));
    expect(unauth.status).toBe(401);
  });

  it("sends a test message only to a configured test number", async () => {
    const p = phone();
    testMode([p]);
    const setup = await setupRoute(createMockRequest("/api/admin/whatsapp", { token: admin }));
    const s = (await setup.json()).data;
    expect(s.mode).toBe("test");
    expect(s.testNumbers).toEqual([{ index: 0, label: `+91 •••• ••${p.slice(-4)}` }]);
    expect(s.missing).toContain("WHATSAPP_APP_SECRET");

    const bad = await testRoute(withKey(createMockRequest("/api/admin/whatsapp/test", { method: "POST", token: admin, body: { number: 3 } })));
    expect(bad.status).toBe(400);

    const key = `t-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const first = await testRoute(withKey(createMockRequest("/api/admin/whatsapp/test", { method: "POST", token: admin, body: { number: 0 } }), key));
    const second = await testRoute(withKey(createMockRequest("/api/admin/whatsapp/test", { method: "POST", token: admin, body: { number: 0 } }), key));
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sentBodies()[0].template.name).toBe("hello_world");
  });
});
