/** Prem's rules from 30 Dec 2026: age, insurance abroad, visa fees and refusals. */
import { describe, it, expect } from "vitest";
import { POST as createBooking } from "@/app/api/bookings/route";
import { ageProblem, insuranceRequired, visaFor } from "@/lib/trip-rules";
import { allTrips } from "@/data/queries";
import { getPrisma } from "@/lib/prisma";
import { bookingRequest } from "./helpers";

const prisma = getPrisma()!;
const SLUG = "udaipur-lake-house--udr-2027-02-22--delhi";
const tag = () => `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
const phone = () => `+9195${Math.floor(10000000 + Math.random() * 89999999)}`;
const book = async (manifest: unknown[], extra: Record<string, unknown> = {}) =>
  createBooking(await bookingRequest({ body: { packageSlug: SLUG, travellers: manifest.length, leadName: "Age Rule", leadEmail: `age_${tag()}@example.com`, leadPhone: phone(), manifest, ...extra } }));

describe("Age rule", () => {
  it("allows 12 and up, and under-18s only with an adult", () => {
    expect(ageProblem([30, 12])).toBeNull();
    expect(ageProblem([30, 11])).toMatch(/12 or older/);
    expect(ageProblem([16, 15])).toMatch(/parent or guardian/);
    expect(ageProblem([null, undefined])).toBeNull();
  });
  it("is enforced on bookings that send ages", async () => {
    const child = await book([{ fullName: "A", age: 40 }, { fullName: "B", age: 9 }]);
    expect(child.status).toBe(400);
    expect((await child.json()).code).toBe("AGE_RULE");
    expect((await book([{ fullName: "Teen", age: "16" }])).status).toBe(400);
    const family = await book([{ fullName: "Parent", age: 44 }, { fullName: "Teen", age: 14 }], { insuranceConfirmed: true });
    expect(family.status).toBe(201);
    const n = (await family.json()).data.bookingNumber;
    const payload = (await prisma.inquiry.findFirst({ where: { kind: "TRIP", subject: n } }))?.payload as Record<string, unknown>;
    expect(typeof payload.insuranceConfirmed).toBe("string");
  });
});

describe("Trips abroad", () => {
  it("say insurance is required and name the visa fee where a visa is needed", () => {
    for (const t of allTrips()) {
      const abroad = insuranceRequired(t.destination);
      const insurance = t.excluded.find((x) => /insurance/i.test(x)) ?? "";
      expect(insurance).toMatch(abroad ? /required/ : /recommended/);
      if (visaFor(t.destination)) expect(t.excluded.some((x) => /visa fee/i.test(x))).toBe(true);
    }
    expect(visaFor("thailand")).toBeNull();
    expect(visaFor("spiti")).toBeNull();
  });
});
