/**
 * Complete End-to-End API, Auth, CRM & Refunds Test Suite
 * Tests CRM routes, auth sessions, error handling, validation, refunds, and curl interoperability.
 */

import { execSync } from "child_process";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

interface TestResult {
  name: string;
  passed: boolean;
  statusCode: number;
  expectedStatus: number;
  details?: string;
  error?: string;
}

const results: TestResult[] = [];
let authCookie = "";

async function runTest(
  name: string,
  fn: () => Promise<{ ok: boolean; status: number; expected: number; details?: string; error?: string }>
) {
  process.stdout.write(`  ⏳ ${name}... `);
  try {
    const res = await fn();
    if (res.ok) {
      console.log(`\x1b[32mPASS\x1b[0m (${res.status}) ${res.details || ""}`);
      results.push({ name, passed: true, statusCode: res.status, expectedStatus: res.expected, details: res.details });
    } else {
      console.log(`\x1b[31mFAIL\x1b[0m (Got ${res.status}, expected ${res.expected}) ${res.error || ""}`);
      results.push({ name, passed: false, statusCode: res.status, expectedStatus: res.expected, error: res.error });
    }
  } catch (err: any) {
    console.log(`\x1b[31mERROR\x1b[0m - ${err.message}`);
    results.push({ name, passed: false, statusCode: 0, expectedStatus: 0, error: err.message });
  }
}

async function request(path: string, options: RequestInit = {}) {
  let url = path;
  if (!path.startsWith("http")) {
    const [pathname, search] = path.split("?");
    const cleanPath = pathname.endsWith("/") ? pathname : `${pathname}/`;
    url = `${BASE_URL}${cleanPath}${search ? `?${search}` : ""}`;
  }

  const headers = new Headers(options.headers || {});
  
  if (authCookie && !headers.has("Cookie")) {
    headers.set("Cookie", authCookie);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    redirect: "follow",
  });

  const setCookie = res.headers.get("set-cookie");
  if (setCookie && setCookie.includes("oxd_token=")) {
    const match = setCookie.match(/oxd_token=([^;]+)/);
    if (match) {
      authCookie = `oxd_token=${match[1]}`;
    }
  }

  let body: any = null;
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    body = await res.json().catch(() => null);
  } else {
    body = await res.text().catch(() => "");
  }

  const payload = body?.data !== undefined ? body.data : body;
  return { res, status: res.status, rawBody: body, data: payload, headers: res.headers };
}

