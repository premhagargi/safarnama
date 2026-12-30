/** The booking funnel: anonymous counts of trip page views and checkouts, plus bookings from their table. */
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { POST as event } from "@/app/api/events/route";
import { GET as funnel } from "@/app/api/admin/funnel/route";
import { indiaDay } from "@/lib/funnel";
import { getPrisma } from "@/lib/prisma";
import { createMockRequest } from "./helpers";

const prisma = getPrisma()!;
const TRIP = "jaisalmer-desert-nights";
const send = (body: unknown, ua = "Mozilla/5.0 (iPhone)") =>
  event(new NextRequest("http://localhost/api/events", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { "user-agent": ua, "x-forwarded-for": `10.66.${Math.floor(Math.random() * 250)}.9` } }));
const countOf = async (step: string) => (await prisma.funnelDay.findUnique({ where: { day_tripSlug_step: { day: indiaDay(), tripSlug: TRIP, step } } }))?.count ?? 0;

describe("Funnel counts", () => {
  it("counts a view and a checkout, and ignores bots, unknown trips and other steps", async () => {
    const views = await countOf("view");
    const checkouts = await countOf("checkout");
    expect((await send({ step: "view", trip: TRIP })).status).toBe(204);
    expect((await send({ step: "checkout", trip: TRIP })).status).toBe(204);
    expect((await send({ step: "view", trip: TRIP }, "Googlebot/2.1")).status).toBe(204);
    expect((await send({ step: "view", trip: "not-a-trip" })).status).toBe(400);
    expect((await send({ step: "paid", trip: TRIP })).status).toBe(400);
    expect((await send("not json")).status).toBe(400);
    expect(await countOf("view")).toBe(views + 1);
    expect(await countOf("checkout")).toBe(checkouts + 1);
  });

  it("reports per trip for staff only, with bookings and demo payments counted apart", async () => {
    expect((await funnel(createMockRequest("/api/admin/funnel"))).status).toBe(401);
    const res = await funnel(createMockRequest("/api/admin/funnel", { token: { sub: "a", role: "ADMIN" }, searchParams: { days: "30" } }));
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data.ready).toBe(true);
    const row = data.rows.find((r: { tripSlug: string }) => r.tripSlug === TRIP);
    expect(row.views).toBeGreaterThan(0);
    const since = new Date(`${data.from}T00:00:00+05:30`);
    const booked = await prisma.booking.count({ where: { createdAt: { gte: since }, package: { slug: { startsWith: `${TRIP}--` } } } });
    expect(row.booked).toBe(booked);
    expect(row.paid + row.demoPaid).toBeLessThanOrEqual(row.booked);
  });
});
