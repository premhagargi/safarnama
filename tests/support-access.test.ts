import { describe, it, expect, beforeAll } from "vitest";
import { POST as createTicket, GET as listTickets } from "@/app/api/support/tickets/route";
import { GET as getTicket } from "@/app/api/support/tickets/[ticketNumber]/route";
import { POST as postMessage } from "@/app/api/support/tickets/[ticketNumber]/messages/route";
import { POST as closeTicket } from "@/app/api/support/tickets/[ticketNumber]/close/route";
import { POST as accessTicket } from "@/app/api/support/tickets/[ticketNumber]/access/route";
import { TICKET_TOKEN_HEADER } from "@/lib/ticket-access";
import { getPrisma } from "@/lib/prisma";
import { createMockRequest } from "./helpers";

const email = `guest_${Date.now()}@example.com`;
let ticketNumber = "";
let token = "";
const p = (n: string) => ({ params: Promise.resolve({ ticketNumber: n }) });
const withToken = (path: string, opts: Parameters<typeof createMockRequest>[1] = {}) => {
  const req = createMockRequest(path, opts);
  req.headers.set(TICKET_TOKEN_HEADER, token);
  return req;
};

beforeAll(async () => {
  const req = createMockRequest("/api/support/tickets", {
    method: "POST",
    body: { customerName: "Guest", customerEmail: email, subject: "Pickup time", message: "When is pickup?" },
  });
  req.headers.set("x-forwarded-for", "10.77.0.1");
  const res = await createTicket(req);
  expect(res.status).toBe(201);
  const { data } = await res.json();
  ticketNumber = data.ticketNumber;
  token = data.accessToken;
});

describe("Support tickets stay private to the guest who raised them", () => {
  it("won't list tickets for an email typed by a stranger", async () => {
    const res = await listTickets(createMockRequest("/api/support/tickets", { searchParams: { email } }));
    expect(res.status).toBe(401);
  });

  it("won't open a thread from the reference alone", async () => {
    const res = await getTicket(createMockRequest(`/api/support/tickets/${ticketNumber}`), p(ticketNumber));
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe("TICKET_LOCKED");
    const post = await postMessage(
      createMockRequest(`/api/support/tickets/${ticketNumber}/messages`, { method: "POST", body: { message: "hi" } }),
      p(ticketNumber)
    );
    expect(post.status).toBe(403);
    const close = await closeTicket(createMockRequest(`/api/support/tickets/${ticketNumber}/close`, { method: "POST", body: {} }), p(ticketNumber));
    expect(close.status).toBe(403);
  });

  it("opens with the ticket's own token", async () => {
    const res = await getTicket(withToken(`/api/support/tickets/${ticketNumber}`), p(ticketNumber));
    expect(res.status).toBe(200);
    expect((await res.json()).data.customerEmail).toBe(email);
  });

  it("gives the same answer for a wrong email and an unknown reference, and a token for the right one", async () => {
    const tryAccess = (n: string, e: string, ip: string) => {
      const req = createMockRequest(`/api/support/tickets/${n}/access`, { method: "POST", body: { email: e } });
      req.headers.set("x-forwarded-for", ip);
      return accessTicket(req, p(n));
    };
    const wrong = await tryAccess(ticketNumber, "someone@else.com", "10.77.0.2");
    const unknown = await tryAccess("OXD-TK-1999-000000", email, "10.77.0.2");
    expect(wrong.status).toBe(404);
    expect(unknown.status).toBe(404);
    expect((await wrong.json()).error).toBe((await unknown.json()).error);
    const right = await tryAccess(ticketNumber.toLowerCase(), email.toUpperCase(), "10.77.0.2");
    expect(right.status).toBe(200);
    expect((await right.json()).data.accessToken).toBeTruthy();
  });

  it("saves a reply once when the same request is sent twice", async () => {
    const send = () =>
      postMessage(
        (() => {
          const r = withToken(`/api/support/tickets/${ticketNumber}/messages`, { method: "POST", body: { message: "Any update?" } });
          r.headers.set("idempotency-key", `reply-${ticketNumber}-1234`);
          return r;
        })(),
        p(ticketNumber)
      );
    expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(200);
    const count = await getPrisma()!.ticketMessage.count({ where: { ticket: { ticketNumber }, message: "Any update?" } });
    expect(count).toBe(1);
  });

  it("doesn't attach a stranger's booking details to a new ticket", async () => {
    const booking = await getPrisma()!.booking.findFirst({ where: { NOT: { leadEmail: email } }, select: { bookingNumber: true } });
    if (!booking) return;
    const req = createMockRequest("/api/support/tickets", {
      method: "POST",
      body: { customerName: "Snoop", customerEmail: `snoop_${Date.now()}@example.com`, subject: "x", message: "y", bookingNumber: booking.bookingNumber },
    });
    req.headers.set("x-forwarded-for", "10.77.0.3");
    const { data } = await (await createTicket(req)).json();
    const r = createMockRequest(`/api/support/tickets/${data.ticketNumber}`);
    r.headers.set(TICKET_TOKEN_HEADER, data.accessToken);
    const detail = (await (await getTicket(r, p(data.ticketNumber))).json()).data;
    expect(detail.booking).toEqual({ bookingNumber: booking.bookingNumber });
  });
});
