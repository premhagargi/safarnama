import { describe, it, expect } from "vitest";
import { signToken, verifyToken, buildAuthCookie, buildLogoutCookie, COOKIE_NAME } from "@/lib/auth";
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

  it("successfully authenticates seeded SUPER_ADMIN and sets auth cookie", async () => {
    const req = createMockRequest("/api/auth/login", {
      method: "POST",
      body: { email: "admin@onexdestiny.com", password: "changeme-in-production" },
    });
    const res = await loginRoute(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.role).toBe("SUPER_ADMIN");
    expect(res.headers.get("Set-Cookie")).toContain(COOKIE_NAME);
  });

  it("guards /api/auth/me against unauthenticated calls and allows valid sessions", async () => {
    // Unauthenticated
    const anonReq = createMockRequest("/api/auth/me");
    const anonRes = await meRoute(anonReq);
    expect(anonRes.status).toBe(401);

    // Authenticated
    const authReq = createMockRequest("/api/auth/me", {
      token: { sub: "admin@onexdestiny.com", role: "SUPER_ADMIN" },
    });
    // In our seed, find admin ID
    const loginReq = createMockRequest("/api/auth/login", {
      method: "POST",
      body: { email: "admin@onexdestiny.com", password: "changeme-in-production" },
    });
    const loginRes = await loginRoute(loginReq);
    const adminUser = (await loginRes.json()).data;

    const authedMeReq = createMockRequest("/api/auth/me", {
      token: { sub: adminUser.id, role: "SUPER_ADMIN" },
    });
    const authedMeRes = await meRoute(authedMeReq);
    const authedJson = await authedMeRes.json();

    expect(authedMeRes.status).toBe(200);
    expect(authedJson.data.email).toBe("admin@onexdestiny.com");
  });

  it("clears auth cookie on logout", async () => {
    const res = await logoutRoute();
    expect(res.status).toBe(200);
    expect(res.headers.get("Set-Cookie")).toContain("Max-Age=0");
  });
});
