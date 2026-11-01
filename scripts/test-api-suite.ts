/**
 * End-to-End Backend Verification Suite
 * Tests all route handlers with real DB transactions and asserts behavior.
 */
import { NextRequest } from "next/server";
import { GET as getHealthDb } from "../src/app/api/health/db/route";
import { GET as getPackages } from "../src/app/api/packages/route";
import { GET as getPackageSlug } from "../src/app/api/packages/[slug]/route";
import { POST as postLogin } from "../src/app/api/auth/login/route";
import { GET as getAuthMe } from "../src/app/api/auth/me/route";
import { POST as createScout } from "../src/app/api/admin/scouts/create/route";
import { POST as trackReferral } from "../src/app/api/scouts/referrals/track/route";
import { GET as unlockReferral } from "../src/app/api/scouts/[code]/unlock/route";
import { POST as onboardScout } from "../src/app/api/scouts/onboard/route";
import { POST as createBooking } from "../src/app/api/bookings/route";
import { GET as getBooking } from "../src/app/api/bookings/[bookingNumber]/route";
import { PATCH as patchBooking } from "../src/app/api/admin/bookings/[bookingNumber]/route";
import { GET as getAdminOverview } from "../src/app/api/admin/overview/route";
import { GET as exportBookings } from "../src/app/api/admin/bookings/export/route";
import { COOKIE_NAME } from "../src/lib/auth";

let adminCookie = "";
let createdScoutCode = "";
let createdScoutCookie = "";
let testBookingNumber = "";

