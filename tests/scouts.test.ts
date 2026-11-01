import { describe, it, expect } from "vitest";
import { POST as createScoutRoute } from "@/app/api/admin/scouts/create/route";
import { POST as trackReferralRoute } from "@/app/api/scouts/referrals/track/route";
import { GET as unlockPerkRoute } from "@/app/api/scouts/[code]/unlock/route";
import { POST as onboardRoute } from "@/app/api/scouts/onboard/route";
import { GET as getScoutMeRoute } from "@/app/api/scouts/me/route";
import { POST as grantRewardRoute } from "@/app/api/admin/scouts/[id]/rewards/route";
import { PATCH as updateRewardRoute } from "@/app/api/admin/rewards/[id]/route";
import { generateReferralCode } from "@/lib/api";
import { createMockRequest } from "./helpers";

describe("Scout & Intern Referral System", () => {
  it("formats branded referral codes accurately", () => {
    const code = generateReferralCode("Ananya Rao");
    expect(code).toMatch(/^OXD-ANANYA-[A-Z0-9]{4}$/);
  });

  it("admin creates scout intern, assigns cohort and issues unique referral link", async () => {
    const uniqueEmail = `scout_test_${Date.now()}@university.ac.in`;
    const uniquePhone = `+9188${Math.floor(10000000 + Math.random() * 90000000)}`;

    const req = createMockRequest("/api/admin/scouts/create", {
      method: "POST",
      token: { sub: "admin_1", role: "ADMIN" },
      body: {
        name: "Test Intern",
        email: uniqueEmail,
        phone: uniquePhone,
        cohort: "2026-autumn-pilot",
        unlockPayload: { discount: "10%", secretTrekAccess: true },
      },
    });

    const res = await createScoutRoute(req);
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json.success).toBe(true);
    expect(json.data.referralCode).toMatch(/^OXD-/);
    expect(json.data.temporaryPassword).toBeTruthy();

    const scoutId = json.data.scoutId;
    const refCode = json.data.referralCode;

    // 1. Visitor clicks referral link -> track click
    const trackReq = createMockRequest("/api/scouts/referrals/track", {
      method: "POST",
      body: { code: refCode },
    });
    const trackRes = await trackReferralRoute(trackReq);
    const trackJson = await trackRes.json();
    expect(trackRes.status).toBe(200);
    expect(trackJson.data.valid).toBe(true);

    // 2. Visitor checks unlocked perk
    const unlockReq = createMockRequest(`/api/scouts/${refCode}/unlock`);
    const unlockRes = await unlockPerkRoute(unlockReq, { params: Promise.resolve({ code: refCode }) });
    const unlockJson = await unlockRes.json();
    expect(unlockRes.status).toBe(200);
    expect(unlockJson.data.unlockPayload.secretTrekAccess).toBe(true);

    // 3. Scout logs in and submits onboarding questionnaire
    const onboardReq = createMockRequest("/api/scouts/onboard", {
      method: "POST",
      token: { sub: "usr_test", role: "SCOUT", scoutId },
      body: {
        answers: {
          campus: "PES University",
          clubs: ["Rotaract", "Trekking Club"],
          hoursAvailablePerWeek: 10,
        },
      },
    });
    const onboardRes = await onboardRoute(onboardReq);
    expect(onboardRes.status).toBe(201);

    // 4. Duplicate onboarding is rejected
    const dupReq = createMockRequest("/api/scouts/onboard", {
      method: "POST",
      token: { sub: "usr_test", role: "SCOUT", scoutId },
      body: {
        answers: { campus: "PES University" },
      },
    });
    const dupRes = await onboardRoute(dupReq);
    expect(dupRes.status).toBe(409);

    // 5. Admin grants a flexible reward to this scout
    const rewardReq = createMockRequest(`/api/admin/scouts/${scoutId}/rewards`, {
      method: "POST",
      token: { sub: "admin_1", role: "ADMIN" },
      body: {
        data: {
          type: "TRIP_CREDIT",
          amount: 2500,
          currency: "INR",
          milestone: "10 referrals completed",
        },
        status: "PENDING",
      },
    });
    const rewardRes = await grantRewardRoute(rewardReq, { params: Promise.resolve({ id: scoutId }) });
    const rewardJson = await rewardRes.json();
    expect(rewardRes.status).toBe(201);
    expect(rewardJson.data.status).toBe("PENDING");
    const rewardId = rewardJson.data.rewardId;

    // 6. Admin approves the reward
    const approveReq = createMockRequest(`/api/admin/rewards/${rewardId}`, {
      method: "PATCH",
      token: { sub: "admin_1", role: "ADMIN" },
      body: { status: "APPROVED" },
    });
    const approveRes = await updateRewardRoute(approveReq, { params: Promise.resolve({ id: rewardId }) });
    const approveJson = await approveRes.json();
    expect(approveRes.status).toBe(200);
    expect(approveJson.data.status).toBe("APPROVED");

    // 7. Scout profile /me reflects rewards & stats
    const meReq = createMockRequest("/api/scouts/me", {
      token: { sub: "usr_test", role: "SCOUT", scoutId },
    });
    const meRes = await getScoutMeRoute(meReq);
    const meJson = await meRes.json();
    expect(meRes.status).toBe(200);
    expect(meJson.data.onboarding.submitted).toBe(true);
    expect(meJson.data.rewards.length).toBeGreaterThanOrEqual(1);
  });
});
