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
    const child = await book([{ fullName: "Anil", age: 40 }, { fullName: "Bina", age: 9 }]);
    expect(child.status).toBe(400);
    expect((await child.json()).code).toBe("AGE_RULE");
    expect((await book([{ fullName: "Teen", age: "16" }])).status).toBe(400);
    // Every traveller needs a name and an age, from the site or the app.
    const noAge = await book([{ fullName: "Parent", age: 44 }, { fullName: "Friend" }]);
    expect((await noAge.json()).code).toBe("TRAVELLERS_REQUIRED");
    expect((await (await book([{ fullName: "Only One", age: 30 }], { travellers: 2 })).json()).code).toBe("TRAVELLERS_REQUIRED");
    const family = await book([{ fullName: "Parent", age: 44 }, { fullName: "Teen", age: 14 }], { insuranceConfirmed: true });
    expect(family.status).toBe(201);
    const n = (await family.json()).data.bookingNumber;
    const payload = (await prisma.inquiry.findFirst({ where: { kind: "TRIP", subject: n } }))?.payload as Record<string, unknown>;
    expect(typeof payload.insuranceConfirmed).toBe("string");
  });
});

describe("Trips abroad", () => {
  it("need the insurance tick on every booking", async () => {
    const res = await createBooking(
      await bookingRequest({
        body: { packageSlug: "dubai-skylines-and-desert-dunes--dxb-2027-02-10--delhi", travellers: 1, leadName: "Abroad Guest", leadEmail: `ins_${tag()}@example.com`, leadPhone: phone(), manifest: [{ fullName: "Abroad Guest", age: 30 }], insuranceConfirmed: false },
      })
    );
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("INSURANCE_REQUIRED");
  });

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
