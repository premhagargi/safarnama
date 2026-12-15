import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { signAdminToken, ADMIN_COOKIE_NAME } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { parseDays, readiness } from "@/lib/itinerary/days";
import { POST as createRoute, GET as listRoute } from "@/app/api/admin/itineraries/route";
import { GET as getRoute, PATCH as patchRoute, DELETE as deleteRoute } from "@/app/api/admin/itineraries/[id]/route";
import { POST as sendRoute } from "@/app/api/admin/itineraries/[id]/send/route";
import { POST as archiveRoute } from "@/app/api/admin/itineraries/[id]/archive/route";
import { POST as duplicateRoute } from "@/app/api/admin/itineraries/[id]/duplicate/route";
import { POST as linkRoute } from "@/app/api/admin/itineraries/[id]/link/route";
import { GET as publicRoute } from "@/app/api/itineraries/[reference]/route";
import { POST as respondRoute } from "@/app/api/itineraries/[reference]/respond/route";

const prisma = getPrisma()!;
let n = 0;
const key = () => `ittest-${Date.now()}-${n++}`;
const EMAIL = "itinerary-guest@it-test.local";

function req(path: string, opts: { method?: string; body?: unknown; idem?: string; admin?: boolean } = {}) {
  const headers = new Headers({ "content-type": "application/json" });
  if (opts.admin !== false) headers.set("cookie", `${ADMIN_COOKIE_NAME}=${signAdminToken({ sub: "admin_1", role: "SUPER_ADMIN" })}`);
  if (opts.idem) headers.set("idempotency-key", opts.idem);
  return new NextRequest(new URL(`http://localhost:3000${path}`), {
    method: opts.method ?? "GET",
    headers,
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  });
}
const p = (id: string) => ({ params: Promise.resolve({ id }) });
const r = (reference: string) => ({ params: Promise.resolve({ reference }) });

async function create(body: Record<string, unknown> = {}) {
  const res = await createRoute(req("/api/admin/itineraries", { method: "POST", body: { customerName: "Asha Rao", customerEmail: EMAIL, ...body }, idem: key() }));
  expect(res.status).toBe(201);
  return (await res.json()).data as { id: string; reference: string };
}
const detail = async (id: string) => (await (await getRoute(req(`/api/admin/itineraries/${id}`), p(id))).json()).data.itinerary;

describe("itinerary days", () => {
  it("drops empty rows and reports bad times", () => {
    const { days, problems } = parseDays([
      { title: "Arrive", rows: [{ time: "09:00", title: "Pickup", kind: "logistics" }, { time: "", title: "" }] },
      { title: "Day 2", rows: [{ time: "9am", title: "Fort" }] },
    ]);
    expect(days[0].rows).toHaveLength(1);
    expect(problems[0]).toMatchObject({ day: 2, row: 1 });
  });

  it("lists what's missing before sending", () => {
    const issues = readiness({ title: "", customerName: "", customerEmail: "nope", days: [] });
    expect(issues.map((i) => i.field)).toEqual(expect.arrayContaining(["title", "customerEmail"]));
  });
});