function createReq(url: string, method: string, body?: any, cookie?: string): NextRequest {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (cookie) {
    headers["cookie"] = cookie;
  }
  return new NextRequest(new URL(url, "http://localhost:3000"), {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

async function run() {
  console.log("🧪 STARTING BACKEND VERIFICATION SUITE...\n");
  let passed = 0;
  let failed = 0;

  async function test(name: string, fn: () => Promise<void>) {
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (e: any) {
      console.error(`  ❌ FAIL: ${name}\n     ${e.message}`);
      failed++;
    }
  }

  // 1. Health DB
  await test("Database Health ping and counts", async () => {
    const res = await getHealthDb();
    const data = await res.json();
    if (res.status !== 200 || data.status !== "ok") {
      throw new Error(`DB Health failed: ${JSON.stringify(data)}`);
    }
    if (data.counts.packages !== 7) {
      throw new Error(`Expected 7 packages in DB, got ${data.counts.packages}`);
    }
  });

  // 2. Packages list
  await test("Package catalog real-time seat availability", async () => {
    const res = await getPackages();
    const json = await res.json();
    if (!json.success || !Array.isArray(json.data) || json.data.length < 7) {
      throw new Error("Failed to list active packages");
    }
    const hyd = json.data.find((p: any) => p.slug === "hyderabad-old-city");
    if (!hyd || typeof hyd.seatsLeft !== "number" || hyd.priceFrom <= 0) {
      throw new Error("Package detail fields missing");
    }
  });

  // 3. Package detail
  await test("Single package lookup with seatsLeft indicator", async () => {
    const req = createReq("/api/packages/hyderabad-old-city", "GET");
    const res = await getPackageSlug(req, { params: Promise.resolve({ slug: "hyderabad-old-city" }) });
    const json = await res.json();
    if (res.status !== 200 || json.data.slug !== "hyderabad-old-city") {
      throw new Error(`Single package lookup failed: ${JSON.stringify(json)}`);
    }
  });

  // 4. Admin Auth
  await test("Admin login with seeded SUPER_ADMIN credentials", async () => {
    const req = createReq("/api/auth/login", "POST", {
      email: "admin@onexdestiny.com",
      password: "changeme-in-production",
    });
    const res = await postLogin(req);
    const json = await res.json();
    if (res.status !== 200 || json.data.role !== "SUPER_ADMIN") {
      throw new Error(`Login failed: ${JSON.stringify(json)}`);
    }
    const setCookie = res.headers.get("Set-Cookie");
    if (!setCookie) throw new Error("Set-Cookie header missing from login response");
    adminCookie = setCookie.split(";")[0];
  });

  // 5. Auth /me
  await test("Session verification via /api/auth/me", async () => {
    const req = createReq("/api/auth/me", "GET", undefined, adminCookie);
    const res = await getAuthMe(req);
    const json = await res.json();
    if (res.status !== 200 || json.data.email !== "admin@onexdestiny.com") {
      throw new Error(`Auth /me failed: ${JSON.stringify(json)}`);
    }
  });

  // 6. Create Scout intern
  await test("Admin creating college Scout intern with auto-referral code", async () => {
    const testEmail = `intern_${Date.now()}@college.edu`;
    const req = createReq("/api/admin/scouts/create", "POST", {
      name: "Aditya Intern",
      email: testEmail,
      phone: `+91987${Math.floor(1000000 + Math.random() * 9000000)}`,
      cohort: "2026-pilot-batch",
    }, adminCookie);
    const res = await createScout(req);
    const json = await res.json();
    if (res.status !== 201 || !json.data.referralCode) {
      throw new Error(`Create scout failed: ${JSON.stringify(json)}`);
    }
    createdScoutCode = json.data.referralCode;

    // Login as this newly created Scout
    const loginReq = createReq("/api/auth/login", "POST", {
      email: testEmail,
      password: json.data.temporaryPassword,
    });
    const loginRes = await postLogin(loginReq);
    const setCookie = loginRes.headers.get("Set-Cookie");
    if (!setCookie) throw new Error("Could not log in as new scout");
    createdScoutCookie = setCookie.split(";")[0];
  });

  // 7. Track referral click
  await test("Public tracking of Scout referral link clicks", async () => {
    const req = createReq("/api/scouts/referrals/track", "POST", { code: createdScoutCode });
    const res = await trackReferral(req);
    const json = await res.json();
    if (res.status !== 200 || !json.data.valid) {
      throw new Error(`Referral track failed: ${JSON.stringify(json)}`);
    }
  });

  // 8. Referral unlock perk
  await test("Visitor unlock perk lookup via /api/scouts/[code]/unlock", async () => {
    const req = createReq(`/api/scouts/${createdScoutCode}/unlock`, "GET");
    const res = await unlockReferral(req, { params: Promise.resolve({ code: createdScoutCode }) });
    const json = await res.json();
    if (res.status !== 200 || json.data.code !== createdScoutCode) {
      throw new Error(`Unlock lookup failed: ${JSON.stringify(json)}`);
    }
  });

  // 9. Scout Questionnaire Onboarding
  await test("Scout submitting questionnaire answers (JSONB)", async () => {
    const req = createReq("/api/scouts/onboard", "POST", {
      answers: {
        college: "RV College of Engineering",
        yearOfStudy: "3rd Year",
        travelExperience: "High",
        passionForCommunity: "Organized 3 college fests and local treks",
      },
    }, createdScoutCookie);
    const res = await onboardScout(req);
    const json = await res.json();
    if (res.status !== 201 || !json.data.submitted) {
      throw new Error(`Scout onboarding failed: ${JSON.stringify(json)}`);
    }
  });

  // 10. Atomic Booking with seat decrements
  await test("Customer booking with atomic seat hold transaction", async () => {
    // Check initial seats on hampi
    const pkgBeforeReq = createReq("/api/packages/hampi-boulder-kingdom", "GET");
    const pkgBeforeRes = await getPackageSlug(pkgBeforeReq, { params: Promise.resolve({ slug: "hampi-boulder-kingdom" }) });
    const initialSeats = (await pkgBeforeRes.json()).data.seatsLeft;

    const req = createReq("/api/bookings", "POST", {
      packageSlug: "hampi-boulder-kingdom",
      travellers: 2,
      leadName: "Rahul Sharma",
      leadEmail: `rahul_${Date.now()}@example.com`,
      leadPhone: "+919123456789",
      referralCode: createdScoutCode,
    }, adminCookie);

    const res = await createBooking(req);
    const json = await res.json();
    if (res.status !== 201 || !json.data.bookingNumber) {
      throw new Error(`Booking creation failed: ${JSON.stringify(json)}`);
    }
    testBookingNumber = json.data.bookingNumber;

    // Check that seats were decremented by 2
    const pkgAfterRes = await getPackageSlug(pkgBeforeReq, { params: Promise.resolve({ slug: "hampi-boulder-kingdom" }) });
    const remainingSeats = (await pkgAfterRes.json()).data.seatsLeft;
    if (remainingSeats !== initialSeats - 2) {
      throw new Error(`Expected seats to decrement by 2 (from ${initialSeats} to ${initialSeats - 2}), got ${remainingSeats}`);
    }
  });

  // 11. Booking Confirmation Screen Data
  await test("Confirmation screen data lookup via /api/bookings/[bookingNumber]", async () => {
    const req = createReq(`/api/bookings/${testBookingNumber}`, "GET", undefined, adminCookie);
    const res = await getBooking(req, { params: Promise.resolve({ bookingNumber: testBookingNumber }) });
    const json = await res.json();
    if (res.status !== 200 || json.data.bookingNumber !== testBookingNumber) {
      throw new Error(`Booking lookup failed: ${JSON.stringify(json)}`);
    }
    if (json.data.travellers !== 2 || !json.data.package.name) {
      throw new Error("Booking confirmation data incomplete");
    }
  });

  // 12. Admin Booking Cancellation restores seats
  await test("Admin cancellation automatically releases held seats back to available", async () => {
    const pkgBeforeReq = createReq("/api/packages/hampi-boulder-kingdom", "GET");
    const pkgBeforeRes = await getPackageSlug(pkgBeforeReq, { params: Promise.resolve({ slug: "hampi-boulder-kingdom" }) });
    const seatsBeforeCancel = (await pkgBeforeRes.json()).data.seatsLeft;

    const patchReq = createReq(`/api/admin/bookings/${testBookingNumber}`, "PATCH", {
      status: "CANCELLED",
    }, adminCookie);
    const patchRes = await patchBooking(patchReq, { params: Promise.resolve({ bookingNumber: testBookingNumber }) });
    const json = await patchRes.json();
    if (patchRes.status !== 200 || json.data.status !== "CANCELLED") {
      throw new Error(`Booking cancel failed: ${JSON.stringify(json)}`);
    }

    // Verify seats restored
    const pkgAfterRes = await getPackageSlug(pkgBeforeReq, { params: Promise.resolve({ slug: "hampi-boulder-kingdom" }) });
    const seatsAfterCancel = (await pkgAfterRes.json()).data.seatsLeft;
    if (seatsAfterCancel !== seatsBeforeCancel + 2) {
      throw new Error(`Expected seats to be restored by +2 (from ${seatsBeforeCancel} to ${seatsBeforeCancel + 2}), got ${seatsAfterCancel}`);
    }
  });

  // 13. Admin Overview Dashboard
  await test("Executive Overview metrics dashboard calculation", async () => {
    const req = createReq("/api/admin/overview", "GET", undefined, adminCookie);
    const res = await getAdminOverview(req);
    const json = await res.json();
    if (res.status !== 200 || typeof json.data.capacity.capacityFilledPercent !== "number") {
      throw new Error(`Overview metrics failed: ${JSON.stringify(json)}`);
    }
    if (!Array.isArray(json.data.capacity.packagesBreakdown)) {
      throw new Error("Package capacity breakdown missing");
    }
  });

  // 14. Bookings CSV Export
  await test("Finance CSV export formatting and download headers", async () => {
    const req = createReq("/api/admin/bookings/export", "GET", undefined, adminCookie);
    const res = await exportBookings(req);
    if (res.status !== 200) throw new Error("CSV export status was not 200");
    const contentType = res.headers.get("content-type");
    if (!contentType || !contentType.includes("text/csv")) {
      throw new Error(`Expected text/csv content type, got ${contentType}`);
    }
    const csvText = await res.text();
    if (!csvText.startsWith('"Booking Number","Status"')) {
      throw new Error(`Invalid CSV header row: ${csvText.slice(0, 50)}`);
    }
  });

  console.log(`\n========================================`);
  console.log(`🏁 RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log(`========================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((e) => {
  console.error("Unhandled test suite exception:", e);
  process.exit(1);
});
