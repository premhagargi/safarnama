import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/client-api";
import { errorKind, errorMessage, isSessionExpired, outcomeUnknown, plainText } from "@/lib/admin/ui/errors";

describe("CRM error wording", () => {
  it("keeps a server message that says something useful", () => {
    expect(errorMessage(new ApiError("Nothing left to refund on this booking.", 400))).toBe("Nothing left to refund on this booking.");
  });

  it("replaces the server's generic defaults with a plain sentence", () => {
    expect(errorMessage(new ApiError("Internal server error", 500))).toMatch(/server ran into a problem/);
    expect(errorMessage(new ApiError("Forbidden", 403))).toMatch(/admin role can't do this/);
    expect(errorMessage(new ApiError("Not found", 404))).toMatch(/isn't there any more/);
    expect(errorMessage(new ApiError("Something went wrong (500).", 500))).toMatch(/server ran into a problem/);
  });

  it("never shows JSON, stack traces or driver output", () => {
    expect(errorMessage(new ApiError('{"detail":"boom"}', 400))).not.toContain("{");
    expect(errorMessage(new Error("TypeError: x is undefined\n    at foo (bar.js:1:1)"))).toBe("Something went wrong. Try again.");
    expect(errorMessage(new ApiError("Invalid `prisma.booking.update()` invocation", 500))).not.toContain("prisma");
  });

  it("keeps the database update hint, which staff can act on", () => {
    const msg = "This part of the CRM needs a one-time database update (prisma db push) before it can be used.";
    expect(errorMessage(new ApiError(msg, 500))).toBe(msg);
  });

  it("treats a 401 as an ended sign-in, but not a wrong password", () => {
    const ended = new ApiError("Unauthorized", 401, "UNAUTHORIZED");
    expect(isSessionExpired(ended)).toBe(true);
    expect(errorMessage(ended)).toMatch(/sign-in has ended/);
    expect(isSessionExpired(new ApiError("Invalid credentials", 401, "INVALID_CREDENTIALS"))).toBe(false);
  });

  it("flags lost answers, where the action may have happened", () => {
    expect(outcomeUnknown(new ApiError("timed out", 408, "TIMEOUT"))).toBe(true);
    expect(outcomeUnknown(new ApiError("no network", 0, "NETWORK"))).toBe(true);
    expect(outcomeUnknown(new ApiError("Bad gateway", 504))).toBe(true);
    expect(outcomeUnknown(new ApiError("Amount too high", 400))).toBe(false);
    expect(errorKind(new ApiError("slow down", 429))).toBe("rate-limited");
  });

  it("cleans free text from a server, with a fallback", () => {
    expect(plainText("Error: ECONNREFUSED 127.0.0.1:5432", "The database didn't answer.")).toBe("The database didn't answer.");
    expect(plainText("Number not on WhatsApp", "x")).toBe("Number not on WhatsApp");
    expect(plainText(null, "fallback")).toBe("fallback");
  });
});
