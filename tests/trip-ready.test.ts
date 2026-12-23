import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const sent: Array<{ to: string; subject: string; html: string; text: string }> = [];
vi.mock("nodemailer", () => ({
  default: { createTransport: () => ({ sendMail: async (m: { to: string; subject: string; html: string; text: string }) => (sent.push(m), {}) }) },
}));

import { GET as bookingDocs } from "@/app/api/admin/bookings/[bookingNumber]/documents/route";
import { getPrisma } from "@/lib/prisma";
import { indiaDay } from "@/lib/attribution";
import { sealText } from "@/lib/pii";
import { addDays } from "@/lib/reviews/eligibility";
import { bookingExtras, compareNames, nameMatchText } from "@/lib/documents/names";
import { runBeforeYouFly } from "@/lib/mail/journey";
import { createMockRequest } from "./helpers";

const prisma = () => getPrisma()!;
const admin = { sub: "admin_1", role: "SUPER_ADMIN" };
const packages: string[] = [];
const bookings: string[] = [];
let n = 0;

beforeAll(() => {
  process.env.PII_KEY = Buffer.alloc(32, 7).toString("base64");
});
beforeEach(() => {
  process.env.SMTP_USER = "team@example.test";
  process.env.SMTP_PASS = "x";
  sent.length = 0;
});
afterAll(async () => {
  await prisma().emailMessage.deleteMany({ where: { bookingId: { in: bookings } } });
  await prisma().travellerVisa.deleteMany({ where: { bookingId: { in: bookings } } });
  await prisma().travellerDocument.deleteMany({ where: { bookingId: { in: bookings } } });
  await prisma().documentAccessLog.deleteMany({ where: { bookingId: { in: bookings } } });
  await prisma().inquiry.deleteMany({ where: { subject: { startsWith: "OXD-BK-READY-" } } });
  await prisma().booking.deleteMany({ where: { id: { in: bookings } } });
  await prisma().package.deleteMany({ where: { id: { in: packages } } });
});

async function booking(trip: string, start: string, opts: { travellers?: number; names?: string[]; emergency?: unknown } = {}) {
  const i = ++n;
  const pkg = await prisma().package.create({
    data: { slug: `${trip}--ready-${start}--c${Date.now()}${i}`, name: "Ready test", destination: "x", durationDays: 5, durationNights: 4, priceFrom: 1000, seatsTotal: 10, seatsAvailable: 10 },
  });
  packages.push(pkg.id);
  const bookingNumber = `OXD-BK-READY-${Date.now()}-${i}`;
  const b = await prisma().booking.create({
    data: { bookingNumber, userId: "admin_1", packageId: pkg.id, travellers: opts.travellers ?? 1, leadName: "Ravi Menon", leadEmail: `ravi${i}@guest-mail.in`, leadPhone: "+919988776615", status: "CONFIRMED", totalAmount: 1000 },
  });
  bookings.push(b.id);
  if (opts.names || opts.emergency) {
    await prisma().inquiry.create({
      data: {
        kind: "TRIP",
        status: "NEW",
        name: "Ravi Menon",
        email: b.leadEmail,
        phone: b.leadPhone,
        subject: bookingNumber,
        payload: { manifest: (opts.names ?? []).map((fullName, k) => ({ fullName, isLead: k === 0 })), emergencyContact: (opts.emergency ?? null) as object },
      },
    });
  }
  return b;
}

async function passportFor(bookingId: string, index: number, fullName: string) {
  const details = { docType: "PASSPORT", fullName, number: "Z1234567", nationality: "Indian", dob: "1990-04-02", expiry: "2032-01-01" };
  await prisma().travellerDocument.create({
    data: { bookingId, travellerIndex: index, docType: "PASSPORT", secret: sealText(JSON.stringify(details), `doc:${bookingId}:${index}`), last4: "4567", consentAt: new Date(), deleteAfter: new Date(Date.now() + 86_400_000 * 90) },
  });
}

