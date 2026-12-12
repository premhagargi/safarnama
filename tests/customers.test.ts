import { describe, it, expect, beforeAll } from "vitest";
import { GET as listCustomers } from "@/app/api/admin/customers/route";
import { GET as getCustomer } from "@/app/api/admin/customers/[id]/route";
import { getPrisma } from "@/lib/prisma";
import { isUpcomingTrip, todayInIndia } from "@/lib/admin/customers";
import { allTrips } from "@/data/queries";
import { createMockRequest } from "./helpers";

const admin = { sub: "admin_1", role: "SUPER_ADMIN" };
const tag = `cust${Date.now().toString(36)}`;
const email = `${tag}@test.local`;
let userId = "";

const detail = (id: string) =>
  getCustomer(createMockRequest(`/api/admin/customers/${id}`, { token: admin }), { params: Promise.resolve({ id }) });

beforeAll(async () => {
  const prisma = getPrisma()!;
  const user = await prisma.user.create({ data: { email, name: `Test ${tag}`, role: "MEMBER" } });
  userId = user.id;
  // A ticket raised before sign-up: matched by email, and waiting on the team.
  await prisma.ticket.create({
    data: {
      ticketNumber: `OXD-TK-${tag}`,
      customerName: "Test",
      customerEmail: email.toUpperCase(),
      subject: "Visa letter",
      messages: { create: { senderRole: "CUSTOMER", senderName: "Test", message: "Can you send it?" } },
    },
  });
});

describe("Admin customers", () => {
  it("is admin only", async () => {
    const res = await listCustomers(createMockRequest("/api/admin/customers", { token: { sub: "member_1", role: "MEMBER" } }));
    expect(res.status).toBe(403);
  });

  it("lists with the standard page envelope and finds by email", async () => {
    const res = await listCustomers(createMockRequest("/api/admin/customers", { token: admin, searchParams: { q: tag, limit: "5" } }));
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ total: 1, page: 1, limit: 5, totalPages: 1 });
    expect(data.customers[0]).toMatchObject({ id: userId, openTickets: 1, needsAttention: true, bookings: 0, lifetimeValue: 0 });
  });

  it("puts someone with an unanswered ticket in the attention segment, not in upcoming", async () => {
    const attention = await listCustomers(
      createMockRequest("/api/admin/customers", { token: admin, searchParams: { q: tag, segment: "attention" } })
    );
    expect((await attention.json()).data.total).toBe(1);
    const upcoming = await listCustomers(
      createMockRequest("/api/admin/customers", { token: admin, searchParams: { q: tag, segment: "upcoming" } })
    );
    expect((await upcoming.json()).data).toMatchObject({ total: 0, customers: [] });
  });

  it("ignores an unknown segment instead of failing", async () => {
    const res = await listCustomers(createMockRequest("/api/admin/customers", { token: admin, searchParams: { q: tag, segment: "x" } }));
    expect(res.status).toBe(200);
  });

  it("returns the detail with tickets matched by email and a timeline", async () => {
    const res = await detail(userId);
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data.customer.email).toBe(email);
    expect(data.stats.openTickets).toBe(1);
    expect(data.tickets[0].sla.waitingOnTeamSince).not.toBeNull();
    expect(data.timeline.map((e: { kind: string }) => e.kind)).toEqual(expect.arrayContaining(["account", "ticket", "message"]));
  });

  it("404s for an unknown id and for staff accounts", async () => {
    expect((await detail("does-not-exist")).status).toBe(404);
    expect((await detail("admin_1")).status).toBe(404);
  });

  it("counts a trip as upcoming only while it hasn't ended", () => {
    const trip = allTrips().find((t) => t.departures.length > 0)!;
    const dep = trip.departures[0];
    const pkg = { slug: `${trip.slug}--${dep.id}--mumbai` };
    expect(isUpcomingTrip({ status: "CONFIRMED", package: pkg }, dep.end)).toBe(true);
    expect(isUpcomingTrip({ status: "CONFIRMED", package: pkg }, "2999-01-01")).toBe(false);
    expect(isUpcomingTrip({ status: "CANCELLED", package: pkg }, dep.start)).toBe(false);
    expect(todayInIndia(new Date("2026-12-11T20:00:00Z"))).toBe("2026-12-12");
  });
});
