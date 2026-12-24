import { afterAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as send } from "@/app/api/auth/otp/send/route";
import { POST as verify } from "@/app/api/auth/otp/verify/route";
import { POST as refresh } from "@/app/api/auth/app/refresh/route";
import { POST as signout } from "@/app/api/auth/app/signout/route";
import { GET as me } from "@/app/api/auth/me/route";
import { getPrisma } from "@/lib/prisma";

const prisma = getPrisma()!;
const EMAIL = `app-guest-${Date.now()}@test.local`;
let caller = 0;
// Each call comes from its own address, so the limit on codes per person doesn't stop the tests.
const ask = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost${path}`, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${++caller}`, ...headers } });
const APP = { "x-oxd-client": "app" };

async function signIn(headers: Record<string, string>, extra: Record<string, unknown> = {}) {
  const sent = (await (await send(ask("/api/auth/otp/send", { email: EMAIL, purpose: "account" }))).json()).data;
  return verify(ask("/api/auth/otp/verify", { email: EMAIL, otp: sent.debugOtp, challengeToken: sent.challengeToken, ...extra }, headers));
}
const swap = async (refreshToken: string) => {
  const res = await refresh(ask("/api/auth/app/refresh", { refreshToken }));
  return { status: res.status, body: await res.json() };
};

afterAll(async () => {
  await prisma.emailSubscriber.deleteMany({ where: { email: EMAIL } });
  await prisma.user.deleteMany({ where: { email: EMAIL } });
});

describe("signing in from the phone app", () => {
  it("gives the app its own tokens and no cookie, and the site a cookie and no tokens", async () => {
    const app = await signIn(APP, { device: "Test phone" });
    const { data } = await app.json();
    expect(app.headers.get("set-cookie")).toBeNull();
    expect(data.session.refreshToken).toMatch(/^[\w-]{43}$/);
    const who = await me(new NextRequest("http://localhost/api/auth/me", { headers: { authorization: `Bearer ${data.session.accessToken}` } }));
    expect((await who.json()).data.email).toBe(EMAIL);

    const site = await signIn({});
    expect(site.headers.get("set-cookie")).toContain("oxd_token=");
    expect((await site.json()).data.session).toBeUndefined();
  });

  it("keeps only a fingerprint of the refresh token", async () => {
    const { data } = await (await signIn(APP)).json();
    const rows = await prisma.appSession.findMany({ where: { user: { email: EMAIL } } });
    expect(JSON.stringify(rows)).not.toContain(data.session.refreshToken);
  });

  it("swaps the refresh token each time, forgives one lost answer, and refuses a copied old one", async () => {
    const first = (await (await signIn(APP)).json()).data.session.refreshToken as string;
    const lost = await swap(first);
    expect(lost.status).toBe(200);
    // The answer never reached the phone, so it asks again with what it has.
    const second = await swap(first);
    expect(second.status).toBe(200);
    const third = await swap(second.body.data.refreshToken);
    expect(third.status).toBe(200);
    expect((await swap(first)).body.code).toBe("SIGNED_OUT");
    expect((await swap(lost.body.data.refreshToken)).status).toBe(401);
    expect((await swap("nonsense")).status).toBe(401);
  });

  it("signs the phone out for good", async () => {
    const token = (await (await signIn(APP)).json()).data.session.refreshToken as string;
    expect((await signout(ask("/api/auth/app/signout", { refreshToken: token }))).status).toBe(200);
    expect((await swap(token)).status).toBe(401);
  });

  it("subscribes to trip news only when the box was ticked", async () => {
    expect(await prisma.emailSubscriber.findUnique({ where: { email: EMAIL } })).toBeNull();
    await signIn(APP, { tripNews: true });
    expect(await prisma.emailSubscriber.findUnique({ where: { email: EMAIL } })).toMatchObject({ status: "SUBSCRIBED", consentNote: expect.stringContaining("app") });
  });
});