describe("Passport name vs booked name", () => {
  it("tells same, reordered, shortened and different names apart", () => {
    expect(compareNames("Ravi Menon", "RAVI MENON")).toBe("SAME");
    expect(compareNames("Mr. Ravi Menon", "Ravi  Menon")).toBe("SAME");
    expect(compareNames("Menon Ravi", "Ravi Menon")).toBe("ORDER");
    expect(compareNames("Ravi Menon", "Ravi Kumar Menon")).toBe("PARTIAL");
    expect(compareNames("R Menon", "Ravi Menon")).toBe("PARTIAL");
    expect(compareNames("José Álvarez", "JOSE ALVAREZ")).toBe("SAME");
    expect(compareNames("Ravi Menon", "Priya Nair")).toBe("DIFFERENT");
    expect(compareNames("Ravi Kumar Menon", "Ravi Menon")).toBe("DIFFERENT");
    expect(compareNames("", "Ravi")).toBeNull();
    expect(nameMatchText("SAME")).toBeNull();
    expect(nameMatchText("DIFFERENT")).toMatch(/Check with the guest/);
  });

  it("shows the CRM a warning without showing the passport name", async () => {
    const start = addDays(indiaDay(), 40);
    const b = await booking("thailand-islands-and-krabi", start, { travellers: 2, names: ["Ravi Menon", "Priya Nair"], emergency: { name: "Asha Menon", phone: "+919811122233", relation: "Sister" } });
    await passportFor(b.id, 0, "RAVI KUMAR MENON");
    await passportFor(b.id, 1, "ANITA DESAI");
    const res = await bookingDocs(createMockRequest("/x", { token: admin }), { params: Promise.resolve({ bookingNumber: b.bookingNumber }) });
    const body = await res.text();
    expect(body).not.toContain("ANITA");
    expect(body).not.toContain("Z1234567");
    const data = JSON.parse(body).data as { documents: { travellerIndex: number; bookedName: string; nameMatch: string }[]; tripEnd: string; emergency: unknown };
    expect(data.documents.map((d) => [d.bookedName, d.nameMatch])).toEqual([
      ["Ravi Menon", "PARTIAL"],
      ["Priya Nair", "DIFFERENT"],
    ]);
    expect(data.tripEnd).toBe(addDays(start, 4));
    expect(data.emergency).toEqual({ name: "Asha Menon", phone: "+919811122233", relation: "Sister" });
  });

  it("falls back to the lead's name when there's no manifest", async () => {
    const b = await booking("thailand-islands-and-krabi", addDays(indiaDay(), 40), { travellers: 2 });
    expect(await bookingExtras(prisma(), b)).toEqual({ names: ["Ravi Menon", ""], emergency: null });
  });
});

describe("Before you fly", () => {
  it("emails trips abroad starting within 3 days, once, with the arrival card", async () => {
    const today = indiaDay();
    const thai = await booking("thailand-islands-and-krabi", addDays(today, 3));
    const later = await booking("thailand-islands-and-krabi", addDays(today, 4));
    const india = await booking("spiti-high-desert-circuit", addDays(today, 2));
    await runBeforeYouFly(prisma(), today);
    const mine = sent.filter((m) => [thai, later, india].some((b) => m.to === b.leadEmail));
    expect(mine.map((m) => m.to)).toEqual([thai.leadEmail]);
    expect(mine[0].subject).toMatch(new RegExp(`^Three days to go: .+ · ${thai.bookingNumber}$`));
    expect(mine[0].text).toContain("Thailand Digital Arrival Card");
    expect(mine[0].text).toContain("https://tdac.immigration.go.th");
    expect(mine[0].text).toContain("We still don't have one passport.");

    sent.length = 0;
    await runBeforeYouFly(prisma(), today);
    expect(sent.filter((m) => m.to === thai.leadEmail)).toHaveLength(0);
  });

  it("names visas still missing on a trip where we apply", async () => {
    const today = indiaDay();
    const sg = await booking("singapore-futuristic-garden-city", addDays(today, 2), { travellers: 2 });
    await passportFor(sg.id, 0, "RAVI MENON");
    await passportFor(sg.id, 1, "PRIYA NAIR");
    await prisma().travellerVisa.create({ data: { bookingId: sg.id, travellerIndex: 0, status: "APPROVED", deleteAfter: new Date(Date.now() + 86_400_000 * 60) } });
    await runBeforeYouFly(prisma(), today);
    const m = sent.find((x) => x.to === sg.leadEmail)!;
    expect(m.text).toContain("One visa isn't approved yet.");
    expect(m.text).not.toContain("passport.");
    expect(m.text).toContain("SG Arrival Card");
    expect(m.text).toContain("printed copy of each traveller's Singapore visa");
  });
});
