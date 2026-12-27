import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, connectSession, explain, messageFor } from "~/lib/api";

const answer = (status: number, body: unknown) => vi.fn(async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  connectSession(null);
});

describe("talking to the site", () => {
  it("unwraps the answer and signs the request, without cookies", async () => {
    const fetch = answer(200, { success: true, data: { ok: 1 } });
    vi.stubGlobal("fetch", fetch);
    connectSession({ token: async () => "t0", renew: async () => null });
    expect(await api("/api/user/bookings?page=2", { body: { a: 1 }, idempotencyKey: "k1" })).toEqual({ ok: 1 });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/api\/user\/bookings\/\?page=2$/);
    expect(init).toMatchObject({ method: "POST", credentials: "omit", headers: { Authorization: "Bearer t0", "Idempotency-Key": "k1" } });
  });

  it("never shows a guest a server's own error text", async () => {
    vi.stubGlobal("fetch", answer(500, { success: false, error: "PrismaClientKnownRequestError" }));
    const e = (await api("/api/x").catch((x: unknown) => x)) as ApiError;
    expect(e.message).not.toMatch(/Prisma/);
    expect(e.retryable).toBe(true);
    vi.stubGlobal("fetch", answer(502, "<html>"));
    expect(explain(await api("/api/x").catch((x: unknown) => x))).toMatch(/our side/);
  });

  it("keeps the site's sentences for guests, and drops field names and stock answers", () => {
    expect(messageFor(413, "That file is over 3.5 MB. Choose a smaller one.")).toBe("That file is over 3.5 MB. Choose a smaller one.");
    expect(messageFor(400, "leadPhone is required")).toBe("That didn’t work. Try again.");
    expect(messageFor(400, "travellers must be an integer between 1 and 20")).toBe("That didn’t work. Try again.");
    expect(messageFor(404, "Booking not found")).toMatch(/couldn’t find/);
    expect(messageFor(403, "Forbidden")).not.toMatch(/Forbidden/);
    expect(messageFor(401, "Unauthorized")).toMatch(/signed out/);
    expect(messageFor(503, "Saved passports aren't switched on yet.")).toBe("Saved passports aren't switched on yet.");
    expect(messageFor(429, "Too many tries. Wait 432s and try again.")).toBe("Too many tries. Wait 8 minutes, then try again.");
  });

  it("says so when the phone is offline", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Network request failed"))));
    const e = (await api("/api/x").catch((x: unknown) => x)) as ApiError;
    expect(e.offline).toBe(true);
    expect(e.message).toMatch(/offline/);
  });

  it("gives up on an answer that never comes", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", (_: string, init: RequestInit) => new Promise((_ok, no) => init.signal!.addEventListener("abort", () => no(new Error("aborted")))));
    const waiting = api("/api/x", { timeoutMs: 1000 }).catch((x: unknown) => x);
    await vi.advanceTimersByTimeAsync(1001);
    expect(((await waiting) as ApiError).code).toBe("TIMEOUT");
  });

  it("asks again once with a new token when the old one is refused, and never loops", async () => {
    const seen: (string | undefined)[] = [];
    vi.stubGlobal("fetch", async (_: string, init: { headers: Record<string, string> }) => {
      seen.push(init.headers.Authorization);
      const good = init.headers.Authorization === "Bearer new";
      return new Response(JSON.stringify(good ? { success: true, data: 7 } : { success: false, error: "Sign in", code: "UNAUTHORIZED" }), { status: good ? 200 : 401 });
    });
    connectSession({ token: async () => "old", renew: async () => "new" });
    expect(await api("/api/x")).toBe(7);
    connectSession({ token: async () => "old", renew: async () => "older" });
    expect(((await api("/api/x").catch((x: unknown) => x)) as ApiError).status).toBe(401);
    connectSession({ token: async () => "old", renew: async () => null });
    await api("/api/x").catch(() => null);
    expect(seen).toEqual(["Bearer old", "Bearer new", "Bearer old", "Bearer older", "Bearer old"]);
  });

  it("sends no token when signing in, even over an old session", async () => {
    const fetch = answer(200, { success: true, data: 1 });
    vi.stubGlobal("fetch", fetch);
    connectSession({ token: async () => "old", renew: async () => null });
    await api("/api/auth/otp/send", { body: {}, anonymous: true });
    expect((fetch.mock.calls[0] as unknown as [string, { headers: object }])[1].headers).not.toHaveProperty("Authorization");
  });
});
