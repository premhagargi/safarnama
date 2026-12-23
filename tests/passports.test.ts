import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as list } from "@/app/api/user/passports/route";
import { PUT as save, DELETE as remove } from "@/app/api/user/passports/[travellerId]/route";
import { POST as reveal } from "@/app/api/user/passports/[travellerId]/reveal/route";
import { POST as sendCode } from "@/app/api/auth/otp/send/route";
import { POST as upload } from "@/app/api/documents/[token]/route";
import { POST as download } from "@/app/api/user/data/route";
import { getPrisma } from "@/lib/prisma";
import { indiaDay } from "@/lib/attribution";
import { addDays } from "@/lib/reviews/eligibility";
import { signDocsToken } from "@/lib/documents/link";
import { checkPassport, passportStatus, addMonths } from "@/lib/passports/rules";
import { mrzLines } from "@/lib/passports/mrz";
import { purgeSavedPassports } from "@/lib/passports/service";
import { NextRequest } from "next/server";
import { createMockRequest } from "./helpers";

const prisma = () => getPrisma()!;
const today = indiaDay();
const users: string[] = [];
const packages: string[] = [];
const bookings: string[] = [];
let calls = 0;

const req = (url: string, userId: string | null, body?: unknown, method = body ? "POST" : "GET") => {
  const r = createMockRequest(url, { method, body, token: userId ? { sub: userId, role: "MEMBER" } : undefined });
  r.headers.set("x-forwarded-for", `10.30.0.${++calls}`);
  return r;
};
const read = async (res: Response) => (await res.json()) as { data?: any; error?: string; code?: string };
const at = (travellerId: string) => ({ params: Promise.resolve({ travellerId }) });

const GOOD = {
  surname: "Rao",
  givenNames: "Asha",
  number: "K1234567",
  nationality: "Indian",
  sex: "F",
  dob: "1994-03-02",
  placeOfBirth: "Belagavi",
  placeOfIssue: "Bengaluru",
  issuedOn: addDays(today, -400),
  expiresOn: addMonths(addDays(today, -400), 120),
  consent: true,
};

async function person(tag: string) {
  const u = await prisma().user.create({ data: { email: `pp-${tag}-${Date.now()}@test.local`, name: "Asha Rao", role: "MEMBER" } });
  users.push(u.id);
  const t = await prisma().savedTraveller.create({ data: { userId: u.id, fullName: "Asha Rao", isLead: true } });
  return { user: u, traveller: t };
}

beforeAll(() => {
  process.env.PII_KEY = Buffer.alloc(32, 9).toString("base64");
});
afterAll(async () => {
  await prisma().travellerDocument.deleteMany({ where: { bookingId: { in: bookings } } });
  await prisma().booking.deleteMany({ where: { id: { in: bookings } } });
  await prisma().package.deleteMany({ where: { id: { in: packages } } });
  await prisma().savedTraveller.deleteMany({ where: { userId: { in: users } } });
  await prisma().user.deleteMany({ where: { id: { in: users } } });
});

