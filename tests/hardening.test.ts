import { describe, it, expect } from "vitest";
import { POST as createScout } from "@/app/api/admin/scouts/create/route";
import { POST as createBooking } from "@/app/api/bookings/route";
import { GET as exportBookings } from "@/app/api/admin/bookings/export/route";
import { GET as leaderboard } from "@/app/api/scouts/leaderboard/route";
import { createMockRequest, bookingRequest } from "./helpers";

const phone = () => `+9197${Math.floor(10000000 + Math.random() * 89999999)}`;

describe("Fixes made while wiring the admin", () => {
  it("never lets scout-creation take over a team account", async () => {
    const res = await createScout(
      createMockRequest("/api/admin/scouts/create", { method: "POST", token: { sub: "admin_1", role: "ADMIN" }, body: { name: "Hijack", email: "admin@onexdestiny.com" } })
    );
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("TEAM_ACCOUNT");
  });

  it("neutralises spreadsheet formulas in CSV exports", async () => {
    const evil = "=HYPERLINK(\"http://evil.example\",\"click\")";
    const made = await createBooking(
      await bookingRequest({
        method: "POST",
        body: { packageSlug: "spiti-high-desert-circuit--spi-2027-09-04--hyderabad", travellers: 1, leadName: evil, leadEmail: `csv_${Date.now()}@test.com`, leadPhone: phone() },
      })
    );
    expect(made.status).toBe(201);

    // Exports are a super admin's once the CRM has one (the fixtures do).
    expect((await exportBookings(createMockRequest("/api/admin/bookings/export", { token: { sub: "a", role: "ADMIN" } }))).status).toBe(403);
    const csv = await (await exportBookings(createMockRequest("/api/admin/bookings/export", { token: { sub: "admin_1", role: "SUPER_ADMIN" } }))).text();
    expect(csv).toContain(`"'=HYPERLINK(`);
    expect(csv).not.toMatch(/(^|,)"=HYPERLINK/m); // never a bare formula cell
  });

  it("serves the Scout board only to Scouts and admins, with masked names", async () => {
    expect((await leaderboard(createMockRequest("/api/scouts/leaderboard"))).status).toBe(401);
    expect((await leaderboard(createMockRequest("/api/scouts/leaderboard", { token: { sub: "m", role: "MEMBER" } }))).status).toBe(403);

    const ok = await leaderboard(createMockRequest("/api/scouts/leaderboard", { token: { sub: "a", role: "ADMIN" } }));
    expect(ok.status).toBe(200);
    const { data } = await ok.json();
    for (const row of data.top) {
      expect(row).not.toHaveProperty("scoutId"); // no ids leak
      expect(row).not.toHaveProperty("email");
      expect(row.name).not.toMatch(/@/);
    }
  });
});