describe("itinerary API", () => {
  it("creates from a trip, once per key", async () => {
    const idem = key();
    const body = { fromTrip: "jaisalmer-desert-nights", customerName: "Asha Rao", customerEmail: EMAIL };
    const a = await createRoute(req("/api/admin/itineraries", { method: "POST", body, idem }));
    const b = await createRoute(req("/api/admin/itineraries", { method: "POST", body, idem }));
    const ida = (await a.json()).data.id;
    expect((await b.json()).data.id).toBe(ida);
    const d = await detail(ida);
    expect(d.plan.length).toBeGreaterThan(1);
    expect(d.title).toContain("Asha");
    expect(d.sharePath).toBeNull();
  });

  it("needs an idempotency key to create", async () => {
    const res = await createRoute(req("/api/admin/itineraries", { method: "POST", body: {} }));
    expect(res.status).toBe(400);
  });

  it("saves with a version and refuses a stale one", async () => {
    const { id } = await create();
    const ok = await patchRoute(req(`/api/admin/itineraries/${id}`, { method: "PATCH", body: { version: 1, title: "Rajasthan, slower", priceTotal: 54000.5 } }), p(id));
    expect(ok.status).toBe(200);
    const saved = (await ok.json()).data.itinerary;
    expect(saved.version).toBe(2);
    expect(saved.priceTotal).toBe(54000.5);
    const stale = await patchRoute(req(`/api/admin/itineraries/${id}`, { method: "PATCH", body: { version: 1, title: "Old" } }), p(id));
    expect(stale.status).toBe(409);
    expect((await stale.json()).code).toBe("VERSION_CONFLICT");
    const bad = await patchRoute(req(`/api/admin/itineraries/${id}`, { method: "PATCH", body: { version: 2, plan: [{ title: "D1", rows: [{ time: "25:00", title: "x" }] }] } }), p(id));
    expect(bad.status).toBe(422);
  });

  it("won't send until it's ready, then the guest can open it and accept", async () => {
    const { id, reference } = await create({ customerEmail: "" });
    const notReady = await sendRoute(req(`/api/admin/itineraries/${id}/send`, { method: "POST", body: {}, idem: key() }), p(id));
    expect(notReady.status).toBe(422);
    expect((await notReady.json()).code).toBe("NOT_READY");

    // A draft's link doesn't open anything yet.
    const row = await prisma.itinerary.findUniqueOrThrow({ where: { id } });
    const hidden = await publicRoute(req(`/api/itineraries/${reference}?t=${row.shareToken}`, { admin: false }), r(reference));
    expect(hidden.status).toBe(404);

    const plan = [{ title: "Arrive in Jaipur", stay: "Haveli", rows: [{ time: "10:00", title: "Pickup at the airport", kind: "logistics" }] }];
    await patchRoute(req(`/api/admin/itineraries/${id}`, { method: "PATCH", body: { version: 1, customerEmail: EMAIL, plan } }), p(id));
    const sent = await sendRoute(req(`/api/admin/itineraries/${id}/send`, { method: "POST", body: { notify: true }, idem: key() }), p(id));
    expect(sent.status).toBe(200);
    const sentBody = (await sent.json()).data;
    expect(sentBody.itinerary.status).toBe("SENT");
    expect(sentBody.emailed).toBe(false); // no SMTP in tests

    const wrong = await publicRoute(req(`/api/itineraries/${reference}?t=nope`, { admin: false }), r(reference));
    expect(wrong.status).toBe(404);
    const view = await publicRoute(req(`/api/itineraries/${reference}?t=${row.shareToken}`, { admin: false }), r(reference));
    expect(view.status).toBe(200);
    const pub = (await view.json()).data.itinerary;
    expect(pub.plan[0].title).toBe("Arrive in Jaipur");
    expect(pub).not.toHaveProperty("customerEmail");

    // Edits after sending stay off the guest's link until it's sent again.
    const before = (await detail(id)).version;
    await patchRoute(req(`/api/admin/itineraries/${id}`, { method: "PATCH", body: { version: before, title: "Half-done edit" } }), p(id));
    expect((await detail(id)).unsentChanges).toBe(true);
    const still = await publicRoute(req(`/api/itineraries/${reference}?t=${row.shareToken}`, { admin: false }), r(reference));
    expect((await still.json()).data.itinerary.title).not.toBe("Half-done edit");

    // The team opening the link doesn't count as a view.
    await publicRoute(req(`/api/itineraries/${reference}?t=${row.shareToken}`), r(reference));
    expect((await prisma.itinerary.findUniqueOrThrow({ where: { id } })).viewCount).toBe(2);

    const noNote = await respondRoute(req(`/api/itineraries/${reference}/respond`, { method: "POST", admin: false, idem: key(), body: { t: row.shareToken, action: "changes" } }), r(reference));
    expect(noNote.status).toBe(422);
    const accept = await respondRoute(req(`/api/itineraries/${reference}/respond`, { method: "POST", admin: false, idem: key(), body: { t: row.shareToken, action: "accept" } }), r(reference));
    expect(accept.status).toBe(200);
    expect((await accept.json()).data.itinerary.status).toBe("ACCEPTED");
    const again = await respondRoute(req(`/api/itineraries/${reference}/respond`, { method: "POST", admin: false, idem: key(), body: { t: row.shareToken, action: "accept" } }), r(reference));
    expect(again.status).toBe(200);
    const decline = await respondRoute(req(`/api/itineraries/${reference}/respond`, { method: "POST", admin: false, idem: key(), body: { t: row.shareToken, action: "decline" } }), r(reference));
    expect(decline.status).toBe(409);

    // Accepted plans are locked; sent ones can't be deleted.
    const locked = await patchRoute(req(`/api/admin/itineraries/${id}`, { method: "PATCH", body: { version: (await detail(id)).version, title: "x" } }), p(id));
    expect((await locked.json()).code).toBe("NOT_EDITABLE");
    const del = await deleteRoute(req(`/api/admin/itineraries/${id}`, { method: "DELETE" }), p(id));
    expect(del.status).toBe(409);
  });

  it("asks for changes, refuses an expired accept, and a new link retires the old one", async () => {
    const { id, reference } = await create();
    const plan = [{ title: "Day one", rows: [{ time: "08:00", title: "Walk", kind: "experience" }] }];
    await patchRoute(req(`/api/admin/itineraries/${id}`, { method: "PATCH", body: { version: 1, plan, validUntil: "2020-01-01" } }), p(id));
    await sendRoute(req(`/api/admin/itineraries/${id}/send`, { method: "POST", body: {}, idem: key() }), p(id));
    const { shareToken } = await prisma.itinerary.findUniqueOrThrow({ where: { id } });

    const expired = await respondRoute(req(`/api/itineraries/${reference}/respond`, { method: "POST", admin: false, idem: key(), body: { t: shareToken, action: "accept" } }), r(reference));
    expect((await expired.json()).code).toBe("EXPIRED");
    const changes = await respondRoute(req(`/api/itineraries/${reference}/respond`, { method: "POST", admin: false, idem: key(), body: { t: shareToken, action: "changes", note: "One more night in Udaipur" } }), r(reference));
    expect((await changes.json()).data.itinerary.status).toBe("CHANGES_REQUESTED");
    expect((await detail(id)).response).toBe("One more night in Udaipur");

    await linkRoute(req(`/api/admin/itineraries/${id}/link`, { method: "POST", idem: key() }), p(id));
    const old = await publicRoute(req(`/api/itineraries/${reference}?t=${shareToken}`, { admin: false }), r(reference));
    expect(old.status).toBe(404);
  });

  it("archives, restores, duplicates and deletes a draft", async () => {
    const { id } = await create();
    const arch = await archiveRoute(req(`/api/admin/itineraries/${id}/archive`, { method: "POST", body: { archived: true } }), p(id));
    expect((await arch.json()).data.itinerary.status).toBe("ARCHIVED");
    const list = await listRoute(req(`/api/admin/itineraries?q=${encodeURIComponent(EMAIL)}`));
    expect((await list.json()).data.itineraries.find((i: { id: string }) => i.id === id)).toBeUndefined();
    const back = await archiveRoute(req(`/api/admin/itineraries/${id}/archive`, { method: "POST", body: { archived: false } }), p(id));
    expect((await back.json()).data.itinerary.status).toBe("DRAFT");

    const dup = await duplicateRoute(req(`/api/admin/itineraries/${id}/duplicate`, { method: "POST", idem: key() }), p(id));
    const copy = (await dup.json()).data;
    expect(copy.id).not.toBe(id);
    expect((await detail(copy.id)).title).toContain("(copy)");

    for (const x of [id, copy.id]) {
      const res = await deleteRoute(req(`/api/admin/itineraries/${x}`, { method: "DELETE" }), p(x));
      expect(res.status).toBe(200);
    }
  });

  it("is for the team only", async () => {
    const res = await listRoute(req("/api/admin/itineraries", { admin: false }));
    expect(res.status).toBe(401);
  });
});
