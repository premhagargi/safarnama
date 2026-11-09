const { PrismaClient } = require('@prisma/client');
const jwt = require('jsonwebtoken');
const { execFileSync } = require('child_process');

const prisma = new PrismaClient();
const SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
const BASE = 'http://127.0.0.1:3000';

function sign(payload) {
  return jwt.sign(payload, SECRET, { expiresIn: '2h' });
}

function curlRequest(method, path, body = null, headers = {}) {
  const args = [
    '-s', '-L',
    '-w', '\n%{http_code}',
    '-X', method,
    `${BASE}${path}`,
  ];
  for (const [k, v] of Object.entries(headers)) {
    args.push('-H', `${k}: ${v}`);
  }
  if (body) {
    args.push('-H', 'Content-Type: application/json', '-d', JSON.stringify(body));
  }
  try {
    const raw = execFileSync('curl.exe', args, { encoding: 'utf8', timeout: 20000 });
    const lines = raw.trim().split('\n');
    const code = parseInt(lines[lines.length - 1], 10);
    const text = lines.slice(0, lines.length - 1).join('\n');
    let json = null;
    try { json = JSON.parse(text); } catch (_) {}
    return { code, text, json };
  } catch (err) {
    return { code: 0, text: err.message, json: null };
  }
}

const auditLog = [];

function recordStep(category, method, endpoint, status, expectedCodes, details) {
  const passed = Array.isArray(expectedCodes) ? expectedCodes.includes(status) : status === expectedCodes;
  const tag = passed ? '✅ PASS' : '❌ FAIL';
  const entry = { category, method, endpoint, status, passed, details };
  auditLog.push(entry);
  console.log(`${tag} [${status}] ${method} ${endpoint}`);
  if (details) console.log(`   └─ ${details}`);
  return passed;
}

