/**
 * End-to-End Refunds & Razorpay Integration Test Suite
 * Tests pre-flight policy calculations, partial instant refunds, full cancellations,
 * bank ARN sync, audit logging, and direct CLI curl commands.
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
  console.log("\n==================================================================");
  console.log("  ONE-X DESTINY: End-to-End Refunds & Razorpay Integration Test");
  console.log(`  Target: ${BASE_URL}`);
  console.log("==================================================================\n");

  // 1. Auth Setup
  console.log("🔐 1. Super Admin Authentication");
  await runTest("Admin Login & JWT Token Issue", async () => {
    const { status, data } = await request("/api/auth/login/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@onexdestiny.com", password: "changeme-in-production" }),
    });
    const ok = status === 200 && data?.role === "SUPER_ADMIN" && Boolean(authCookie);
    return { ok, status, expected: 200, details: `Super Admin Token Acquired` };
  });

  // 2. Pre-flight Refund Preview
  console.log("\n📐 2. Pre-flight Calculation & Policy Engine");
  await runTest("Refund Preview (/api/admin/refunds/preview/) for OXD-BK-2026-00101", async () => {
    const { status, data } = await request("/api/admin/refunds/preview/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingNumber: "OXD-BK-2026-00101",
        reason: "GUEST_CANCELLATION",
      }),
    });
    const ok =
      status === 200 &&
      data?.payment?.remainingRefundable === 190000 &&
      data?.quote?.finalRefundAmount > 0;
    return {
      ok,
      status,
      expected: 200,
      details: `Remaining: ₹${data?.payment?.remainingRefundable?.toLocaleString("en-IN")}, Tier: ${data?.quote?.tierLabel}`,
    };
  });

  await runTest("Refund Preview with 100% Waiver Reason (FORCE_MAJEURE)", async () => {
    const { status, data } = await request("/api/admin/refunds/preview/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingNumber: "OXD-BK-2026-00101",
        reason: "FORCE_MAJEURE",
      }),
    });
    const ok = status === 200 && data?.quote?.suggestedDeduction === 0 && data?.quote?.refundPercentage === 100;
    return { ok, status, expected: 200, details: `Deduction: ₹0, Waiver: 100% full refund` };
  });

  // 3. Execute Partial Instant Refund
  console.log("\n⚡ 3. Execute Partial Instant Refund (Razorpay Optimum Speed)");
  let partialRefundNumber = "";
  let partialRefundId = "";
  await runTest("Issue Partial Instant Refund (₹50,000)", async () => {
    const { status, data } = await request("/api/admin/refunds/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingNumber: "OXD-BK-2026-00101",
        amount: 50000,
        speed: "optimum", // Instant IMPS/UPI
        reason: "SEAT_ADJUSTMENT",
        restoreSeats: true,
        seatsToRestore: 1,
        adminNotes: "Guest downgraded from 2 to 1 traveller; partial instant refund approved.",
      }),
    });

    const ok =
      status === 200 &&
      data?.refund?.amount === 50000 &&
      data?.refund?.speed === "optimum" &&
      data?.refund?.status === "PROCESSED" &&
      data?.payment?.status === "PARTIAL_REFUND";

    if (ok) {
      partialRefundNumber = data.refund.refundNumber;
      partialRefundId = data.refund.id;
    }

    return {
      ok,
      status,
      expected: 200,
      details: `Refund#: ${data?.refund?.refundNumber}, ARN: ${data?.refund?.arn}, Speed: ${data?.refund?.speedProcessed}, Payment: ${data?.payment?.status}`,
    };
  });

  // 4. CRM List & Filters
  console.log("\n📋 4. CRM Refunds Data Table & Filtering");
  await runTest("List All Refunds (/api/admin/refunds/)", async () => {
    const { status, data } = await request("/api/admin/refunds/");
    const ok = status === 200 && Array.isArray(data?.refunds) && data.total >= 2;
    return {
      ok,
      status,
      expected: 200,
      details: `Total Refunds: ${data?.total}, Total Disbursed: ₹${data?.summary?.totalRefundedAmount?.toLocaleString("en-IN")}`,
    };
  });

  await runTest("Filter Refunds by Speed=optimum (Instant)", async () => {
    const { status, data } = await request("/api/admin/refunds/?speed=optimum");
    const ok = status === 200 && data.refunds.every((r: any) => r.speed === "optimum");
    return { ok, status, expected: 200, details: `Instant Refunds Count: ${data?.refunds?.length}` };
  });

  // 5. Inspect Single Refund
  console.log("\n🔍 5. Single Refund Inspection & Bank Reconciliation");
  if (partialRefundNumber) {
    await runTest(`Fetch Refund Details (/api/admin/refunds/${partialRefundNumber}/)`, async () => {
      const { status, data } = await request(`/api/admin/refunds/${partialRefundNumber}/`);
      const ok = status === 200 && data?.refund?.refundNumber === partialRefundNumber;
      return {
        ok,
        status,
        expected: 200,
        details: `Guest: ${data?.booking?.leadName}, ARN: ${data?.refund?.arn}, Seats Restored: ${data?.refund?.seatsRestored}`,
      };
    });

    await runTest(`Reconcile with Razorpay (/api/admin/refunds/${partialRefundNumber}/sync/)`, async () => {
      const { status, data } = await request(`/api/admin/refunds/${partialRefundNumber}/sync/`, {
        method: "POST",
      });
      const ok = status === 200 && data?.synced === true;
      return {
        ok,
        status,
        expected: 200,
        details: `Synced: Status=${data?.status}, ARN=${data?.arn}`,
      };
    });
  }

  // 6. Complete Remainder Refund (Full Cancellation)
  console.log("\n🏁 6. Complete Remainder Refund (Full Cancellation)");
  await runTest("Issue Remainder Refund (₹1,40,000) -> Full Cancellation", async () => {
    const { status, data } = await request("/api/admin/refunds/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingNumber: "OXD-BK-2026-00101",
        amount: 140000,
        speed: "normal",
        reason: "GUEST_CANCELLATION",
        restoreSeats: true,
        seatsToRestore: 1,
        adminNotes: "Remainder refunded; booking fully marked REFUNDED.",
      }),
    });

    const ok =
      status === 200 &&
      data?.refund?.amount === 140000 &&
      data?.payment?.status === "REFUNDED" &&
      data?.booking?.status === "REFUNDED";

    return {
      ok,
      status,
      expected: 200,
      details: `Payment: ${data?.payment?.status}, Booking: ${data?.booking?.status}, Refund#: ${data?.refund?.refundNumber}`,
    };
  });

  // 7. Error Handling & Over-Refund Guard
  console.log("\n🛡️ 7. Validation & Over-Refund Boundary Checks");
  await runTest("Reject Refund on Exhausted Balance (400 Bad Request)", async () => {
    const { status, rawBody } = await request("/api/admin/refunds/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingNumber: "OXD-BK-2026-00101",
        amount: 5000,
      }),
    });
    const ok = status === 400 && Boolean(rawBody?.error);
    return { ok, status, expected: 400, details: rawBody?.error };
  });

  await runTest("Reject Refund for Non-Existent Booking (404 Not Found)", async () => {
    const { status, rawBody } = await request("/api/admin/refunds/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingNumber: "OXD-BK-NON-EXISTENT",
        amount: 5000,
      }),
    });
    const ok = status === 404;
    return { ok, status, expected: 404, details: rawBody?.error };
  });

  // 8. Direct CLI Curl Verification
  console.log("\n💻 8. Direct CLI Curl Verification (curl.exe)");
  try {
    const curlCmd = `curl.exe -s http://localhost:3000/api/admin/refunds/ -H "Cookie: ${authCookie}"`;
    const curlOutput = execSync(curlCmd).toString();
    const json = JSON.parse(curlOutput);
    const data = json.data || json;
    console.log(`  ✓ curl.exe GET /api/admin/refunds/: ${data.total} total refunds recorded, ₹${data.summary?.totalRefundedAmount?.toLocaleString("en-IN")} disbursed.`);
  } catch (err: any) {
    console.warn("  ⚠ curl verification notice:", err.message);
  }

  // Summary
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log("\n==================================================================");
  console.log(`  SUMMARY: ${passed} PASSED | ${failed} FAILED | ${results.length} TOTAL`);
  console.log("==================================================================\n");

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal test error:", err);
  process.exit(1);
});
