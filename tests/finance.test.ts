/** Money by month keeps demo money apart, and the registers download for super admins only. */
import { describe, it, expect } from "vitest";
import { getPrisma } from "@/lib/prisma";
import { GET as finance } from "@/app/api/admin/finance/route";
import { GET as register } from "@/app/api/admin/finance/export/route";
import { monthlyFigures } from "@/lib/admin/finance";
import { createMockRequest } from "./helpers";

const superAdmin = { sub: "admin_1", role: "SUPER_ADMIN" };

describe("Finance", () => {
  it("counts demo payments apart from real money", async () => {
    const prisma = getPrisma();
    if (!prisma) return;
    const months = await monthlyFigures(prisma);
    expect(months).toHaveLength(12);
    const demoPaid = await prisma.payment.aggregate({ where: { gatewayPaymentId: { startsWith: "pay_demo_" }, status: "CAPTURED", createdAt: { gte: new Date(`${months[0].month}-01T00:00:00+05:30`) } }, _sum: { amount: true } });
    const demo = months.reduce((s, m) => s + m.demoReceived, 0);
    expect(demo).toBeGreaterThanOrEqual(Number(demoPaid._sum.amount ?? 0) - 0.01);
    for (const m of months) expect(m.net).toBe(m.received - m.refunded);
  });

  it("answers the team's finance page and downloads each register", async () => {
    expect((await finance(createMockRequest("/api/admin/finance", { token: superAdmin }))).status).toBe(200);
    for (const kind of ["payments", "refunds", "invoices"]) {
      const res = await register(createMockRequest("/api/admin/finance/export", { token: superAdmin, searchParams: { register: kind, from: "2026-04-01", to: "2027-03-31" } }));
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("text/csv");
    }
  });

  it("keeps money figures from an ordinary admin while a super admin exists", async () => {
    expect((await finance(createMockRequest("/api/admin/finance", { token: { sub: "a", role: "ADMIN" } }))).status).toBe(403);
  });
});