describe("Passport rules", () => {
  const opts = { today, keepNumber: false };
  it("accepts a real Indian passport and reads names as printed", () => {
    const r = checkPassport(GOOD, opts);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.details).toMatchObject({ surname: "RAO", givenNames: "ASHA", number: "K1234567" });
  });
  it("accepts the two-letter numbers on newer Indian chip passports, typed any way", () => {
    for (const number of ["AB123456", "AB1234567", "ab 123 456", "QX0123450"]) expect(checkPassport({ ...GOOD, number }, opts).ok, number).toBe(true);
    for (const number of ["ABC12345", "AB12345", "AB12345678", "A1B23456", "12345678"]) expect(checkPassport({ ...GOOD, number }, opts), number).toMatchObject({ ok: false, field: "number" });
  });
  it("refuses Aadhaar, bad Indian numbers, expired passports, impossible dates and no consent", () => {
    expect(checkPassport({ ...GOOD, number: "123412341234" }, opts)).toMatchObject({ ok: false, field: "number" });
    expect(checkPassport({ ...GOOD, number: "Q1234567" }, opts)).toMatchObject({ ok: false, field: "number" });
    expect(checkPassport({ ...GOOD, number: "K0234567" }, opts)).toMatchObject({ ok: false, field: "number" });
    expect(checkPassport({ ...GOOD, expiresOn: addDays(today, -1) }, opts)).toMatchObject({ ok: false, field: "expiresOn" });
    expect(checkPassport({ ...GOOD, expiresOn: addMonths(GOOD.issuedOn, 12 * 11) }, opts)).toMatchObject({ ok: false, field: "expiresOn" });
    expect(checkPassport({ ...GOOD, issuedOn: "1990-01-01" }, opts)).toMatchObject({ ok: false, field: "issuedOn" });
    expect(checkPassport({ ...GOOD, consent: false }, opts)).toMatchObject({ ok: false, field: "consent" });
  });
  it("lets an edit keep the saved number, and other nationalities use their own format", () => {
    expect(checkPassport({ ...GOOD, number: "" }, { today, keepNumber: true }).ok).toBe(true);
    expect(checkPassport({ ...GOOD, number: "" }, opts)).toMatchObject({ ok: false, field: "number" });
    expect(checkPassport({ ...GOOD, nationality: "British", number: "123456789" }, opts).ok).toBe(true);
  });
  it("warns 6 months before expiry", () => {
    expect(passportStatus(addMonths(today, 7), today)).toBe("VALID");
    expect(passportStatus(addMonths(today, 5), today)).toBe("RENEW_SOON");
    expect(passportStatus(addDays(today, -1), today)).toBe("EXPIRED");
  });
  it("builds the machine-readable lines with ICAO check digits", () => {
    // ICAO 9303 specimen: number L898902C3 → 6, born 12 Aug 1974 → 2, expires 15 Apr 2012 → 9.
    const [l1, l2] = mrzLines({ surname: "Eriksson", givenNames: "Anna Maria", number: "L898902C3", nationality: "Utopian", sex: "F", dob: "1974-08-12", expiresOn: "2012-04-15" });
    expect(l1).toBe("P<<<<ERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<");
    expect(l2.slice(0, 10)).toBe("L898902C36");
    expect(l2.slice(13, 21)).toBe("7408122F");
    expect(l2.slice(21, 28)).toBe("1204159");
    expect(l1).toHaveLength(44);
    expect(l2).toHaveLength(44);
  });
});

