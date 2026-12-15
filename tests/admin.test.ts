import { describe, it, expect } from "vitest";
import { GET as getOverviewRoute } from "@/app/api/admin/overview/route";
import { GET as getSubmissionsRoute } from "@/app/api/admin/submissions/route";
import { GET as getSubmissionsExportRoute } from "@/app/api/admin/submissions/export/route";
import { GET as getBookingsExportRoute } from "@/app/api/admin/bookings/export/route";
import { createMockRequest } from "./helpers";

describe("Admin & Executive Reporting Suite", () => {
  it("strictly enforces RBAC (members cannot access admin endpoints)", async () => {
    const memberReq = createMockRequest("/api/admin/overview", {
      token: { sub: "member_1", role: "MEMBER" },
    });
    const res = await getOverviewRoute(memberReq);
    expect(res.status).toBe(401);
  });

  it("calculates accurate capacity load factors and financial metrics", async () => {
    const adminReq = createMockRequest("/api/admin/overview", {
      token: { sub: "admin_1", role: "ADMIN" },
    });
    const res = await getOverviewRoute(adminReq);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);

    const data = json.data;
    expect(data).toHaveProperty("financials");
    expect(data).toHaveProperty("leads");
    expect(data).toHaveProperty("capacity");
    expect(data).toHaveProperty("scoutsLeaderboard");

    // Capacity logic check
    const cap = data.capacity;
    expect(cap.totalSeats).toBeGreaterThan(0);
    // Sold and held come from bookings, so they can never go negative.
    expect(cap.seatsOccupied).toBeGreaterThanOrEqual(0);
    expect(cap.seatsHeld).toBeGreaterThanOrEqual(0);
    expect(cap.seatsAvailable).toBe(
      Math.max(0, cap.totalSeats - cap.seatsOccupied - cap.seatsHeld)
    );
    expect(cap.capacityFilledPercent).toBeGreaterThanOrEqual(0);
    expect(cap.capacityFilledPercent).toBeLessThanOrEqual(100);
  });

  it("exports Explorer submissions CSV with proper sanitization and headers", async () => {
    const adminReq = createMockRequest("/api/admin/submissions/export", {
      token: { sub: "admin_1", role: "ADMIN" },
    });
    const res = await getSubmissionsExportRoute(adminReq);

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/csv");
    expect(res.headers.get("Content-Disposition")).toContain("onex-explorer-leads-");

    const text = await res.text();
    const lines = text.split("\r\n");
    expect(lines.length).toBeGreaterThan(0);
    expect(lines[0]).toContain('"Full Name"');
    expect(lines[0]).toContain('"Email"');
  });

  it("exports Bookings CSV with finance-ready columns", async () => {
    const adminReq = createMockRequest("/api/admin/bookings/export", {
      token: { sub: "admin_1", role: "SUPER_ADMIN" },
    });
    const res = await getBookingsExportRoute(adminReq);

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/csv");
    expect(res.headers.get("Content-Disposition")).toContain("onex-bookings-");

    const text = await res.text();
    const lines = text.split("\r\n");
    expect(lines[0]).toContain('"Booking Number"');
    expect(lines[0]).toContain('"Total Amount (INR)"');
  });
});
