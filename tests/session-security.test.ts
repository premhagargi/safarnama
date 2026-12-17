import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { POST as sendOtp } from "@/app/api/auth/otp/send/route";
import { GET as myTravellers, POST as addTraveller } from "@/app/api/user/travellers/route";
import { GET as myBookings } from "@/app/api/user/bookings/route";
import { getAdminAuthFromRequest, getAuthFromRequest, getJwtSecret, signToken } from "@/lib/auth";
import { signBookingToken } from "@/lib/booking-access";
import { signReviewToken } from "@/lib/reviews/link";
import { createMockRequest } from "./helpers";

const bearer = (token: string) => new NextRequest("http://localhost:3000/api/x", { headers: { authorization: `Bearer ${token}` } });
const challenge = async () => {
  const res = await sendOtp(createMockRequest("/api/auth/otp/send", { method: "POST", body: { email: `probe${Date.now()}@example.com` } }));
  return (await res.json()).data as { challengeToken: string; debugOtp?: string };
};

describe("Only a real customer session is a session", () => {
  it("refuses the sign-in challenge and every other signed link", async () => {
    await addTraveller(createMockRequest("/x", { method: "POST", token: { sub: "admin_1", role: "MEMBER" }, body: { fullName: "Somebody Else" } }));
    const { challengeToken } = await challenge();
    const others = [
      challengeToken,
      signBookingToken("OXD-BK-1"),
      signReviewToken("OXD-BK-1").replaceAll("~", "."),
      jwt.sign({ role: "MEMBER" }, getJwtSecret()),
      jwt.sign({ sub: "", role: "MEMBER" }, getJwtSecret()),
    ];
    for (const token of others) {
      expect(getAuthFromRequest(bearer(token))).toBeNull();
      expect(getAdminAuthFromRequest(bearer(token))).toBeNull();
      expect((await myTravellers(bearer(token))).status).toBe(401);
      expect((await myBookings(bearer(token))).status).toBe(401);
    }
    expect(getAuthFromRequest(bearer(signToken({ sub: "admin_1", role: "MEMBER" })))).toMatchObject({ sub: "admin_1" });
  });

  it("doesn't let the code be worked out from the challenge", async () => {
    const { challengeToken } = await challenge();
    const { otpHash, email } = jwt.decode(challengeToken) as { otpHash: string; email: string };
    // Everything an attacker holds: the email and the token. Try every possible code.
    let found = false;
    for (let code = 100000; code < 1_000_000 && !found; code++) {
      for (const guess of [String(code), `${email}:${code}`, `otp:${email}:${code}`]) {
        if (crypto.createHash("sha256").update(guess).digest("hex") === otpHash) found = true;
      }
    }
    expect(found).toBe(false);
  }, 60_000);
});