async function main() {
  console.log('========================================================================');
  console.log('  REAL-PAYLOAD SEQUENTIAL ENDPOINT AUDIT VIA LOCAL DEV SERVER (CURL)');
  console.log('========================================================================\n');

  // 1. Fetch real seed data from DB
  const adminUser = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN' } });
  if (!adminUser) throw new Error('No SUPER_ADMIN user found in database');

  const existingScout = await prisma.scout.findFirst({ include: { user: true } });
  const activePackage = await prisma.package.findFirst({ where: { isActive: true, seatsAvailable: { gt: 3 } } });
  const sampleReferral = await prisma.referralLink.findFirst({ include: { scout: true } });
  const userMentionedBooking = await prisma.booking.findUnique({ where: { bookingNumber: 'OXD-BK-2026-322699' } });

  console.log(`Found Admin: ${adminUser.email}`);
  console.log(`Active Package: ${activePackage ? activePackage.slug : 'None'}`);
  console.log(`User-mentioned Booking (OXD-BK-2026-322699) exists: ${!!userMentionedBooking}`);

  // Create real JWT for admin authentication
  const adminToken = sign({ sub: adminUser.id, role: 'SUPER_ADMIN' });
  const adminHeaders = {
    Authorization: `Bearer ${adminToken}`,
    Cookie: `oxd_token=${adminToken}`,
  };

  const scoutToken = existingScout ? sign({ sub: existingScout.userId, role: 'SCOUT', scoutId: existingScout.id }) : null;
  const scoutHeaders = scoutToken ? {
    Authorization: `Bearer ${scoutToken}`,
    Cookie: `oxd_token=${scoutToken}`,
  } : {};

  // ------------------------------------------------------------------------
  // PART A: CUSTOMER & PUBLIC ENDPOINTS
  // ------------------------------------------------------------------------
  console.log('\n--- PART A: Customer & Public Endpoints ---');

  // A1. Health
  let res = curlRequest('GET', '/api/health/');
  recordStep('Health', 'GET', '/api/health/', res.code, 200, `Status: ${res.json?.status}`);

  // A2. Health DB
  res = curlRequest('GET', '/api/health/db/');
  recordStep('Health', 'GET', '/api/health/db/', res.code, 200, `DB Latency: ${res.json?.latencyMs}ms, Total bookings in DB: ${res.json?.counts?.bookings}`);

  // A3. Health Payment
  res = curlRequest('GET', '/api/health/payment/');
  recordStep('Health', 'GET', '/api/health/payment/', res.code, 200, `Gateway: ${res.json?.status}`);

  // A4. Catalogue
  res = curlRequest('GET', '/api/packages/');
  recordStep('Catalogue', 'GET', '/api/packages/', res.code, 200, `Packages returned: ${res.json?.data?.length}`);

  // A5. Package Detail
  const pkgSlug = activePackage ? activePackage.slug : 'spiti-high-desert-circuit';
  res = curlRequest('GET', `/api/packages/${pkgSlug}/`);
  recordStep('Catalogue', 'GET', `/api/packages/[slug]/`, res.code, 200, `Slug: ${pkgSlug}, Seats Available: ${res.json?.data?.seatsLeft}`);

  // A6. Inquiries (Real payload)
  const customerPhone = `+9198${Math.floor(10000000 + Math.random() * 90000000)}`;
  const inquiryPayload = {
    kind: 'LEAD',
    name: 'Ananya Deshmukh',
    email: 'ananya.deshmukh@gmail.com',
    phone: customerPhone,
    subject: 'Spiti Winter Expedition & Monastery Residency',
    message: 'We are a group of 4 photographers looking for private departures with night sky photography sessions.',
    payload: {
      source: 'club_invitation',
      city: 'Mumbai',
      destinationWishlist: 'Spiti Valley, Himachal Pradesh',
      travelStyle: 'Immersive Culture & Photography',
      preferredMonth: 'October 2027',
      groupSize: 4
    }
  };
  res = curlRequest('POST', '/api/inquiries/', inquiryPayload);
  const createdInquiryId = res.json?.data?.id;
  recordStep('Inquiries', 'POST', '/api/inquiries/', res.code, 201, `Inquiry Created ID: ${createdInquiryId}`);

  // A7. Club status lookup
  res = curlRequest('POST', '/api/club/status/', { phone: customerPhone });
  recordStep('Club', 'POST', '/api/club/status/', res.code, 200, `Found: ${res.json?.found}, Label: ${res.json?.statusLabel || res.json?.message}`);

  // A8. Explorer profile check-phone
  const explorerPhone = `+9196${Math.floor(10000000 + Math.random() * 90000000)}`;
  res = curlRequest('POST', '/api/explorer-profile/check-phone/', { phone: explorerPhone });
  recordStep('Explorer', 'POST', '/api/explorer-profile/check-phone/', res.code, 200, `Phone Available: ${res.json?.available}`);

  // A9. Explorer Profile submission (Real payload)
  const explorerPayload = {
    fullName: 'Vikramaditya Singhania',
    email: 'vikram.singhania@heritage-india.org',
    phone: explorerPhone,
    whatsapp: explorerPhone,
    gender: 'Male',
    dob: '1992-04-18',
    lifeChapter: 'Sabbatical & Creative Exploration',
    dreamDestination: 'spiti-valley',
    collectorTraits: ['Stays in historic homestays', 'Collects local artisan textiles', 'High-altitude hiking'],
    preferredTravelStyle: 'Slow, boutique, narrative-led',
    notes: 'Looking forward to receiving the Founding Explorer metal card pass.'
  };
  res = curlRequest('POST', '/api/explorer-profile/', explorerPayload);
  recordStep('Explorer', 'POST', '/api/explorer-profile/', res.code, 200, `Submission ID: ${res.json?.submissionId}`);

  // A10. AI Trip Planner (Real query)
  res = curlRequest('POST', '/api/plan/', {
    message: 'I want a high-altitude cultural journey through ancient Tibetan Buddhist monasteries with comfortable heated accommodations and slow travel pace.'
  });
  recordStep('Planner', 'POST', '/api/plan/', res.code, 200, `Returned ${res.json?.cards?.length || 0} recommendations`);

  // A11. Register new customer
  const regEmail = `guest_${Date.now()}@onex-traveler.in`;
  const regPhone = `+9195${Math.floor(10000000 + Math.random() * 90000000)}`;
  res = curlRequest('POST', '/api/auth/register/', {
    name: 'Radhika Merchant-Kapadia',
    email: regEmail,
    password: 'Password@123',
    phone: regPhone
  });
  recordStep('Auth', 'POST', '/api/auth/register/', res.code, 200, `Registered User ID: ${res.json?.data?.id}`);

  // A12. Login
  res = curlRequest('POST', '/api/auth/login/', {
    email: regEmail,
    password: 'Password@123'
  });
  const guestUserId = res.json?.data?.id;
  const guestToken = sign({ sub: guestUserId, role: 'MEMBER' });
  const guestHeaders = { Authorization: `Bearer ${guestToken}`, Cookie: `oxd_token=${guestToken}` };
  recordStep('Auth', 'POST', '/api/auth/login/', res.code, 200, `Logged in: ${res.json?.data?.email}`);

  // A13. Auth Me
  res = curlRequest('GET', '/api/auth/me/', null, guestHeaders);
  recordStep('Auth', 'GET', '/api/auth/me/', res.code, 200, `Caller role: ${res.json?.data?.role}`);

  // A14. OTP Send
  res = curlRequest('POST', '/api/auth/otp/send/', { email: regEmail, phone: regPhone });
  const challengeToken = res.json?.data?.challengeToken;
  const devOtp = res.json?.data?.devOtp;
  recordStep('Auth', 'POST', '/api/auth/otp/send/', res.code, 200, `Challenge signed, OTP issued`);

  // A15. OTP Verify
  if (challengeToken && devOtp) {
    res = curlRequest('POST', '/api/auth/otp/verify/', { email: regEmail, otp: devOtp, challengeToken });
    recordStep('Auth', 'POST', '/api/auth/otp/verify/', res.code, 200, `OTP verified: ${res.json?.success}`);
  }

  // A16. Logout
  res = curlRequest('POST', '/api/auth/logout/');
  recordStep('Auth', 'POST', '/api/auth/logout/', res.code, 200, 'Cookie cleared');

  // A17. Real Booking Creation
  const bookingPayload = {
    packageSlug: pkgSlug,
    travellers: 2,
    leadName: 'Radhika Merchant-Kapadia',
    leadEmail: regEmail,
    leadPhone: regPhone,
    specialRequests: 'Prefer upper deck room with scenic valley view; vegetarian meals.'
  };
  res = curlRequest('POST', '/api/bookings/', bookingPayload);
  const realBookingNumber = res.json?.data?.bookingNumber;
  const bookingAccessToken = res.json?.data?.accessToken;
  const bookingAuthHeaders = { 'x-booking-token': bookingAccessToken };
  recordStep('Bookings', 'POST', '/api/bookings/', res.code, 201, `Created Booking: ${realBookingNumber}`);

  // A18. Read Booking
  res = curlRequest('GET', `/api/bookings/${realBookingNumber}/`, null, bookingAuthHeaders);
  recordStep('Bookings', 'GET', `/api/bookings/[bookingNumber]/`, res.code, 200, `Booking Status: ${res.json?.data?.status}`);

  // A19. Create Payment Order
  res = curlRequest('POST', '/api/payments/create-order/', { bookingNumber: realBookingNumber }, bookingAuthHeaders);
  const realOrderId = res.json?.data?.orderId;
  recordStep('Payments', 'POST', '/api/payments/create-order/', res.code, 200, `Order: ${realOrderId}`);

  // A20. Verify Payment
  res = curlRequest('POST', '/api/payments/verify/', {
    bookingNumber: realBookingNumber,
    razorpay_order_id: realOrderId,
    razorpay_payment_id: `pay_live_test_${Date.now()}`,
    razorpay_signature: `sig_live_test_${Date.now()}`
  }, bookingAuthHeaders);
  recordStep('Payments', 'POST', '/api/payments/verify/', res.code, 200, `Payment verified, booking status: ${res.json?.data?.booking?.status || res.json?.data?.confirmed}`);

  // A21. Payment Status
  res = curlRequest('GET', `/api/payments/${realBookingNumber}/status/`, null, bookingAuthHeaders);
  recordStep('Payments', 'GET', `/api/payments/[bookingNumber]/status/`, res.code, 200, `Status confirmed: ${res.json?.data?.confirmed}`);

  // A22. Payments Webhook
  res = curlRequest('POST', '/api/payments/webhook/', {});
  recordStep('Payments', 'POST', '/api/payments/webhook/', res.code, 200, `Webhook handled: ${res.json?.received !== undefined}`);

  // A23. Scout Referrals Track
  if (sampleReferral) {
    res = curlRequest('POST', '/api/scouts/referrals/track/', { code: sampleReferral.code });
    recordStep('Scouts', 'POST', '/api/scouts/referrals/track/', res.code, 200, `Code: ${sampleReferral.code}, Valid: ${res.json?.data?.valid}`);

    // A24. Scout Unlock
    res = curlRequest('GET', `/api/scouts/${sampleReferral.code}/unlock/`);
    recordStep('Scouts', 'GET', `/api/scouts/[code]/unlock/`, res.code, 200, `Referred by: ${res.json?.data?.referredBy}`);
  }

  // A25. Scout Leaderboard
  res = curlRequest('GET', '/api/scouts/leaderboard/', null, adminHeaders);
  recordStep('Scouts', 'GET', '/api/scouts/leaderboard/', res.code, 200, `Leaderboard count: ${res.json?.data?.top?.length || 0}`);

  // A26. Scout Me & A27. Scout Referrals
  if (scoutToken) {
    res = curlRequest('GET', '/api/scouts/me/', null, scoutHeaders);
    recordStep('Scouts', 'GET', '/api/scouts/me/', res.code, 200, `Scout: ${res.json?.data?.user?.name || res.json?.data?.id}`);

    res = curlRequest('GET', '/api/scouts/referrals/', null, scoutHeaders);
    recordStep('Scouts', 'GET', '/api/scouts/referrals/', res.code, 200, `Conversions: ${res.json?.data?.totalConversions}`);
  }

  // A29. Support Booking Status
  res = curlRequest('POST', '/api/support/booking-status/', {
    bookingNumber: realBookingNumber,
    identifier: regEmail
  });
  recordStep('Support', 'POST', '/api/support/booking-status/', res.code, 200, `Found booking: ${res.json?.data?.booking?.bookingNumber}`);

  // A30. Create Support Ticket (Real payload)
  res = curlRequest('POST', '/api/support/tickets/', {
    customerName: 'Radhika Merchant-Kapadia',
    customerEmail: regEmail,
    customerPhone: regPhone,
    subject: 'Request for Private Monastery Morning Puja Access',
    message: 'Could our host arrange exclusive entry to Ki Monastery during the dawn chanting session?',
    category: 'GENERAL_CONCIERGE',
    bookingNumber: realBookingNumber
  });
  const realTicketNumber = res.json?.data?.ticketNumber;
  recordStep('Support', 'POST', '/api/support/tickets/', res.code, 200, `Created Ticket: ${realTicketNumber}`);

  // A31. Read Support Ticket
  res = curlRequest('GET', `/api/support/tickets/${realTicketNumber}/`);
  recordStep('Support', 'GET', `/api/support/tickets/[ticketNumber]/`, res.code, 200, `Ticket subject: ${res.json?.data?.subject}`);

  // A32. Append Customer Message
  res = curlRequest('POST', `/api/support/tickets/${realTicketNumber}/messages/`, {
    message: 'Also confirming our arrival flight reaches Kullu-Manali at 10:15 AM.',
    senderName: 'Radhika Merchant-Kapadia'
  });
  recordStep('Support', 'POST', `/api/support/tickets/[ticketNumber]/messages/`, res.code, 200, `Customer message appended`);

  // A33. Close Ticket
  res = curlRequest('POST', `/api/support/tickets/${realTicketNumber}/close/`, {
    resolutionNotes: 'Guest query addressed and noted on manifest.'
  });
  recordStep('Support', 'POST', `/api/support/tickets/[ticketNumber]/close/`, res.code, 200, `Ticket closed`);


  // ------------------------------------------------------------------------
  // PART B: ADMIN CRM & OPERATIONS ENDPOINTS
  // ------------------------------------------------------------------------
  console.log('\n--- PART B: Admin CRM & Operations Endpoints ---');

  // B34. Admin Overview
  res = curlRequest('GET', '/api/admin/overview/', null, adminHeaders);
  recordStep('Admin Overview', 'GET', '/api/admin/overview/', res.code, 200, `Gross Rev: ₹${res.json?.data?.financials?.grossRevenueInr}`);

  // B35. Admin Bookings List
  res = curlRequest('GET', '/api/admin/bookings/', null, adminHeaders);
  recordStep('Admin Bookings', 'GET', '/api/admin/bookings/', res.code, 200, `Total bookings: ${res.json?.data?.total}`);

  // B36. Admin Bookings CSV Export
  res = curlRequest('GET', '/api/admin/bookings/export/', null, adminHeaders);
  recordStep('Admin Bookings', 'GET', '/api/admin/bookings/export/', res.code, 200, `CSV Size: ${res.text.length} bytes`);

  // B37. Admin Single Booking Detail
  res = curlRequest('GET', `/api/admin/bookings/${realBookingNumber}/`, null, adminHeaders);
  recordStep('Admin Bookings', 'GET', `/api/admin/bookings/[bookingNumber]/`, res.code, 200, `Lead: ${res.json?.data?.booking?.leadName}`);

  // B38. Admin Booking Update (PATCH)
  res = curlRequest('PATCH', `/api/admin/bookings/${realBookingNumber}/`, {
    adminNotes: 'VIP Concierge briefed; private monastery access confirmed.'
  }, adminHeaders);
  recordStep('Admin Bookings', 'PATCH', `/api/admin/bookings/[bookingNumber]/`, res.code, 200, `Updated status: ${res.json?.data?.status}`);

  // B39. CRITICAL TEST: Admin DELETE Booking
  // First test cancelling the newly created real booking
  res = curlRequest('DELETE', `/api/admin/bookings/${realBookingNumber}/`, null, adminHeaders);
  recordStep('Admin Bookings', 'DELETE', `/api/admin/bookings/[bookingNumber]/`, res.code, 200, `Cancelled ${realBookingNumber}, status: ${res.json?.data?.status}`);

  // Also test cancelling userMentionedBooking (OXD-BK-2026-322699) if it exists!
  if (userMentionedBooking) {
    console.log(`\nTesting user-reported booking cancellation: OXD-BK-2026-322699...`);
    res = curlRequest('DELETE', '/api/admin/bookings/OXD-BK-2026-322699/', null, adminHeaders);
    recordStep('Admin Bookings', 'DELETE', '/api/admin/bookings/OXD-BK-2026-322699/', res.code, 200, `Cancelled user booking: ${res.json?.data?.status}`);
  }

  // B40. Admin Inquiries List
  res = curlRequest('GET', '/api/admin/inquiries/', null, adminHeaders);
  recordStep('Admin Inquiries', 'GET', '/api/admin/inquiries/', res.code, 200, `Total inquiries: ${res.json?.data?.total}`);

  // B41. Admin Inquiry Update (PATCH)
  if (createdInquiryId) {
    res = curlRequest('PATCH', `/api/admin/inquiries/${createdInquiryId}/`, {
      status: 'APPROVED',
      adminNotes: 'High-value private expedition inquiry approved.'
    }, adminHeaders);
    recordStep('Admin Inquiries', 'PATCH', `/api/admin/inquiries/[id]/`, res.code, 200, `Inquiry status: ${res.json?.data?.status}`);
  }

  // B42. Admin Universal Lookup
  res = curlRequest('GET', `/api/admin/lookup/?q=${encodeURIComponent(realBookingNumber)}`, null, adminHeaders);
  recordStep('Admin Lookup', 'GET', `/api/admin/lookup/`, res.code, 200, `Bookings matched: ${res.json?.data?.bookings?.length || 0}`);

  // B43. Admin Submissions List
  res = curlRequest('GET', '/api/admin/submissions/', null, adminHeaders);
  recordStep('Admin Submissions', 'GET', '/api/admin/submissions/', res.code, 200, `Total submissions: ${res.json?.data?.total}`);

  // B44. Admin Submissions CSV Export
  res = curlRequest('GET', '/api/admin/submissions/export/', null, adminHeaders);
  recordStep('Admin Submissions', 'GET', '/api/admin/submissions/export/', res.code, 200, `Export Size: ${res.text.length} bytes`);

  // B45. Admin Scouts List
  res = curlRequest('GET', '/api/admin/scouts/', null, adminHeaders);
  recordStep('Admin Scouts', 'GET', '/api/admin/scouts/', res.code, 200, `Scouts count: ${res.json?.data?.total}`);

  // B46. Admin Create Scout (Real Payload)
  const internEmail = `campus_ambassador_${Date.now()}@bits-pilani.ac.in`;
  res = curlRequest('POST', '/api/admin/scouts/create/', {
    name: 'Devavrat Kulkarni',
    email: internEmail,
    phone: `+9191${Math.floor(10000000 + Math.random() * 90000000)}`,
    cohort: 'Cohort 2026 BITS Pilani'
  }, adminHeaders);
  const createdScoutId = res.json?.data?.scoutId;
  recordStep('Admin Scouts', 'POST', '/api/admin/scouts/create/', res.code, 201, `Scout ID: ${createdScoutId}, Code: ${res.json?.data?.referralCode}`);

  // A28. Scout Onboard (using the newly created scout)
  if (createdScoutId) {
    const freshScout = await prisma.scout.findUnique({ where: { id: createdScoutId } });
    const freshToken = sign({ sub: freshScout.userId, role: 'SCOUT', scoutId: freshScout.id });
    const freshHeaders = { Authorization: `Bearer ${freshToken}`, Cookie: `oxd_token=${freshToken}` };

    res = curlRequest('POST', '/api/scouts/onboard/', {
      answers: {
        college: 'BITS Pilani, Goa Campus',
        degree: 'B.E. Computer Science',
        graduationYear: 2026,
        travelClubs: ['Pilani Mountaineering Club', 'Photog Society'],
        primaryChannel: 'Campus WhatsApp & Instagram'
      }
    }, freshHeaders);
    recordStep('Scouts', 'POST', '/api/scouts/onboard/', res.code, 201, `Onboarding submitted: ${res.json?.data?.submitted}`);

    // B47. Admin Award Scout Reward Points
    res = curlRequest('POST', `/api/admin/scouts/${createdScoutId}/rewards/`, {
      points: 500,
      reason: 'Top Campus Ambassador Orientation Completion & 5 Verified Leads'
    }, adminHeaders);
    const createdRewardId = res.json?.data?.rewardId;
    recordStep('Admin Scouts', 'POST', `/api/admin/scouts/[id]/rewards/`, res.code, 201, `Reward ID: ${createdRewardId}, Points: 500`);

    // B48. Admin Pay Scout Reward
    if (createdRewardId) {
      res = curlRequest('PATCH', `/api/admin/rewards/${createdRewardId}/`, {
        status: 'PAID'
      }, adminHeaders);
      recordStep('Admin Rewards', 'PATCH', `/api/admin/rewards/[id]/`, res.code, 200, `Reward status: ${res.json?.data?.status}`);
    }
  }

  // B49. Admin Refunds List
  res = curlRequest('GET', '/api/admin/refunds/', null, adminHeaders);
  recordStep('Admin Refunds', 'GET', '/api/admin/refunds/', res.code, 200, `Total refunds: ${res.json?.data?.total}`);

  // B50. Admin Refund Preview
  // Create another confirmed booking for refund testing
  const rfndPaxPhone = `+9190${Math.floor(10000000 + Math.random() * 90000000)}`;
  const bRes = curlRequest('POST', '/api/bookings/', {
    packageSlug: pkgSlug,
    travellers: 1,
    leadName: 'Aarav Malhotra',
    leadEmail: 'aarav.malhotra@zenith-capital.com',
    leadPhone: rfndPaxPhone
  });
  const rfndBookingNumber = bRes.json?.data?.bookingNumber;
  const rfndBookingToken = bRes.json?.data?.accessToken;
  const rfndBookingHeaders = { 'x-booking-token': rfndBookingToken };

  // Make mock payment
  const ordRes = curlRequest('POST', '/api/payments/create-order/', { bookingNumber: rfndBookingNumber }, rfndBookingHeaders);
  curlRequest('POST', '/api/payments/verify/', {
    bookingNumber: rfndBookingNumber,
    razorpay_order_id: ordRes.json?.data?.orderId,
    razorpay_payment_id: `pay_rfnd_${Date.now()}`,
    razorpay_signature: `sig_rfnd_${Date.now()}`
  }, rfndBookingHeaders);

  res = curlRequest('POST', '/api/admin/refunds/preview/', {
    bookingNumber: rfndBookingNumber,
    tier: 'STANDARD'
  }, adminHeaders);
  recordStep('Admin Refunds', 'POST', '/api/admin/refunds/preview/', res.code, 200, `Eligible Refund Amount: ₹${res.json?.data?.quote?.finalRefundAmount}`);

  // B51. Admin Execute Real Refund
  res = curlRequest('POST', '/api/admin/refunds/', {
    bookingNumber: rfndBookingNumber,
    amount: 1000,
    speed: 'optimum',
    reason: 'GUEST_CANCELLATION',
    restoreSeats: true,
    seatsToRestore: 1,
    adminNotes: 'Guest emergency cancellation processed with 1 seat restored to inventory.'
  }, adminHeaders);
  const realRefundId = res.json?.data?.refund?.id;
  const realRefundNumber = res.json?.data?.refund?.refundNumber;
  recordStep('Admin Refunds', 'POST', '/api/admin/refunds/', res.code, 200, `Refund Number: ${realRefundNumber}`);

  // B52. Admin Single Refund Inspection
  if (realRefundId) {
    res = curlRequest('GET', `/api/admin/refunds/${realRefundId}/`, null, adminHeaders);
    recordStep('Admin Refunds', 'GET', `/api/admin/refunds/[id]/`, res.code, 200, `Inspected Refund: ${res.json?.data?.refund?.refundNumber}`);

    // B53. Admin Refund Gateway Sync
    res = curlRequest('POST', `/api/admin/refunds/${realRefundId}/sync/`, {}, adminHeaders);
    recordStep('Admin Refunds', 'POST', `/api/admin/refunds/[id]/sync/`, res.code, 200, `Synced Status: ${res.json?.data?.status}`);
  }

  // B54. Admin Support Queue
  res = curlRequest('GET', '/api/admin/tickets/', null, adminHeaders);
  recordStep('Admin Tickets', 'GET', '/api/admin/tickets/', res.code, 200, `Active tickets count: ${res.json?.data?.total}`);

  // B55. Admin Ticket Detail
  res = curlRequest('GET', `/api/admin/tickets/${realTicketNumber}/`, null, adminHeaders);
  recordStep('Admin Tickets', 'GET', `/api/admin/tickets/[ticketNumber]/`, res.code, 200, `Ticket for: ${res.json?.data?.ticket?.customerName}`);

  // B56. Admin Ticket Priority & Assignment Update
  res = curlRequest('PATCH', `/api/admin/tickets/${realTicketNumber}/`, {
    priority: 'URGENT',
    adminNotes: 'Assigned to Lead Expedition Concierge'
  }, adminHeaders);
  recordStep('Admin Tickets', 'PATCH', `/api/admin/tickets/[ticketNumber]/`, res.code, 200, `Priority updated: ${res.json?.data?.ticket?.priority}`);

  // B57. Admin Concierge Response to Ticket
  res = curlRequest('POST', `/api/admin/tickets/${realTicketNumber}/messages/`, {
    message: 'Greetings Mrs. Merchant-Kapadia. We have coordinated with Lama Tenzin at Ki Monastery. You will be welcomed for the 5:30 AM dawn chanting.'
  }, adminHeaders);
  recordStep('Admin Tickets', 'POST', `/api/admin/tickets/[ticketNumber]/messages/`, res.code, 200, `Concierge reply sent`);

  // B58. Admin Club Invitations List (Dedicated Tab)
  res = curlRequest('GET', '/api/admin/club/invitations/', null, adminHeaders);
  recordStep('Admin Club', 'GET', '/api/admin/club/invitations/', res.code, 200, `Club invitations in queue: ${res.json?.data?.total}`);

  // Create real club candidate
  const candidatePhone = `+9199${Math.floor(10000000 + Math.random() * 90000000)}`;
  const candidateInquiry = await prisma.inquiry.create({
    data: {
      kind: 'LEAD',
      name: 'Princess Gayatri Devi',
      phone: candidatePhone,
      email: 'gayatri.devi@heritage-royals.in',
      status: 'NEW',
      payload: {
        source: 'club_invitation',
        city: 'Jaipur',
        destinationWishlist: 'Spiti High Desert Circuit',
        travelStyle: 'Private Luxury Expedition'
      }
    }
  });

  // B59. Admin Accept Club Invitation & Send Pass
  res = curlRequest('POST', `/api/admin/club/invitations/${candidateInquiry.id}/accept/`, {
    email: 'gayatri.devi@heritage-royals.in',
    sendEmail: false
  }, adminHeaders);
  recordStep('Admin Club', 'POST', `/api/admin/club/invitations/[id]/accept/`, res.code, 200, `Accepted & Pass issued: ${res.json?.data?.passSerial}`);

  // Create another invitation to test Decline
  const spamCandidate = await prisma.inquiry.create({
    data: {
      kind: 'LEAD',
      name: 'Test Incomplete Lead',
      phone: `+9188${Math.floor(10000000 + Math.random() * 90000000)}`,
      status: 'NEW',
      payload: { source: 'club_invitation' }
    }
  });

  // B60. Admin Decline Club Invitation
  res = curlRequest('POST', `/api/admin/club/invitations/${spamCandidate.id}/decline/`, {}, adminHeaders);
  recordStep('Admin Club', 'POST', `/api/admin/club/invitations/[id]/decline/`, res.code, 200, `Declined invitation status: ${res.json?.data?.status}`);

  // SUMMARY
  console.log('\n========================================================================');
  const allPassed = auditLog.every(e => e.passed);
  const passedCount = auditLog.filter(e => e.passed).length;
  console.log(`AUDIT COMPLETE: ${passedCount} / ${auditLog.length} ENDPOINTS PASSED.`);
  console.log(`FINAL STATUS: ${allPassed ? 'ALL REAL CURL REQUESTS SUCCEEDED (100%)' : 'SOME CHECKS FAILED'}`);
  console.log('========================================================================\n');
}

main()
  .catch((err) => {
    console.error('Audit crashed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
