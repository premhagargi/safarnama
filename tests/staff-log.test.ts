/** Staff writes are logged, and "Sign out everywhere" ends older CRM sessions. */
import { describe, it, expect } from "vitest";
import jwt from "jsonwebtoken";
import { getPrisma } from "@/lib/prisma";
import { GET as exportBookings } from "@/app/api/admin/bookings/export/route";
import { GET as staffLog } from "@/app/api/admin/staff-log/route";
import { POST as logout } from "@/app/api/admin/auth/logout/route";
import { GET as setup } from "@/app/api/admin/setup/route";
import { ADMIN_COOKIE_NAME, signAdminToken } from "@/lib/auth";
import { createMockRequest } from "./helpers";
import { NextRequest } from "next/server";

const superAdmin = { sub: "admin_1", role: "SUPER_ADMIN" };

describe("Staff log", () => {
  it("records an export with who did it", async () => {
    const prisma = getPrisma();
    if (!prisma) return;
    const before = new Date();
    expect((await exportBookings(createMockRequest("/api/admin/bookings/export", { token: superAdmin }))).status).toBe(200);
    const rows = await prisma.staffAction.findMany({ where: { staffId: "admin_1", at: { gte: before } } });
    expect(rows.some((r) => r.action === "Exported bookings (CSV)")).toBe(true);
    const log = await (await staffLog(createMockRequest("/api/admin/staff-log", { token: superAdmin }))).json();
    expect(log.data.ready).toBe(true);
    expect(log.data.items.length).toBeGreaterThan(0);
  });

  it("keeps the log from an ordinary admin while a super admin exists", async () => {
    expect((await staffLog(createMockRequest("/api/admin/staff-log", { token: { sub: "a", role: "ADMIN" } }))).status).toBe(403);
  });

  it("ends a session started before Sign out everywhere, and lets a new one in", async () => {
    const prisma = getPrisma();
    if (!prisma) return;
    const user = await prisma.user.upsert({
      where: { email: "fixture-admin-signout@test.local" },
      update: { role: "ADMIN" },
      create: { email: "fixture-admin-signout@test.local", name: "Sign-out admin", role: "ADMIN" },
    });
    // A token issued a minute ago, as on a lost laptop.
    const old = jwt.sign({ sub: user.id, role: "ADMIN", scope: "admin", iat: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET!);
    await prisma.staffSignOut.deleteMany({ where: { userId: user.id } });
    const oldReq = (path: string, init: { method?: string; body?: string } = {}) =>
      new NextRequest(new URL(`http://localhost:3000${path}`), { method: init.method ?? "GET", body: init.body, headers: { "content-type": "application/json", cookie: `${ADMIN_COOKIE_NAME}=${old}` } });
    expect((await setup(oldReq("/api/admin/setup"))).status).toBe(200);
    expect((await logout(oldReq("/api/admin/auth/logout", { method: "POST", body: JSON.stringify({ everywhere: true }) }))).status).toBe(200);
    expect((await setup(oldReq("/api/admin/setup"))).status).toBe(401);
    await new Promise((r) => setTimeout(r, 1100));
    const fresh = signAdminToken({ sub: user.id, role: "ADMIN" });
    const freshReq = new NextRequest(new URL("http://localhost:3000/api/admin/setup"), { headers: { cookie: `${ADMIN_COOKIE_NAME}=${fresh}` } });
    expect((await setup(freshReq)).status).toBe(200);
  });
});
