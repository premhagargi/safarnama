/** Two-step sign-in for CRM staff: the codes, turning it on, signing in with it, turning it off. */
import { describe, it, expect, afterAll } from "vitest";
import bcrypt from "bcryptjs";
import { POST as login } from "@/app/api/admin/auth/login/route";
import { GET as status, POST as setup, DELETE as turnOff } from "@/app/api/admin/auth/totp/route";
import { base32Decode, base32Encode, codeAt, matchStep, stepAt } from "@/lib/admin/totp";
import { getPrisma } from "@/lib/prisma";
import { createMockRequest } from "./helpers";
import { NextRequest } from "next/server";

const prisma = getPrisma()!;
const EMAIL = `totp_${Date.now()}@onexdestiny.com`;
const PASSWORD = "Totp-test-pass-42";
const signIn = (body: Record<string, unknown>) =>
  login(new NextRequest("http://localhost/api/admin/auth/login", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json", "x-forwarded-for": `10.77.${Math.floor(Math.random() * 250)}.1` } }));

afterAll(async () => {
  const u = await prisma.user.findUnique({ where: { email: EMAIL } });
  if (u) {
    await prisma.staffTotp.deleteMany({ where: { userId: u.id } });
    await prisma.user.delete({ where: { id: u.id } }).catch(() => null);
  }
});

describe("Authenticator codes", () => {
  it("match the RFC 6238 test vector", () => {
    const secret = base32Encode(Buffer.from("12345678901234567890"));
    expect(codeAt(secret, stepAt(59_000))).toBe("287082");
    expect(codeAt(secret, stepAt(1_111_111_109_000))).toBe("081804");
    expect(base32Decode(secret).toString()).toBe("12345678901234567890");
  });
  it("accept one step either side, and nothing else", () => {
    const secret = base32Encode(Buffer.from("abcdefghijabcdefghij"));
    const now = 1_800_000_000_000;
    expect(matchStep(secret, codeAt(secret, stepAt(now) - 1), now)).toBe(stepAt(now) - 1);
    expect(matchStep(secret, codeAt(secret, stepAt(now) + 2), now)).toBeNull();
    expect(matchStep(secret, "12345", now)).toBeNull();
  });
});

describe("Two-step sign-in", () => {
  it("is turned on with a first code, then asked for at every sign-in, and each code works once", async () => {
    const user = await prisma.user.create({ data: { email: EMAIL, name: "Totp Staff", role: "ADMIN", passwordHash: await bcrypt.hash(PASSWORD, 4) } });
    const me = { sub: user.id, role: "ADMIN" };
    expect((await (await status(createMockRequest("/x", { token: me }))).json()).data).toMatchObject({ ready: true, enabled: false });

    const started = (await (await setup(createMockRequest("/x", { method: "POST", token: me, body: { action: "start" } }))).json()).data;
    expect(started.qr).toMatch(/^data:image\/png;base64,/);
    const secret = started.secret.replace(/\s/g, "");
    // Not on until confirmed: sign-in still works with the password alone.
    expect((await signIn({ email: EMAIL, password: PASSWORD })).status).toBe(200);

    const now = Date.now();
    expect((await setup(createMockRequest("/x", { method: "POST", token: me, body: { action: "confirm", code: "000000" } }))).status).toBe(400);
    expect((await setup(createMockRequest("/x", { method: "POST", token: me, body: { action: "confirm", code: codeAt(secret, stepAt(now) - 1) } }))).status).toBe(200);

    const noCode = await signIn({ email: EMAIL, password: PASSWORD });
    expect(noCode.status).toBe(401);
    expect((await noCode.json()).code).toBe("CODE_REQUIRED");
    // A wrong password never reaches the code step.
    expect((await (await signIn({ email: EMAIL, password: "wrong", code: "123456" })).json()).code).toBe("INVALID_CREDENTIALS");

    const fresh = codeAt(secret, stepAt(now));
    const good = await signIn({ email: EMAIL, password: PASSWORD, code: fresh });
    expect(good.status).toBe(200);
    expect(good.headers.get("set-cookie")).toContain("oxd_admin=");
    // The same code (or the older one used to confirm) doesn't work again.
    expect((await (await signIn({ email: EMAIL, password: PASSWORD, code: fresh })).json()).code).toBe("BAD_CODE");

    // Turning off needs a current code; a super admin can turn it off for someone.
    expect((await turnOff(createMockRequest("/x", { method: "DELETE", token: me, body: { code: "111111" } }))).status).toBe(400);
    expect((await turnOff(createMockRequest("/x", { method: "DELETE", token: me, body: { userId: "someone" } }))).status).toBe(403);
    expect((await turnOff(createMockRequest("/x", { method: "DELETE", token: { sub: "admin_1", role: "SUPER_ADMIN" }, body: { userId: user.id } }))).status).toBe(200);
    expect((await signIn({ email: EMAIL, password: PASSWORD })).status).toBe(200);
  });
});