async function main() {
  console.log("\n========================================================");
  console.log("  ONE-X DESTINY: Comprehensive CRM, Auth & Refunds Test");
  console.log(`  Target: ${BASE_URL}`);
  console.log("========================================================\n");

  // 1. Health
  console.log("📡 1. System Health & Infrastructure");
  await runTest("System Health Check (/api/health/)", async () => {
    const { status, data } = await request("/api/health/");
    const ok = status === 200 && data?.status === "healthy" && data?.services?.database === "ok";
    return { ok, status, expected: 200, details: `Database: ${data?.services?.database}, Payments: ${data?.services?.payment_gateway}` };
  });

  // 2. Auth Validations & Error Handling
  console.log("\n🔐 2. Authentication, Validation & Error Handling");
  await runTest("Login: Missing fields rejection (400)", async () => {
    const { status, rawBody } = await request("/api/auth/login/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const ok = status === 400 && rawBody?.error?.includes("required");
    return { ok, status, expected: 400, details: rawBody?.error };
  });

  await runTest("Login: Invalid password rejection (401)", async () => {
    const { status, rawBody } = await request("/api/auth/login/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@onexdestiny.com", password: "BadPassword123" }),
    });
    const ok = status === 401 && rawBody?.code === "INVALID_CREDENTIALS";
    return { ok, status, expected: 401, details: `Code: ${rawBody?.code}` };
  });

  await runTest("Login: Non-existent user rejection (401)", async () => {
    const { status, rawBody } = await request("/api/auth/login/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "nobody@onexdestiny.com", password: "Password123" }),
    });
    const ok = status === 401;
    return { ok, status, expected: 401, details: rawBody?.error };
  });

  await runTest("Login: Valid Super Admin credentials (200 + oxd_token)", async () => {
    const { status, data } = await request("/api/auth/login/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@onexdestiny.com", password: "changeme-in-production" }),
    });
    const ok = status === 200 && data?.email === "admin@onexdestiny.com" && data?.role === "SUPER_ADMIN" && Boolean(authCookie);
    return { ok, status, expected: 200, details: `Role: ${data?.role}, Token: ${authCookie.slice(0, 24)}...` };
  });

  // 3. Auth Session Verification (/api/auth/me)
  console.log("\n👤 3. Auth Session & RBAC Verification");
  await runTest("Auth Session: Authenticated Profile (/api/auth/me/)", async () => {
    const { status, data } = await request("/api/auth/me/");
    const ok = status === 200 && data?.email === "admin@onexdestiny.com" && data?.role === "SUPER_ADMIN";
    return { ok, status, expected: 200, details: `User: ${data?.name} <${data?.email}>` };
  });

  await runTest("Auth Session: Reject request with blank/invalid cookie (401)", async () => {
    const { status, rawBody } = await request("/api/auth/me/", {
      headers: { Cookie: "oxd_token=bogus-invalid-token" },
    });
    const ok = status === 401;
    return { ok, status, expected: 401, details: rawBody?.error || "Unauthorized rejected" };
  });

  // 4. Executive CRM Overview
  console.log("\n📊 4. Executive CRM Overview & Metrics");
  await runTest("CRM Overview: Aggregated KPI Data (/api/admin/overview/)", async () => {
    const { status, data } = await request("/api/admin/overview/");
    const ok = status === 200 && typeof data?.financials?.grossRevenueInr === "number";
    return {
      ok,
      status,
      expected: 200,
      details: `Gross Revenue: ₹${data?.financials?.grossRevenueInr?.toLocaleString("en-IN")}, Confirmed Bookings: ${data?.financials?.bookings?.confirmed}`,
    };
  });

  // 5. Inquiries CRM
  console.log("\n📋 5. Inquiries & Form Leads CRM");
  let testInquiryId = "";
  await runTest("Inquiries: List inquiries (/api/admin/inquiries/)", async () => {
    const { status, data } = await request("/api/admin/inquiries/");
    const ok = status === 200 && Array.isArray(data?.items) && data.items.length >= 5;
    if (ok && data.items.length > 0) {
      testInquiryId = data.items[0].id;
    }
    return { ok, status, expected: 200, details: `Total Inquiries: ${data?.total}, Returned: ${data?.items?.length}` };
  });

  await runTest("Inquiries: Filter by status (/api/admin/inquiries/?status=APPROVED)", async () => {
    const { status, data } = await request("/api/admin/inquiries/?status=APPROVED");
    const ok = status === 200 && Array.isArray(data?.items) && data.items.every((i: any) => i.status === "APPROVED");
    return { ok, status, expected: 200, details: `Approved Inquiries: ${data?.items?.length}` };
  });

  if (testInquiryId) {
    await runTest("Inquiries: PATCH lifecycle update (/api/admin/inquiries/[id]/)", async () => {
      const { status, data } = await request(`/api/admin/inquiries/${testInquiryId}/`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "CONTACTED", adminNotes: "Spoke via concierge WhatsApp line." }),
      });
      const ok = status === 200 && data?.status === "CONTACTED";
      return { ok, status, expected: 200, details: `Updated status to: ${data?.status}` };
    });
  }

  // 6. Bookings CRM
  console.log("\n🎫 6. Bookings & Reservations CRM");
  await runTest("Bookings: List bookings (/api/admin/bookings/)", async () => {
    const { status, data } = await request("/api/admin/bookings/");
    const ok = status === 200 && Array.isArray(data?.bookings) && data.bookings.length >= 5;
    return { ok, status, expected: 200, details: `Total Bookings: ${data?.total}` };
  });

  await runTest("Bookings: Filter by status CONFIRMED (/api/admin/bookings/?status=CONFIRMED)", async () => {
    const { status, data } = await request("/api/admin/bookings/?status=CONFIRMED");
    const ok = status === 200 && Array.isArray(data?.bookings);
    return { ok, status, expected: 200, details: `Confirmed Bookings: ${data?.bookings?.length}` };
  });

  await runTest("Bookings: Fetch by bookingNumber (/api/admin/bookings/OXD-BK-2026-00102/)", async () => {
    const { status, data } = await request("/api/admin/bookings/OXD-BK-2026-00102/");
    const ok = status === 200 && data?.booking?.bookingNumber === "OXD-BK-2026-00102";
    return {
      ok,
      status,
      expected: 200,
      details: `Lead: ${data?.booking?.leadName}, Total: ₹${data?.booking?.totalAmount?.toLocaleString("en-IN")}`,
    };
  });

  // 7. Refunds & Razorpay Engine
  console.log("\n💳 7. Refunds & Razorpay Integration CRM");
  await runTest("Refunds Preview (/api/admin/refunds/preview/) for OXD-BK-2026-00106", async () => {
    const { status, data } = await request("/api/admin/refunds/preview/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingNumber: "OXD-BK-2026-00106", reason: "GUEST_CANCELLATION" }),
    });
    const ok = status === 200 && typeof data?.payment?.remainingRefundable === "number" && data?.payment?.remainingRefundable > 0;
    return { ok, status, expected: 200, details: `Refundable Balance: ₹${data?.payment?.remainingRefundable?.toLocaleString("en-IN")}` };
  });

  let newRefundNum = "";
  await runTest("Execute Instant Refund (₹25,000) with optimum speed", async () => {
    const { status, data } = await request("/api/admin/refunds/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingNumber: "OXD-BK-2026-00106",
        amount: 25000,
        speed: "optimum",
        reason: "GUEST_CANCELLATION",
        restoreSeats: true,
        seatsToRestore: 1,
      }),
    });
    const ok = status === 200 && data?.refund?.status === "PROCESSED" && data?.payment?.status === "PARTIAL_REFUND";
    if (ok) newRefundNum = data.refund.refundNumber;
    return { ok, status, expected: 200, details: `Refund#: ${data?.refund?.refundNumber}, ARN: ${data?.refund?.arn}, Speed: ${data?.refund?.speedProcessed}` };
  });

  await runTest("List CRM Refunds (/api/admin/refunds/)", async () => {
    const { status, data } = await request("/api/admin/refunds/");
    const ok = status === 200 && Array.isArray(data?.refunds) && data.total >= 1;
    return { ok, status, expected: 200, details: `Total Recorded Refunds: ${data?.total}, Sum Disbursed: ₹${data?.summary?.totalRefundedAmount?.toLocaleString("en-IN")}` };
  });

  if (newRefundNum) {
    await runTest(`Sync Refund Bank ARN (/api/admin/refunds/${newRefundNum}/sync/)`, async () => {
      const { status, data } = await request(`/api/admin/refunds/${newRefundNum}/sync/`, { method: "POST" });
      const ok = status === 200 && data?.synced === true;
      return { ok, status, expected: 200, details: `Synced ARN: ${data?.arn}` };
    });
  }

  // 8. Members 360 & Club Standing
  console.log("\n🎖️ 8. Members 360 & Phone Standing Lookup (/api/club/status/)");
  await runTest("Club Status: Valid member phone (+919876543210)", async () => {
    const { status, data } = await request("/api/club/status/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: "+919876543210" }),
    });
    const ok = status === 200 && data?.found === true && data?.firstName === "Aravind";
    return {
      ok,
      status,
      expected: 200,
      details: `Found: ${data?.firstName}, Member#: ${data?.memberNumber}, Credits: ${data?.credits}, Tier: ${data?.tier}`,
    };
  });

  await runTest("Club Status: Invalid phone format rejection (400)", async () => {
    const { status, rawBody } = await request("/api/club/status/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: "123-not-valid" }),
    });
    const ok = status === 400 && rawBody?.found === false;
    return { ok, status, expected: 400, details: rawBody?.error };
  });

  // 9. Explorer Submissions
  console.log("\n🧭 9. Explorer Leads & Applications CRM");
  await runTest("Explorer Submissions: List submissions (/api/admin/submissions/)", async () => {
    const { status, data } = await request("/api/admin/submissions/");
    const ok = status === 200 && Array.isArray(data?.submissions) && data.submissions.length >= 2;
    return { ok, status, expected: 200, details: `Total Applications: ${data?.total}` };
  });

  // 10. Scouts CRM
  console.log("\n🤝 10. Scouts Referral Network CRM");
  await runTest("Scouts: List scout network (/api/admin/scouts/)", async () => {
    const { status, data } = await request("/api/admin/scouts/");
    const ok = status === 200 && Array.isArray(data?.scouts) && data.scouts.length >= 2;
    return { ok, status, expected: 200, details: `Active Scouts: ${data?.total}` };
  });

  // 11. Support Desk & Concierge Ticketing
  console.log("\n🎧 11. Operational Concierge Ticketing Desk");
  let testTicketNumber = "";
  await runTest("Support Tickets: List tickets (/api/admin/tickets/)", async () => {
    const { status, data } = await request("/api/admin/tickets/");
    const ok = status === 200 && Array.isArray(data?.tickets) && data.tickets.length >= 2;
    if (ok && data.tickets.length > 0) {
      testTicketNumber = data.tickets[0].ticketNumber;
    }
    return { ok, status, expected: 200, details: `Tickets in inbox: ${data?.total}` };
  });

  if (testTicketNumber) {
    await runTest(`Support Tickets: Post agent reply (/api/admin/tickets/${testTicketNumber}/messages/)`, async () => {
      const { status, data } = await request(`/api/admin/tickets/${testTicketNumber}/messages/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Concierge verified: oxygen concentrator is confirmed for Spiti transit." }),
      });
      const ok = status === 200 && data?.senderRole === "CONCIERGE";
      return { ok, status, expected: 200, details: `Reply ID: ${data?.id}, Role: ${data?.senderRole}` };
    });
  }

  // 12. Auth Logout
  console.log("\n🚪 12. Auth Logout & Session Termination");
  await runTest("Auth Logout (/api/auth/logout/)", async () => {
    const { status } = await request("/api/auth/logout/", { method: "POST" });
    const ok = status === 200;
    return { ok, status, expected: 200, details: "Cleared session cookie" };
  });

  // 13. Direct CLI Curl Execution Verification
  console.log("\n💻 13. Direct CLI Curl Verification (curl.exe)");
  try {
    const curlHealth = execSync("curl.exe -s http://localhost:3000/api/health/").toString();
    console.log(`  ✓ curl.exe /api/health/: ${curlHealth.trim()}`);

    const curlClub = execSync(
      'curl.exe -s -X POST http://localhost:3000/api/club/status/ -H "Content-Type: application/json" -d "{\\"phone\\":\\"+919876543210\\"}"'
    ).toString();
    const clubObj = JSON.parse(curlClub);
    console.log(`  ✓ curl.exe /api/club/status/ (Aravind Sharma): Tier=${clubObj.tier}, Number=${clubObj.memberNumber}, Credits=${clubObj.credits}`);
  } catch (curlErr: any) {
    console.warn("  ⚠ curl CLI warning:", curlErr.message);
  }

  // Summary
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log("\n========================================================");
  console.log(`  SUMMARY: ${passed} PASSED | ${failed} FAILED | ${results.length} TOTAL`);
  console.log("========================================================\n");

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal test error:", err);
  process.exit(1);
});