describe("Saved passports in the account", () => {
  it("saves encrypted, sends back only the last 4, and edits without retyping the number", async () => {
    const { user, traveller } = await person("save");
    const put = await save(req(`/api/user/passports/${traveller.id}`, user.id, GOOD, "PUT"), at(traveller.id));
    expect(put.status).toBe(201);
    const row = await prisma().savedPassport.findUniqueOrThrow({ where: { travellerId: traveller.id } });
    expect(row.secret).not.toContain("K1234567");
    expect(row.secret).not.toContain("ASHA");
    expect(row.last4).toBe("4567");

    const body = await read(await list(req("/api/user/passports", user.id)));
    const shown = body.data.travellers[0].passport;
    expect(shown).toMatchObject({ last4: "4567", givenNames: "ASHA", status: "VALID" });
    expect(JSON.stringify(body)).not.toContain("K1234567");

    const edit = await save(req(`/api/user/passports/${traveller.id}`, user.id, { ...GOOD, number: "", placeOfIssue: "Mumbai" }, "PUT"), at(traveller.id));
    expect(edit.status).toBe(200);
    expect((await read(edit)).data.passport).toMatchObject({ last4: "4567", placeOfIssue: "MUMBAI" });
  });

  it("shows the full number only with an emailed code", async () => {
    const { user, traveller } = await person("reveal");
    await save(req(`/api/user/passports/${traveller.id}`, user.id, GOOD, "PUT"), at(traveller.id));
    expect((await reveal(req(`/api/user/passports/${traveller.id}/reveal`, user.id, {}), at(traveller.id))).status).toBe(400);
    const sent = await read(await sendCode(req("/api/auth/otp/send", null, { email: user.email, purpose: "account" })));
    const res = await reveal(req(`/api/user/passports/${traveller.id}/reveal`, user.id, { code: sent.data.debugOtp, challengeToken: sent.data.challengeToken }), at(traveller.id));
    expect(res.status).toBe(200);
    expect((await read(res)).data.number).toBe("K1234567");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("keeps each account to its own travellers", async () => {
    const a = await person("owner");
    const b = await person("other");
    await save(req(`/api/user/passports/${a.traveller.id}`, a.user.id, GOOD, "PUT"), at(a.traveller.id));
    expect((await save(req(`/api/user/passports/${a.traveller.id}`, b.user.id, GOOD, "PUT"), at(a.traveller.id))).status).toBe(404);
    expect((await remove(req(`/api/user/passports/${a.traveller.id}`, b.user.id, undefined, "DELETE"), at(a.traveller.id))).status).toBe(404);
    expect((await list(req("/api/user/passports", null))).status).toBe(401);
    expect(await prisma().savedPassport.count({ where: { travellerId: a.traveller.id } })).toBe(1);
  });

  it("deletes for good, also with the traveller", async () => {
    const { user, traveller } = await person("delete");
    await save(req(`/api/user/passports/${traveller.id}`, user.id, GOOD, "PUT"), at(traveller.id));
    expect((await remove(req(`/api/user/passports/${traveller.id}`, user.id, undefined, "DELETE"), at(traveller.id))).status).toBe(200);
    expect(await prisma().savedPassport.count({ where: { travellerId: traveller.id } })).toBe(0);

    await save(req(`/api/user/passports/${traveller.id}`, user.id, GOOD, "PUT"), at(traveller.id));
    await prisma().savedTraveller.delete({ where: { id: traveller.id } });
    expect(await prisma().savedPassport.count({ where: { travellerId: traveller.id } })).toBe(0);
  });

  it("clears expired and long-unused passports, and keeps the rest", async () => {
    const { user, traveller } = await person("purge");
    await save(req(`/api/user/passports/${traveller.id}`, user.id, GOOD, "PUT"), at(traveller.id));
    expect(await purgeSavedPassports(prisma(), today)).toBe(0);
    const later = new Date(Date.now() + 366 * 86_400_000);
    expect(await purgeSavedPassports(prisma(), today, later)).toBeGreaterThanOrEqual(1);
    expect(await prisma().savedPassport.count({ where: { travellerId: traveller.id } })).toBe(0);
  });

  it("gives only the last 4 in the data download", async () => {
    const { user, traveller } = await person("export");
    await save(req(`/api/user/passports/${traveller.id}`, user.id, GOOD, "PUT"), at(traveller.id));
    const sent = await read(await sendCode(req("/api/auth/otp/send", null, { email: user.email, purpose: "account" })));
    const res = await read(await download(req("/api/user/data", user.id, { code: sent.data.debugOtp, challengeToken: sent.data.challengeToken })));
    expect(res.data.profile.savedTravellers[0].passport).toMatchObject({ numberEndsWith: "4567" });
    expect(JSON.stringify(res)).not.toContain("K1234567");
  });
});

describe("Using a saved passport for a trip", () => {
  async function abroadBooking(userId: string) {
    const start = addDays(today, 60);
    const pkg = await prisma().package.create({
      data: { slug: `thailand-islands-and-krabi--pp-${start}--c${Date.now()}`, name: "Thailand test", destination: "x", durationDays: 5, durationNights: 4, priceFrom: 1000, seatsTotal: 10, seatsAvailable: 10 },
    });
    packages.push(pkg.id);
    const b = await prisma().booking.create({
      data: { bookingNumber: `OXD-BK-PP-${Date.now()}`, userId, packageId: pkg.id, status: "CONFIRMED", travellers: 1, leadName: "Asha Rao", leadEmail: `pp${Date.now()}@guest-mail.in`, leadPhone: "+919988776615", totalAmount: 1000 },
    });
    bookings.push(b.id);
    return { booking: b, start };
  }
  const form = (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    f.set("file", new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])], "p.jpg", { type: "image/jpeg" }));
    return f;
  };
  const post = (f: FormData, userId: string | null) => {
    const r = createMockRequest("/api/documents/x", { token: userId ? { sub: userId, role: "MEMBER" } : undefined });
    const headers: Record<string, string> = { "x-forwarded-for": `10.31.0.${++calls}` };
    const cookie = r.headers.get("cookie");
    if (cookie) headers.cookie = cookie;
    return new NextRequest("http://localhost:3000/api/documents/x", { method: "POST", body: f, headers });
  };

  it("fills the number from the account on the server, and only for the booking's own account", async () => {
    const { user, traveller } = await person("trip");
    await save(req(`/api/user/passports/${traveller.id}`, user.id, GOOD, "PUT"), at(traveller.id));
    const { booking, start } = await abroadBooking(user.id);
    const token = signDocsToken(booking.bookingNumber, start);
    const fields = { traveller: "0", docType: "PASSPORT", fullName: "ASHA RAO", number: "", nationality: "Indian", dob: GOOD.dob, expiry: GOOD.expiresOn, consent: "yes", savedPassport: traveller.id };
    const params = { params: Promise.resolve({ token }) };

    const stranger = await person("stranger");
    expect((await upload(post(form(fields), stranger.user.id), params)).status).toBe(401);
    expect((await upload(post(form(fields), null), { params: Promise.resolve({ token }) })).status).toBe(401);

    const ok = await upload(post(form(fields), user.id), { params: Promise.resolve({ token }) });
    expect(ok.status).toBe(201);
    const doc = await prisma().travellerDocument.findFirstOrThrow({ where: { bookingId: booking.id } });
    expect(doc.last4).toBe("4567");
    expect((await prisma().savedPassport.findUniqueOrThrow({ where: { travellerId: traveller.id } })).lastUsedAt).not.toBeNull();
  });
});
