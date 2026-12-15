import { describe, it, expect } from "vitest";
import { signToken, signAdminToken, verifyToken, buildAuthCookie, buildLogoutCookie, COOKIE_NAME, ADMIN_COOKIE_NAME } from "@/lib/auth";
import { POST as adminLogin } from "@/app/api/admin/auth/login/route";
import { GET as adminMe } from "@/app/api/admin/auth/me/route";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { GET as meRoute } from "@/app/api/auth/me/route";
import { POST as logoutRoute } from "@/app/api/auth/logout/route";
import { createMockRequest } from "./helpers";

describe("Authentication & Authorization System", () => {
  it("signs and verifies valid JWT tokens with role and scout metadata", () => {
    const payload = { sub: "usr_123", role: "SCOUT", scoutId: "sct_456" };
    const token = signToken(payload);
    expect(typeof token).toBe("string");

    const decoded = verifyToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.sub).toBe("usr_123");
    expect(decoded?.role).toBe("SCOUT");
    expect(decoded?.scoutId).toBe("sct_456");
  });

  it("rejects tampered or malformed JWT tokens", () => {
    const token = signToken({ sub: "usr_123", role: "ADMIN" });
    const tampered = token.slice(0, -5) + "abcde";
    expect(verifyToken(tampered)).toBeNull();
    expect(verifyToken("not-a-token")).toBeNull();
  });

  it("builds secure httpOnly cookies with Lax SameSite", () => {
    const cookie = buildAuthCookie("test-token");
    expect(cookie).toContain(`${COOKIE_NAME}=test-token`);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Max-Age=604800"); // 7 days

    const logout = buildLogoutCookie();
    expect(logout).toContain("Max-Age=0");
  });

  it("fails login when email or password is missing", async () => {
    const req = createMockRequest("/api/auth/login", {
      method: "POST",
      body: { email: "admin@onexdestiny.com" }, // missing password
    });
    const res = await loginRoute(req);
    const json = await res.json();
    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
  });

  it("fails login with invalid password", async () => {
    const req = createMockRequest("/api/auth/login", {
      method: "POST",
      body: { email: "admin@onexdestiny.com", password: "wrong-password" },
    });
    const res = await loginRoute(req);
    const json = await res.json();
    expect(res.status).toBe(401);
    expect(json.code).toBe("INVALID_CREDENTIALS");
  });

  it("keeps team accounts out of the site sign-in and lets them into the CRM sign-in only", async () => {
    const creds = { email: "admin@onexdestiny.com", password: "changeme-in-production" };
    const site = await loginRoute(createMockRequest("/api/auth/login", { method: "POST", body: creds }));
    expect(site.status).toBe(403);
    expect((await site.json()).code).toBe("TEAM_ACCOUNT");
    expect(site.headers.get("Set-Cookie")).toBeNull();

    const crm = await adminLogin(createMockRequest("/api/admin/auth/login", { method: "POST", body: creds }));
    const json = await crm.json();
    expect(crm.status).toBe(200);
    expect(json.data.role).toBe("SUPER_ADMIN");
    const cookie = crm.headers.get("Set-Cookie") ?? "";
    expect(cookie).toContain(`${ADMIN_COOKIE_NAME}=`);
    expect(cookie).not.toContain(`${COOKIE_NAME}=`);

    const token = /oxd_admin=([^;]+)/.exec(cookie)![1];
    const me = await adminMe(createMockRequest("/api/admin/auth/me", { rawCookie: `${ADMIN_COOKIE_NAME}=${token}` }));
    expect(me.status).toBe(200);
    expect((await me.json()).data.email).toBe("admin@onexdestiny.com");
  });

  it("never lets a customer session into the CRM", async () => {
    // A member's site session, even a forged one claiming a team role, opens nothing in the CRM.
    const member = await adminMe(createMockRequest("/api/admin/auth/me", { rawCookie: `${COOKIE_NAME}=${signToken({ sub: "m1", role: "MEMBER" })}` }));
    expect(member.status).toBe(401);
    const claimed = await adminMe(createMockRequest("/api/admin/auth/me", { rawCookie: `${COOKIE_NAME}=${signToken({ sub: "m1", role: "SUPER_ADMIN" })}` }));
    expect(claimed.status).toBe(401);
    // A non-team account gets the same answer as a wrong password at the CRM sign-in.
    const res = await adminLogin(createMockRequest("/api/admin/auth/login", { method: "POST", body: { email: "nobody@example.com", password: "whatever-123" } }));
    expect(res.status).toBe(401);
  });

  it("never shows a team account as a customer on the site", async () => {
    const asTeam = await meRoute(createMockRequest("/api/auth/me", { rawCookie: `${COOKIE_NAME}=${signToken({ sub: "a1", role: "SUPER_ADMIN" })}` }));
    expect(asTeam.status).toBe(401);
    const crmTokenOnSite = await meRoute(createMockRequest("/api/auth/me", { rawCookie: `${COOKIE_NAME}=${signAdminToken({ sub: "a1", role: "ADMIN" })}` }));
    expect(crmTokenOnSite.status).toBe(401);
  });

  it("clears auth cookie on logout", async () => {
    const res = await logoutRoute();
    expect(res.status).toBe(200);
    expect(res.headers.get("Set-Cookie")).toContain("Max-Age=0");
  });
});
