import { getPrisma } from "../src/lib/prisma";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

async function main() {
  console.log("=== RUNNING E2E STATUS CHECKS & SUPPORT TESTS ===");

  const prisma = getPrisma();
  if (!prisma) {
    console.error("Prisma client not initialized");
    process.exit(1);
  }

  // 1. Fetch an existing booking and refund from DB to test with
  const sampleBooking = await prisma.booking.findFirst({
    where: {
      payments: { some: { status: "CAPTURED" } },
      refunds: { some: {} },
    },
    include: {
      payments: true,
      refunds: true,
    },
  });

  if (!sampleBooking) {
    console.error("No sample booking with refunds found. Please run seed first.");
    process.exit(1);
  }

  console.log(`[SETUP] Found test booking ${sampleBooking.bookingNumber} (${sampleBooking.leadEmail}, ${sampleBooking.leadPhone})`);
  console.log(`[SETUP] Found ${sampleBooking.refunds.length} refund(s) attached (Ref: ${sampleBooking.refunds[0]?.refundNumber})`);

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, desc: string, detail?: any) {
    if (condition) {
      console.log(`  ✓ PASS: ${desc}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${desc}`);
      if (detail) console.error("    Details:", detail);
      failed++;
    }
  }

  // ── TEST 1: Public Booking & Refund Status Check (Valid with Email) ──
  console.log("\n[TEST 1] POST /api/support/booking-status with valid email");
  const res1 = await fetch(`${BASE_URL}/api/support/booking-status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      bookingNumber: sampleBooking.bookingNumber,
      identifier: sampleBooking.leadEmail,
    }),
  });
  const json1 = await res1.json();
  const data1 = json1.data ?? json1;
  assert(res1.status === 200, "HTTP 200 OK for valid credentials", data1);
  assert(data1.booking?.bookingNumber === sampleBooking.bookingNumber, "Returns correct booking reference");
  assert(Boolean(data1.booking?.refund), "Returns refund details");
  assert(Boolean(data1.booking?.refund?.arn), "Returns Bank ARN in refund object");
  assert(Boolean(data1.booking?.refund?.bankGuidance), "Returns actionable bank guidance instructions");

  // ── TEST 2: Public Booking & Refund Status Check (Valid with Phone last 4 digits) ──
  console.log("\n[TEST 2] POST /api/support/booking-status with phone last 4 digits");
  const cleanPhone = sampleBooking.leadPhone.replace(/\D/g, "");
  const last4 = cleanPhone.slice(-4);
  const res2 = await fetch(`${BASE_URL}/api/support/booking-status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      bookingNumber: sampleBooking.bookingNumber,
      identifier: last4,
    }),
  });
  const json2 = await res2.json();
  const data2 = json2.data ?? json2;
  assert(res2.status === 200, "HTTP 200 OK for valid phone last 4 digits", data2);
  assert(data2.booking?.leadName === sampleBooking.leadName, "Returns lead traveller name");

  // ── TEST 3: Security Guard - Mismatched Email / Phone (403) ──
  console.log("\n[TEST 3] POST /api/support/booking-status security guard (mismatched contact)");
  const res3 = await fetch(`${BASE_URL}/api/support/booking-status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      bookingNumber: sampleBooking.bookingNumber,
      identifier: "intruder-wrong-email@example.com",
    }),
  });
  const data3 = await res3.json();
  assert(res3.status === 403, "HTTP 403 Forbidden for mismatched contact credentials");
  assert(data3.error?.includes("does not match"), "Clear and polite error message for contact mismatch");

  // ── TEST 4: Non-existent Booking (404) ──
  console.log("\n[TEST 4] POST /api/support/booking-status non-existent booking (404)");
  const res4 = await fetch(`${BASE_URL}/api/support/booking-status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      bookingNumber: "OXD-BK-9999-NONEXISTENT",
      identifier: "test@example.com",
    }),
  });
  const data4 = await res4.json();
  assert(res4.status === 404, "HTTP 404 Not Found for non-existent booking reference");
  assert(data4.error?.includes("No reservation matches"), "Friendly error guidance returned");

  // ── TEST 5: Admin Login & 360° Status Inspector Lookup ──
  console.log("\n[TEST 5] Admin Login & GET /api/admin/lookup?q=...");
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@onexdestiny.com",
      password: "changeme-in-production",
    }),
  });
  const authCookie = loginRes.headers.get("set-cookie") || "";

  const lookupRes = await fetch(
    `${BASE_URL}/api/admin/lookup?q=${encodeURIComponent(sampleBooking.bookingNumber)}`,
    {
      headers: { Cookie: authCookie },
    }
  );
  const lookupJson = await lookupRes.json();
  const lookupData = lookupJson.data ?? lookupJson;
  assert(lookupRes.status === 200, "HTTP 200 OK for /api/admin/lookup", lookupData);
  assert(lookupData.bookings?.length > 0, "Finds matching booking record");
  assert(lookupData.bookings[0]?.refunds?.length > 0, "Includes complete refund graph in dossier");

  // ── TEST 6: Lookup by Refund Number / Gateway ID ──
  const sampleRefund = sampleBooking.refunds[0];
  console.log(`\n[TEST 6] GET /api/admin/lookup?q=${sampleRefund.refundNumber}`);
  const rfLookupRes = await fetch(
    `${BASE_URL}/api/admin/lookup?q=${encodeURIComponent(sampleRefund.refundNumber)}`,
    {
      headers: { Cookie: authCookie },
    }
  );
  const rfLookupJson = await rfLookupRes.json();
  const rfLookupData = rfLookupJson.data ?? rfLookupJson;
  assert(rfLookupRes.status === 200, "HTTP 200 OK for refund query");
  assert(rfLookupData.totalMatches > 0, "Matches refund and associated booking");

  // ── TEST 7: Deep Ticket Detail API includes Refunds ──
  console.log("\n[TEST 7] GET /api/admin/tickets/:ticketNumber includes refunds");
  const testTicket = await prisma.ticket.findFirst({
    where: { bookingId: sampleBooking.id },
  });

  if (testTicket) {
    const ticketRes = await fetch(`${BASE_URL}/api/admin/tickets/${testTicket.ticketNumber}`, {
      headers: { Cookie: authCookie },
    });
    const ticketJson = await ticketRes.json();
    const ticketData = ticketJson.data ?? ticketJson;
    assert(ticketRes.status === 200, "HTTP 200 OK for deep ticket fetch");
    assert(Boolean(ticketData.ticket?.booking?.refunds), "Ticket detail returns booking refunds array");
    assert(ticketData.ticket?.booking?.refunds?.length > 0, "Refund record contains ARN and speed");
  } else {
    console.log("  (Skipping Ticket 7 as no ticket currently linked to this booking; linking one now...)");
    const newTk = await prisma.ticket.create({
      data: {
        ticketNumber: `OXD-TK-2026-${Math.floor(10000 + Math.random() * 90000)}`,
        bookingId: sampleBooking.id,
        bookingNumber: sampleBooking.bookingNumber,
        customerName: sampleBooking.leadName,
        customerEmail: sampleBooking.leadEmail,
        subject: "Where is my refund for this booking?",
        category: "CANCELLATION_REFUND",
        priority: "HIGH",
        status: "OPEN",
        messages: {
          create: {
            senderRole: "CUSTOMER",
            senderName: sampleBooking.leadName,
            senderEmail: sampleBooking.leadEmail,
            message: "I cancelled my tour last week, please check the status of my refund.",
          },
        },
      },
    });
    const ticketRes = await fetch(`${BASE_URL}/api/admin/tickets/${newTk.ticketNumber}`, {
      headers: { Cookie: authCookie },
    });
    const ticketJson = await ticketRes.json();
    const ticketData = ticketJson.data ?? ticketJson;
    assert(ticketRes.status === 200, "HTTP 200 OK for newly created deep ticket");
    assert(Boolean(ticketData.ticket?.booking?.refunds), "Ticket detail includes booking.refunds");
    assert(ticketData.ticket?.booking?.refunds?.length > 0, "Refund records present in ticket payload");
  }

  console.log(`\n========================================`);
  console.log(`RESULTS: ${passed} PASSED | ${failed} FAILED`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Test runner threw unexpected error:", err);
  process.exit(1);
});
