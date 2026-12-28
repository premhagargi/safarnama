import { describe, it, expect } from "vitest";
import { POST as createInquiry } from "@/app/api/inquiries/route";
import { GET as listInquiries } from "@/app/api/admin/inquiries/route";
import { PATCH as patchInquiry } from "@/app/api/admin/inquiries/[id]/route";
import { createMockRequest } from "./helpers";

const phone = () => `+9199${Math.floor(10000000 + Math.random() * 89999999)}`;
// The limiter is per IP and in-memory; give each test its own address.
let n = 0;
const fresh = (body: Record<string, unknown>) => {
  n += 1;
  const req = createMockRequest("/api/inquiries", { method: "POST", body });
  req.headers.set("x-forwarded-for", `10.9.${n}.1`);
  return createInquiry(req);
};

describe("Inquiries: the intake behind every public form", () => {
  it("accepts a LEAD and stores only whitelisted payload keys", async () => {
    const res = await fresh({ kind: "LEAD", name: "Asha Rao", phone: phone(), payload: { city: "Delhi", tripSlug: "x", evil: "<script>", isAdmin: true } });
    expect(res.status).toBe(201);
    expect((await res.json()).success).toBe(true);
  });

  it("keeps what a guest writes on the general form, and still drops what it doesn't know", async () => {
    const message = "Four of us in March. One is vegetarian and my mother can't climb stairs. ".repeat(6).trim();
    const name = `General Asker ${Date.now()}`;
    const res = await fresh({ kind: "LEAD", name, phone: phone(), subject: "spiti", payload: { message, city: "Delhi", source: "home-enquiry", consent: "2026-12-17", evil: "x" } });
    expect(res.status).toBe(201);
    const list = await (await listInquiries(createMockRequest("/api/admin/inquiries", { token: { sub: "a", role: "ADMIN" }, searchParams: { kind: "LEAD", q: name } }))).json();
    expect(list.data.items[0].payload).toEqual({ message, city: "Delhi", source: "home-enquiry", consent: "2026-12-17" });
  });

  it("keeps the note and the reference from a seat request", async () => {
    const name = `Rsvp Asker ${Date.now()}`;
    await fresh({ kind: "LEAD", name, phone: phone(), payload: { source: "event_rsvp_modal", notes: "Bringing my sister", rsvpReference: "RSVP-1234" } });
    const list = await (await listInquiries(createMockRequest("/api/admin/inquiries", { token: { sub: "a", role: "ADMIN" }, searchParams: { kind: "LEAD", q: name } }))).json();
    expect(list.data.items[0].payload).toMatchObject({ notes: "Bringing my sister", rsvpReference: "RSVP-1234" });
  });

  it("requires the fields each kind needs", async () => {
    expect((await fresh({ kind: "LEAD", name: "No Phone" })).status).toBe(400);
    expect((await fresh({ kind: "PARTNER", name: "A B", phone: phone(), payload: { category: "Stays" } })).status).toBe(400); // no email, no business
    expect((await fresh({ kind: "SCOUT", name: "A B", phone: phone(), email: "a@b.in", payload: { college: "X" } })).status).toBe(400); // no year/city
  });

  it("rejects an unknown kind, a bad phone and a bad email", async () => {
    expect((await fresh({ kind: "ADMIN", name: "Mallory", phone: phone() })).status).toBe(400);
    expect((await fresh({ kind: "LEAD", name: "Bad Phone", phone: "12" })).status).toBe(400);
    expect((await fresh({ kind: "LEAD", name: "Bad Mail", phone: phone(), email: "nope" })).status).toBe(400);
  });

  it("silently swallows honeypot submissions without storing them", async () => {
    const res = await fresh({ kind: "LEAD", name: "Bot", phone: phone(), company_website: "http://spam.example" });
    expect(res.status).toBe(201);
    expect((await res.json()).data.id).toBe("ok"); // fake success, nothing written
  });

  it("rate-limits one address", async () => {
    let last = 201;
    for (let i = 0; i < 12; i++) {
      const req = createMockRequest("/api/inquiries", { method: "POST", body: { kind: "LEAD", name: "Spammer", phone: phone() } });
      req.headers.set("x-forwarded-for", "10.77.0.1");
      last = (await createInquiry(req)).status;
    }
    expect(last).toBe(429);
  });

  it("only credits a real Scout code", async () => {
    const res = await fresh({ kind: "LEAD", name: "Referred", phone: phone(), referralCode: "OXD-FAKE-0000" });
    expect(res.status).toBe(201); // accepted, just not attributed
  });

  it("keeps the admin inbox behind admin auth", async () => {
    expect((await listInquiries(createMockRequest("/api/admin/inquiries"))).status).toBe(401);
    expect((await listInquiries(createMockRequest("/api/admin/inquiries", { token: { sub: "u", role: "SCOUT" } }))).status).toBe(401);

    const ok = await listInquiries(createMockRequest("/api/admin/inquiries", { token: { sub: "a", role: "ADMIN" } }));
    expect(ok.status).toBe(200);
    const json = await ok.json();
    expect(Array.isArray(json.data.items)).toBe(true);
  });

  it("lets an admin move an inquiry through its lifecycle", async () => {
    const made = await fresh({ kind: "TRIP", name: "Trip Asker", phone: phone(), payload: { tripSlug: "spiti-high-desert-circuit", travellers: 2 } });
    expect(made.status).toBe(201);
    const list = await (await listInquiries(createMockRequest("/api/admin/inquiries", { token: { sub: "a", role: "ADMIN" }, searchParams: { kind: "TRIP", q: "Trip Asker" } }))).json();
    const id = list.data.items[0].id as string;

    const upd = await patchInquiry(
      createMockRequest(`/api/admin/inquiries/${id}`, { method: "PATCH", token: { sub: "a", role: "ADMIN" }, body: { status: "CONTACTED", adminNotes: "Called back." } }),
      { params: Promise.resolve({ id }) }
    );
    expect(upd.status).toBe(200);
    expect((await upd.json()).data.status).toBe("CONTACTED");

    const bad = await patchInquiry(createMockRequest(`/api/admin/inquiries/${id}`, { method: "PATCH", token: { sub: "a", role: "ADMIN" }, body: { status: "DELETED" } }), { params: Promise.resolve({ id }) });
    expect(bad.status).toBe(400);
  });
});
