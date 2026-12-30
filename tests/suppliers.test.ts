/** Suppliers, a departure's costs, its host, and the margin from both. */
import { describe, it, expect } from "vitest";
import { POST as addSupplier, GET as listSuppliers } from "@/app/api/admin/suppliers/route";
import { GET as plan, POST as planPost, PATCH as planPatch, DELETE as planDelete } from "@/app/api/admin/departures/[id]/plan/route";
import { marginOf, readSupplier } from "@/lib/admin/suppliers";
import { createMockRequest } from "./helpers";
import { getPrisma } from "@/lib/prisma";

const prisma = getPrisma()!;

const superAdmin = { sub: "admin_1", role: "SUPER_ADMIN" };
const ordinary = { sub: "a", role: "ADMIN" };
const DEP = "jaisalmer-desert-nights--jsm-2027-01-15";
const ctx = { params: Promise.resolve({ id: DEP }) };

describe("Suppliers and margins (pure)", () => {
  it("checks a supplier form in plain words", () => {
    expect(readSupplier({ kind: "HOTEL" })).toEqual({ ok: false, error: "Add the supplier's name." });
    expect(readSupplier({ name: "Desert Camp", kind: "HOTEL", gstin: "bad" }).ok).toBe(false);
    expect(readSupplier({ name: "Desert Camp", kind: "HOTEL", gstin: "08ABCDE1234F1Z5" }).ok).toBe(true);
  });
  it("adds per-traveller costs by the number confirmed", () => {
    const m = marginOf(100000, 4, [{ amount: 30000, perPerson: false, paidOn: null }, { amount: 5000, perPerson: true, paidOn: "2026-12-01" }]);
    expect(m).toMatchObject({ costs: 50000, margin: 50000, marginPct: 50, unpaidCosts: 30000 });
  });
});

describe("Suppliers, costs and hosts for the team", () => {
  it("adds a supplier, a cost and a host, and shows the margin", async () => {
    const made = await addSupplier(createMockRequest("/api/admin/suppliers", { method: "POST", token: superAdmin, body: { name: `Dune Camp ${Date.now()}`, kind: "HOTEL", city: "Jaisalmer" } }));
    expect(made.status).toBe(201);
    const supplier = (await made.json()).data.supplier;
    const list = await (await listSuppliers(createMockRequest("/api/admin/suppliers", { token: ordinary }))).json();
    expect(list.data.suppliers.some((s: { id: string }) => s.id === supplier.id)).toBe(true);

    const cost = await planPost(createMockRequest(`/api/admin/departures/${DEP}/plan`, { method: "POST", token: superAdmin, body: { cost: { label: "Camp, 2 nights", amount: 4000, perPerson: true, supplierId: supplier.id } } }), ctx);
    expect(cost.status).toBe(201);
    const costId = (await cost.json()).data.cost.id;
    const host = await planPost(createMockRequest(`/api/admin/departures/${DEP}/plan`, { method: "POST", token: ordinary, body: { host: { hostName: "Meera", hostPhone: "+919800000077", briefing: "Meet at Jaisalmer station" } } }), ctx);
    expect(host.status).toBe(200);

    const seen = (await (await plan(createMockRequest(`/api/admin/departures/${DEP}/plan`, { token: superAdmin }), ctx)).json()).data;
    expect(seen.host.hostName).toBe("Meera");
    expect(seen.costs.some((c: { id: string }) => c.id === costId)).toBe(true);
    expect(seen.margin.costs).toBe(seen.margin.travellers * 4000 + seen.costs.filter((c: { id: string; perPerson: boolean }) => c.id !== costId).reduce((s: number, c: { amount: number; perPerson: boolean }) => s + (c.perPerson ? c.amount * seen.margin.travellers : c.amount), 0));

    // An ordinary admin sees the host, not the money.
    const theirs = (await (await plan(createMockRequest(`/api/admin/departures/${DEP}/plan`, { token: ordinary }), ctx)).json()).data;
    expect(theirs.margin).toBeNull();
    expect(theirs.costs).toEqual([]);
    expect((await planPost(createMockRequest(`/api/admin/departures/${DEP}/plan`, { method: "POST", token: ordinary, body: { cost: { label: "x", amount: 1 } } }), ctx)).status).toBe(403);

    // Revenue is counted before the 5% GST in the price.
    const rows = await prisma.booking.findMany({ where: { status: { in: ["CONFIRMED", "COMPLETED"] }, package: { slug: { startsWith: `${DEP}--` } } }, select: { totalAmount: true } });
    const inclusive = rows.reduce((s, r) => s + Number(r.totalAmount), 0);
    expect(seen.margin.revenue).toBeCloseTo(inclusive / 1.05, 1);

    expect((await planPatch(createMockRequest(`/api/admin/departures/${DEP}/plan`, { method: "PATCH", token: superAdmin, body: { costId, paid: true } }), ctx)).status).toBe(200);
    expect((await planDelete(createMockRequest(`/api/admin/departures/${DEP}/plan`, { method: "DELETE", token: superAdmin, searchParams: { costId } }), ctx)).status).toBe(200);
  });
});
