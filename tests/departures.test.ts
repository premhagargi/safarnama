/** The team's departure list, traveller list and rooming list. */
import { describe, it, expect } from "vitest";
import { getPrisma } from "@/lib/prisma";
import { POST as createBooking } from "@/app/api/bookings/route";
import { GET as departures } from "@/app/api/admin/departures/route";
import { GET as manifest } from "@/app/api/admin/departures/[id]/manifest/route";
import { roomingFrom, type ManifestLine } from "@/lib/admin/departures";
import { bookingRequest, createMockRequest } from "./helpers";

const admin = { sub: "admin_1", role: "SUPER_ADMIN" };
const line = (booking: string, index: number, name: string, room: "twin" | "single" = "twin"): ManifestLine => ({
  bookingNumber: booking, status: "CONFIRMED", city: "Delhi", room, index, name, age: "", gender: "",
  leadName: name, leadPhone: "", leadEmail: "", emergencyName: "", emergencyPhone: "", photos: "ask", insured: false,
});

describe("Rooming list (pure)", () => {
  it("pairs a twin booking, gives singles their own room and pairs solo travellers", () => {
    const rooms = roomingFrom([
      line("A", 1, "Asha"), line("A", 2, "Ravi"),
      line("B", 1, "Meera", "single"),
      line("C", 1, "Kiran"),
      line("D", 1, "Neha"),
      line("E", 1, "Dev"),
    ]);
    expect(rooms.map((r) => `${r.type}: ${r.guests}`)).toEqual([
      "Twin: Asha + Ravi",
      "Single: Meera",
      "Twin: Kiran + Neha",
      "Twin, needs a roommate: Dev",
    ]);
    expect(rooms.map((r) => r.room)).toEqual(["1", "2", "3", "4"]);
  });
});

describe("Departures for the team", () => {
  it("lists a departure's seats across cities and gives its traveller list", async () => {
    const prisma = getPrisma();
    if (!prisma) return;
    const res = await departures(createMockRequest("/api/admin/departures", { token: admin }));
    expect(res.status).toBe(200);
    const list = (await res.json()).data.departures as { id: string; capacity: number; sold: number; held: number; bookings: number }[];
    expect(list.length).toBeGreaterThan(0);
    // Book onto the first tour departure that has room, then read its list.
    const pkg = await prisma.package.findFirst({ where: { slug: { startsWith: "jaisalmer-desert-nights--jsm-2027-01-15--" }, seatsAvailable: { gte: 2 } } });
    const target = pkg?.slug ?? "jaisalmer-desert-nights--jsm-2027-01-15--delhi";
    const email = `manifest_${Date.now()}@test.local`;
    const made = await createBooking(
      await bookingRequest({
        body: {
          packageSlug: target, travellers: 2, leadName: "Asha Lead", leadEmail: email, leadPhone: "+919812345678",
          manifest: [{ fullName: "Asha Lead", age: 31, gender: "female", isLead: true }, { fullName: "Ravi Friend", age: 33, gender: "male" }],
          emergencyContact: { name: "Kin", phone: "+919800000009", relation: "Sister" },
        },
      })
    );
    expect(made.status).toBe(201);
    const id = target.split("--").slice(0, 2).join("--");
    const csv = await (await manifest(createMockRequest(`/api/admin/departures/${id}/manifest`, { token: admin }), { params: Promise.resolve({ id }) })).text();
    expect(csv).toContain("Ravi Friend");
    expect(csv).toContain("+919800000009");
    const rooms = await (await manifest(createMockRequest(`/api/admin/departures/${id}/manifest`, { token: admin, searchParams: { as: "rooms" } }), { params: Promise.resolve({ id }) })).text();
    expect(rooms).toContain("Asha Lead + Ravi Friend");
  });

  it("is closed to guests", async () => {
    expect((await departures(createMockRequest("/api/admin/departures"))).status).toBe(401);
  });
});
