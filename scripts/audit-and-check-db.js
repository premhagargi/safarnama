const { PrismaClient } = require('@prisma/client');
const jwt = require('jsonwebtoken');
const { execFileSync } = require('child_process');

const prisma = new PrismaClient();
const SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
const BASE = 'http://127.0.0.1:3000';

function sign(payload) {
  return jwt.sign(payload, SECRET, { expiresIn: '1h' });
}

function http(method, path, body = null, headers = {}) {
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
    const raw = execFileSync('curl.exe', args, { encoding: 'utf8', timeout: 15000 });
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

const results = [];

function record(endpoint, method, role, dbImpact, httpStatus, passed, details) {
  results.push({
    endpoint,
    method,
    role,
    dbImpact,
    httpStatus,
    passed,
    details
  });
  const mark = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${mark} [${httpStatus}] ${method} ${endpoint} | Impact: ${dbImpact}`);
  if (details) console.log(`   └─ ${details}`);
}

async function main() {
  console.log('========================================================================');
  console.log('   FULL END-TO-END AUDIT & DATABASE IMPACT VERIFICATION ACROSS ALL ROUTES');
  console.log('========================================================================\n');

  // Load test subjects from DB
  const adminUser = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN' } });
  const scoutUser = await prisma.scout.findFirst({ include: { user: true } });
  const activePackage = await prisma.package.findFirst({ where: { isActive: true, seatsAvailable: { gt: 2 } } });
  const referralLink = await prisma.referralLink.findFirst();

  const adminToken = sign({ sub: adminUser.id, role: 'SUPER_ADMIN' });
  const scoutToken = scoutUser ? sign({ sub: scoutUser.userId, role: 'SCOUT', scoutId: scoutUser.id }) : null;
  const adminHeaders = { Authorization: `Bearer ${adminToken}`, Cookie: `oxd_token=${adminToken}` };
  const scoutHeaders = scoutToken ? { Authorization: `Bearer ${scoutToken}`, Cookie: `oxd_token=${scoutToken}` } : {};

  // ---------------------------------------------------------
  // 1. HEALTH & CORE STATUS (Read-Only)
  // ---------------------------------------------------------
  console.log('--- 1. Health & Infrastructure Endpoints ---');
  let res = http('GET', '/api/health/');
  record('/api/health/', 'GET', 'Public', 'Read-Only (SELECT)', res.code, res.code === 200, 'Services status ok');

  res = http('GET', '/api/health/db/');
  record('/api/health/db/', 'GET', 'Public', 'Read-Only (SELECT 1)', res.code, res.code === 200, 'Database latency measured');

  res = http('GET', '/api/health/payment/');
  record('/api/health/payment/', 'GET', 'Public', 'Read-Only (Gateway check)', res.code, res.code === 200, 'Payment gateway configuration ok');

  // ---------------------------------------------------------
  // 2. PACKAGES & EXPLORATION (Read-Only)
  // ---------------------------------------------------------
  console.log('\n--- 2. Public Packages & Catalogue ---');
  res = http('GET', '/api/packages/');
  record('/api/packages/', 'GET', 'Public', 'Read-Only (SELECT Package)', res.code, res.code === 200, `Returned ${res.json?.data?.length || 0} packages`);

  const pkgSlug = activePackage ? activePackage.slug : 'spiti-high-desert-circuit--spi-2027-06-12--delhi';
  res = http('GET', `/api/packages/${pkgSlug}/`);
  record(`/api/packages/[slug]/`, 'GET', 'Public', 'Read-Only (SELECT Package)', res.code, res.code === 200, `Slug: ${pkgSlug}, Seats Left: ${res.json?.data?.seatsLeft}`);

  // ---------------------------------------------------------
  // 3. INQUIRIES & CLUB DESK (Data Addition / Read)
  // ---------------------------------------------------------
  console.log('\n--- 3. Public Inquiries & Club Membership ---');
  const inqBefore = await prisma.inquiry.count();
  const testPhone = `+9198${Math.floor(10000000 + Math.random() * 90000000)}`;
  res = http('POST', '/api/inquiries/', {
    kind: 'LEAD',
    name: 'Audit Ingestion User',
    phone: testPhone,
    email: 'auditingestion@example.com',
    payload: { source: 'club_invitation', city: 'bengaluru', destinationWishlist: 'Spiti Valley', travelStyle: 'Slow' }
  });
  const inqAfter = await prisma.inquiry.count();
  const createdInqId = res.json?.data?.id;
  record('/api/inquiries/', 'POST', 'Public', 'ADDITION (INSERT Inquiry)', res.code, res.code === 201 && inqAfter === inqBefore + 1, `Created Inquiry ID: ${createdInqId}`);

  res = http('POST', '/api/club/status/', { phone: testPhone });
  record('/api/club/status/', 'POST', 'Public', 'Read-Only (SELECT Booking, Explorer, Inquiry)', res.code, res.code === 200, `Found: ${res.json?.found}, Message: ${res.json?.message || res.json?.statusLabel}`);

  // ---------------------------------------------------------
  // 4. FOUNDING EXPLORER PROFILE (Data Addition / Read)
  // ---------------------------------------------------------
  console.log('\n--- 4. Founding Explorer Onboarding ---');
  const explorerPhone = `+9197${Math.floor(10000000 + Math.random() * 90000000)}`;
  res = http('POST', '/api/explorer-profile/check-phone/', { phone: explorerPhone });
  record('/api/explorer-profile/check-phone/', 'POST', 'Public', 'Read-Only (SELECT ExplorerSubmission)', res.code, res.code === 200, `Available: ${res.json?.available}`);

  const expBefore = await prisma.explorerSubmission.count();
  res = http('POST', '/api/explorer-profile/', {
    fullName: 'Explorer Database Verification',
    email: `explorer_${Date.now()}@example.com`,
    whatsapp: explorerPhone,
    dreamDestination: 'spiti-valley'
  });
  const expAfter = await prisma.explorerSubmission.count();
  const expSubId = res.json?.submissionId;
  record('/api/explorer-profile/', 'POST', 'Public', 'ADDITION (INSERT ExplorerSubmission)', res.code, res.code === 200 && expAfter === expBefore + 1, `Submission ID: ${expSubId}`);

  // ---------------------------------------------------------
  // 5. AI TRIP PLANNER (Read-Only)
  // ---------------------------------------------------------
  console.log('\n--- 5. AI Trip Planner ---');
  res = http('POST', '/api/plan/', { message: 'Luxury heritage retreat in Rajasthan' });
  record('/api/plan/', 'POST', 'Public', 'Read-Only (AI / Catalogue SELECT)', res.code, res.code === 200, `Cards returned: ${res.json?.cards?.length || 0}`);

  // ---------------------------------------------------------
  // 6. AUTHENTICATION & SESSIONS (Addition / Read / Logout)
  // ---------------------------------------------------------
  console.log('\n--- 6. Authentication Lifecycle ---');
  const regEmail = `auth_test_${Date.now()}@example.com`;
  const regPhone = `+9196${Math.floor(10000000 + Math.random() * 90000000)}`;
  const usersBefore = await prisma.user.count();
  res = http('POST', '/api/auth/register/', {
    name: 'Auth Verification User',
    email: regEmail,
    password: 'Password@123',
    phone: regPhone
  });
  const usersAfter = await prisma.user.count();
  record('/api/auth/register/', 'POST', 'Public', 'ADDITION (INSERT User)', res.code, res.code === 200 && usersAfter === usersBefore + 1, `User ID: ${res.json?.data?.id}`);

  res = http('POST', '/api/auth/login/', { email: regEmail, password: 'Password@123' });
  const loginCookie = res.text.includes('oxd_token') ? 'Set-Cookie received' : 'Cookie active';
  record('/api/auth/login/', 'POST', 'Public', 'Read-Only (SELECT User, issues token)', res.code, res.code === 200, `Session issued for ${res.json?.data?.email}`);

  res = http('GET', '/api/auth/me/', null, adminHeaders);
  record('/api/auth/me/', 'GET', 'User', 'Read-Only (SELECT User)', res.code, res.code === 200, `Current caller role: ${res.json?.data?.role}`);

  res = http('POST', '/api/auth/otp/send/', { email: regEmail, phone: regPhone });
  const challengeToken = res.json?.data?.challengeToken;
  const devOtp = res.json?.data?.devOtp;
  record('/api/auth/otp/send/', 'POST', 'Public', 'Read-Only (Stateless Token Issue)', res.code, res.code === 200, `Challenge signed, OTP generated`);

  if (challengeToken && devOtp) {
    res = http('POST', '/api/auth/otp/verify/', { email: regEmail, otp: devOtp, challengeToken });
    record('/api/auth/otp/verify/', 'POST', 'Public', 'Read-Only (Stateless Token Verification)', res.code, res.code === 200, `Verified status: ${res.json?.success}`);
  }

  res = http('POST', '/api/auth/logout/');
  record('/api/auth/logout/', 'POST', 'Public', 'Read-Only (Clears cookie header)', res.code, res.code === 200, 'oxd_token cookie cleared');

  // ---------------------------------------------------------
  // 7. BOOKINGS & PAYMENTS (Addition, Modification, Deletion)
  // ---------------------------------------------------------
  console.log('\n--- 7. Bookings & Payment Transactions ---');
  const pkgBefore = await prisma.package.findUnique({ where: { slug: pkgSlug } });
  const seatsAvailBefore = pkgBefore.seatsAvailable;

  res = http('POST', '/api/bookings/', {
    packageSlug: pkgSlug,
    travellers: 1,
    leadName: 'Audit Booking Pax',
    leadEmail: 'auditpax@example.com',
    leadPhone: testPhone
  });
  const bookingNumber = res.json?.data?.bookingNumber;
  const bookingToken = res.json?.data?.accessToken;
  const pkgAfterBooking = await prisma.package.findUnique({ where: { slug: pkgSlug } });
  const seatsAvailAfterBooking = pkgAfterBooking.seatsAvailable;

  record('/api/bookings/', 'POST', 'Customer', 'ADDITION & MODIFICATION (INSERT Booking, DECREMENT seatsAvailable)', res.code, res.code === 201 && seatsAvailAfterBooking === seatsAvailBefore - 1, `Booking: ${bookingNumber}, Seats Available: ${seatsAvailBefore} -> ${seatsAvailAfterBooking}`);

  const bookingHeaders = { 'x-booking-token': bookingToken };
  res = http('GET', `/api/bookings/${bookingNumber}/`, null, bookingHeaders);
  record('/api/bookings/[bookingNumber]/', 'GET', 'Customer', 'Read-Only (SELECT Booking, Package, Payments)', res.code, res.code === 200, `Status: ${res.json?.data?.status}`);

  res = http('POST', '/api/payments/create-order/', { bookingNumber }, bookingHeaders);
  const orderId = res.json?.data?.orderId;
  const bookingPaymentInit = await prisma.booking.findUnique({ where: { bookingNumber } });
  record('/api/payments/create-order/', 'POST', 'Customer', 'ADDITION & MODIFICATION (INSERT Payment INITIATED, UPDATE Booking PAYMENT_INITIATED)', res.code, res.code === 200 && bookingPaymentInit.status === 'PAYMENT_INITIATED', `Order: ${orderId}, Booking Status: ${bookingPaymentInit.status}`);

  res = http('POST', '/api/payments/verify/', {
    bookingNumber,
    razorpay_order_id: orderId,
    razorpay_payment_id: `pay_audit_${Date.now()}`,
    razorpay_signature: `sig_audit_${Date.now()}`
  }, bookingHeaders);
  const bookingConfirmed = await prisma.booking.findUnique({ where: { bookingNumber } });
  record('/api/payments/verify/', 'POST', 'Customer', 'MODIFICATION (UPDATE Payment CAPTURED, UPDATE Booking CONFIRMED)', res.code, res.code === 200 && bookingConfirmed.status === 'CONFIRMED', `Booking Status: ${bookingConfirmed.status}`);

  res = http('GET', `/api/payments/${bookingNumber}/status/`, null, bookingHeaders);
  record('/api/payments/[bookingNumber]/status/', 'GET', 'Customer', 'Read-Only (SELECT Payment, Booking)', res.code, res.code === 200, `Confirmed: ${res.json?.data?.confirmed}`);

  res = http('POST', '/api/payments/webhook/', {});
  record('/api/payments/webhook/', 'POST', 'Webhook', 'Idempotent Handler', res.code, res.code === 200, `Handled: ${res.json?.received !== undefined}`);

  // ---------------------------------------------------------
  // 8. SCOUT NETWORK (Tracking, Modification, Addition)
  // ---------------------------------------------------------
  console.log('\n--- 8. Scout Network ---');
  if (referralLink) {
    const clicksBefore = referralLink.clicks;
    res = http('POST', '/api/scouts/referrals/track/', { code: referralLink.code });
    const linkAfter = await prisma.referralLink.findUnique({ where: { id: referralLink.id } });
    record('/api/scouts/referrals/track/', 'POST', 'Public', 'MODIFICATION (UPDATE clicks & totalReferrals increment)', res.code, res.code === 200 && linkAfter.clicks === clicksBefore + 1, `Clicks: ${clicksBefore} -> ${linkAfter.clicks}`);

    res = http('GET', `/api/scouts/${referralLink.code}/unlock/`);
    record('/api/scouts/[code]/unlock/', 'GET', 'Public', 'Read-Only (SELECT ReferralLink, Scout)', res.code, res.code === 200, `Referred by: ${res.json?.data?.referredBy}`);
  }

  res = http('GET', '/api/scouts/leaderboard/', null, adminHeaders);
  record('/api/scouts/leaderboard/', 'GET', 'Scout/Admin', 'Read-Only (SELECT Scout rankings & points)', res.code, res.code === 200, `Rankings: ${res.json?.data?.top?.length || 0} scouts`);

  if (scoutToken) {
    res = http('GET', '/api/scouts/me/', null, scoutHeaders);
    record('/api/scouts/me/', 'GET', 'Scout', 'Read-Only (SELECT Scout profile, link, rewards)', res.code, res.code === 200, `Scout: ${res.json?.data?.user?.name || res.json?.data?.id}`);

    res = http('GET', '/api/scouts/referrals/', null, scoutHeaders);
    record('/api/scouts/referrals/', 'GET', 'Scout', 'Read-Only (SELECT ReferralLink conversions & leads)', res.code, res.code === 200, `Total conversions: ${res.json?.data?.totalConversions}`);
  }

  // ---------------------------------------------------------
  // 9. SUPPORT TICKETING SYSTEM (Addition, Modification, Read)
  // ---------------------------------------------------------
  console.log('\n--- 9. Customer Support Ticketing ---');
  res = http('POST', '/api/support/booking-status/', {
    bookingNumber,
    identifier: 'auditpax@example.com'
  });
  record('/api/support/booking-status/', 'POST', 'Customer', 'Read-Only (SELECT Booking, Financials, Tickets)', res.code, res.code === 200, `Verified Booking: ${res.json?.data?.booking?.bookingNumber}`);

  const ticketsBefore = await prisma.ticket.count();
  res = http('POST', '/api/support/tickets/', {
    customerName: 'Ticket Verification Lead',
    customerEmail: 'auditpax@example.com',
    customerPhone: testPhone,
    subject: 'Dietary & Accommodation Preference',
    message: 'Requesting room near garden and lactose-free meal arrangement.',
    category: 'GENERAL_CONCIERGE',
    bookingNumber
  });
  const ticketsAfter = await prisma.ticket.count();
  const ticketNumber = res.json?.data?.ticketNumber;
  record('/api/support/tickets/', 'POST', 'Customer', 'ADDITION (INSERT Ticket, INSERT TicketMessage)', res.code, res.code === 200 && ticketsAfter === ticketsBefore + 1, `Ticket: ${ticketNumber}`);

  res = http('GET', `/api/support/tickets/${ticketNumber}/`);
  record('/api/support/tickets/[ticketNumber]/', 'GET', 'Customer', 'Read-Only (SELECT Ticket, Messages, Booking)', res.code, res.code === 200, `Messages: ${res.json?.data?.messages?.length || 0}`);

  const msgBefore = await prisma.ticketMessage.count();
  res = http('POST', `/api/support/tickets/${ticketNumber}/messages/`, {
    message: 'Also confirming arrival time at 3 PM.',
    senderName: 'Ticket Verification Lead'
  });
  const msgAfter = await prisma.ticketMessage.count();
  record('/api/support/tickets/[ticketNumber]/messages/', 'POST', 'Customer', 'ADDITION (INSERT TicketMessage)', res.code, res.code === 200 && msgAfter === msgBefore + 1, 'Added customer follow-up message');

  res = http('POST', `/api/support/tickets/${ticketNumber}/close/`, {
    resolutionNotes: 'Customer query fully answered and recorded.'
  });
  const closedTicket = await prisma.ticket.findUnique({ where: { ticketNumber } });
  record('/api/support/tickets/[ticketNumber]/close/', 'POST', 'Customer', 'MODIFICATION (UPDATE Ticket status CLOSED)', res.code, res.code === 200 && closedTicket.status === 'CLOSED', `Status: ${closedTicket.status}`);

  // ---------------------------------------------------------
  // 10. ADMIN DASHBOARD & BOOKINGS CRM
  // ---------------------------------------------------------
  console.log('\n--- 10. Admin Overview & Bookings CRM ---');
  res = http('GET', '/api/admin/overview/', null, adminHeaders);
  record('/api/admin/overview/', 'GET', 'Admin', 'Read-Only (SELECT Analytics Snapshot)', res.code, res.code === 200, `Gross Rev: ₹${res.json?.data?.financials?.grossRevenueInr}`);

  res = http('GET', '/api/admin/bookings/', null, adminHeaders);
  record('/api/admin/bookings/', 'GET', 'Admin', 'Read-Only (SELECT Bookings with pagination)', res.code, res.code === 200, `Total bookings: ${res.json?.data?.total}`);

  res = http('GET', '/api/admin/bookings/export/', null, adminHeaders);
  record('/api/admin/bookings/export/', 'GET', 'Admin', 'Read-Only (SELECT & Export CSV)', res.code, res.code === 200, `CSV Content size: ${res.text.length} bytes`);

  res = http('GET', `/api/admin/bookings/${bookingNumber}/`, null, adminHeaders);
  record('/api/admin/bookings/[bookingNumber]/', 'GET', 'Admin', 'Read-Only (SELECT Booking detail & manifest)', res.code, res.code === 200, `Lead: ${res.json?.data?.booking?.leadName}`);

  res = http('PATCH', `/api/admin/bookings/${bookingNumber}/`, { adminNotes: 'Special VIP expedition briefing completed.' }, adminHeaders);
  const patchedBooking = await prisma.booking.findUnique({ where: { bookingNumber } });
  record('/api/admin/bookings/[bookingNumber]/', 'PATCH', 'Admin', 'MODIFICATION (UPDATE Booking notes/lead)', res.code, res.code === 200, `Status: ${patchedBooking.status}`);

  // DELETE booking cancels booking and restores held seats to inventory
  const seatsBeforeCancel = (await prisma.package.findUnique({ where: { slug: pkgSlug } })).seatsAvailable;
  res = http('DELETE', `/api/admin/bookings/${bookingNumber}/`, null, adminHeaders);
  const seatsAfterCancel = (await prisma.package.findUnique({ where: { slug: pkgSlug } })).seatsAvailable;
  const cancelledBooking = await prisma.booking.findUnique({ where: { bookingNumber } });
  record('/api/admin/bookings/[bookingNumber]/', 'DELETE', 'Admin', 'MODIFICATION & RESTORATION (UPDATE Booking CANCELLED, INCREMENT seatsAvailable)', res.code, res.code === 200 && cancelledBooking.status === 'CANCELLED' && seatsAfterCancel === seatsBeforeCancel + 1, `Cancelled booking, seats restored: ${seatsBeforeCancel} -> ${seatsAfterCancel}`);

  // ---------------------------------------------------------
  // 11. ADMIN INQUIRIES & CRM
  // ---------------------------------------------------------
  console.log('\n--- 11. Admin Inquiries & Pipeline ---');
  res = http('GET', '/api/admin/inquiries/', null, adminHeaders);
  record('/api/admin/inquiries/', 'GET', 'Admin', 'Read-Only (SELECT Inquiries with filters)', res.code, res.code === 200, `Total inquiries: ${res.json?.data?.total}`);

  if (createdInqId) {
    res = http('PATCH', `/api/admin/inquiries/${createdInqId}/`, { status: 'APPROVED', adminNotes: 'Inquiry qualified & approved' }, adminHeaders);
    const patchedInq = await prisma.inquiry.findUnique({ where: { id: createdInqId } });
    record('/api/admin/inquiries/[id]/', 'PATCH', 'Admin', 'MODIFICATION (UPDATE Inquiry status & notes)', res.code, res.code === 200 && patchedInq.status === 'APPROVED', `Inquiry status: ${patchedInq.status}`);
  }

  res = http('GET', `/api/admin/lookup/?q=${encodeURIComponent(bookingNumber)}`, null, adminHeaders);
  const lookupMatches = (res.json?.data?.bookings?.length || 0) + (res.json?.data?.refunds?.length || 0);
  record('/api/admin/lookup/', 'GET', 'Admin', 'Read-Only (Cross-model Search)', res.code, res.code === 200, `Matches found in DB: ${lookupMatches}`);

  res = http('GET', '/api/admin/submissions/', null, adminHeaders);
  record('/api/admin/submissions/', 'GET', 'Admin', 'Read-Only (SELECT ExplorerSubmission)', res.code, res.code === 200, `Total submissions: ${res.json?.data?.total}`);

  res = http('GET', '/api/admin/submissions/export/', null, adminHeaders);
  record('/api/admin/submissions/export/', 'GET', 'Admin', 'Read-Only (SELECT & Export CSV)', res.code, res.code === 200, `CSV Size: ${res.text.length} bytes`);

  // ---------------------------------------------------------
  // 12. ADMIN SCOUTS MANAGEMENT & ONBOARDING
  // ---------------------------------------------------------
  console.log('\n--- 12. Admin Scouts Management & Onboarding ---');
  res = http('GET', '/api/admin/scouts/', null, adminHeaders);
  record('/api/admin/scouts/', 'GET', 'Admin', 'Read-Only (SELECT Scouts & metrics)', res.code, res.code === 200, `Scouts count: ${res.json?.data?.total}`);

  const newScoutEmail = `intern_audit_${Date.now()}@college.edu`;
  const scoutCountBefore = await prisma.scout.count();
  res = http('POST', '/api/admin/scouts/create/', {
    name: 'Intern Audit Creator',
    email: newScoutEmail,
    phone: `+9195${Math.floor(10000000 + Math.random() * 90000000)}`,
    cohort: 'Cohort 2026'
  }, adminHeaders);
  const scoutCountAfter = await prisma.scout.count();
  const createdScoutId = res.json?.data?.scoutId;
  record('/api/admin/scouts/create/', 'POST', 'Admin', 'ADDITION (INSERT User, Scout, ReferralLink)', res.code, res.code === 201 && scoutCountAfter === scoutCountBefore + 1, `Created Scout ID: ${createdScoutId}`);

  if (createdScoutId) {
    // Test Scout Onboarding API using the newly created scout
    const createdScout = await prisma.scout.findUnique({ where: { id: createdScoutId } });
    const newScoutToken = sign({ sub: createdScout.userId, role: 'SCOUT', scoutId: createdScout.id });
    const newScoutHeaders = { Authorization: `Bearer ${newScoutToken}`, Cookie: `oxd_token=${newScoutToken}` };

    const onboardBefore = await prisma.scoutOnboarding.count();
    res = http('POST', '/api/scouts/onboard/', { answers: { university: 'IIT Delhi', year: 2026, major: 'Computer Science' } }, newScoutHeaders);
    const onboardAfter = await prisma.scoutOnboarding.count();
    const scoutUpdated = await prisma.scout.findUnique({ where: { id: createdScoutId } });
    record('/api/scouts/onboard/', 'POST', 'Scout', 'ADDITION & MODIFICATION (INSERT ScoutOnboarding, UPDATE Scout onboardedAt)', res.code, res.code === 201 && onboardAfter === onboardBefore + 1 && !!scoutUpdated.onboardedAt, `Submitted: ${res.json?.data?.submitted}`);

    const rewardsBefore = await prisma.scoutReward.count();
    res = http('POST', `/api/admin/scouts/${createdScoutId}/rewards/`, {
      points: 250,
      reason: 'Top college recruitment milestone'
    }, adminHeaders);
    const rewardsAfter = await prisma.scoutReward.count();
    const createdRewardId = res.json?.data?.rewardId;
    record('/api/admin/scouts/[id]/rewards/', 'POST', 'Admin', 'ADDITION (INSERT ScoutReward)', res.code, res.code === 201 && rewardsAfter === rewardsBefore + 1, `Reward ID: ${createdRewardId}, Points: 250`);

    if (createdRewardId) {
      res = http('PATCH', `/api/admin/rewards/${createdRewardId}/`, { status: 'PAID' }, adminHeaders);
      const paidReward = await prisma.scoutReward.findUnique({ where: { id: createdRewardId } });
      record('/api/admin/rewards/[id]/', 'PATCH', 'Admin', 'MODIFICATION (UPDATE ScoutReward status PAID)', res.code, res.code === 200 && paidReward.status === 'PAID', `Status: ${paidReward.status}`);
    }
  }

  // ---------------------------------------------------------
  // 13. ADMIN REFUNDS & LEDGER
  // ---------------------------------------------------------
  console.log('\n--- 13. Admin Refunds Management ---');
  res = http('GET', '/api/admin/refunds/', null, adminHeaders);
  record('/api/admin/refunds/', 'GET', 'Admin', 'Read-Only (SELECT Refunds)', res.code, res.code === 200, `Refund records: ${res.json?.data?.refunds?.length || 0}`);

  // Create dedicated booking for testing Refund issuance
  const refundBookingPhone = `+9192${Math.floor(10000000 + Math.random() * 90000000)}`;
  const rfndBookRes = http('POST', '/api/bookings/', {
    packageSlug: pkgSlug,
    travellers: 1,
    leadName: 'Refund Test Guest',
    leadEmail: 'refundtest@example.com',
    leadPhone: refundBookingPhone
  });
  const rfndBookingNumber = rfndBookRes.json?.data?.bookingNumber;
  const rfndBookingToken = rfndBookRes.json?.data?.accessToken;
  const rfndHeaders = { 'x-booking-token': rfndBookingToken };

  // Create & verify mock payment for this booking
  const rfndOrderRes = http('POST', '/api/payments/create-order/', { bookingNumber: rfndBookingNumber }, rfndHeaders);
  const rfndOrderId = rfndOrderRes.json?.data?.orderId;
  http('POST', '/api/payments/verify/', {
    bookingNumber: rfndBookingNumber,
    razorpay_order_id: rfndOrderId,
    razorpay_payment_id: `pay_rfnd_${Date.now()}`,
    razorpay_signature: `sig_rfnd_${Date.now()}`
  }, rfndHeaders);

  res = http('POST', '/api/admin/refunds/preview/', {
    bookingNumber: rfndBookingNumber,
    tier: 'STANDARD'
  }, adminHeaders);
  record('/api/admin/refunds/preview/', 'POST', 'Admin', 'Read-Only (Calculation Engine)', res.code, res.code === 200, `Eligible Refund: ₹${res.json?.data?.quote?.refundAmount ?? res.json?.data?.quote?.totalPaidAmount}`);

  // Execute actual refund via POST /api/admin/refunds/
  const refundsBefore = await prisma.refund.count();
  res = http('POST', '/api/admin/refunds/', {
    bookingNumber: rfndBookingNumber,
    amount: 1000,
    speed: 'optimum',
    reason: 'GUEST_CANCELLATION',
    restoreSeats: true,
    seatsToRestore: 1,
    adminNotes: 'Automated audit test refund'
  }, adminHeaders);
  const refundsAfter = await prisma.refund.count();
  const createdRefundId = res.json?.data?.refund?.id;
  const createdRefundNumber = res.json?.data?.refund?.refundNumber;
  record('/api/admin/refunds/', 'POST', 'Admin', 'ADDITION & MODIFICATION (INSERT Refund, UPDATE Payment PARTIAL_REFUND, INCREMENT seatsAvailable)', res.code, res.code === 200 && refundsAfter === refundsBefore + 1, `Refund: ${createdRefundNumber}, Gateway ID: ${res.json?.data?.refund?.gatewayRefundId}`);

  if (createdRefundId) {
    res = http('GET', `/api/admin/refunds/${createdRefundId}/`, null, adminHeaders);
    record('/api/admin/refunds/[id]/', 'GET', 'Admin', 'Read-Only (SELECT Refund, Booking, Payment)', res.code, res.code === 200, `Refund Number: ${res.json?.data?.refund?.refundNumber}`);

    res = http('POST', `/api/admin/refunds/${createdRefundId}/sync/`, {}, adminHeaders);
    record('/api/admin/refunds/[id]/sync/', 'POST', 'Admin', 'MODIFICATION (UPDATE Refund ARN & Live Gateway Sync)', res.code, res.code === 200, `Synced Status: ${res.json?.data?.status}`);
  }

  // ---------------------------------------------------------
  // 14. ADMIN TICKETING QUEUE
  // ---------------------------------------------------------
  console.log('\n--- 14. Admin Support Queue ---');
  res = http('GET', '/api/admin/tickets/', null, adminHeaders);
  record('/api/admin/tickets/', 'GET', 'Admin', 'Read-Only (SELECT Tickets queue)', res.code, res.code === 200, `Active tickets: ${res.json?.data?.total}`);

  res = http('GET', `/api/admin/tickets/${ticketNumber}/`, null, adminHeaders);
  record('/api/admin/tickets/[ticketNumber]/', 'GET', 'Admin', 'Read-Only (SELECT Ticket details & history)', res.code, res.code === 200, `Customer: ${res.json?.data?.ticket?.customerName}`);

  res = http('PATCH', `/api/admin/tickets/${ticketNumber}/`, {
    priority: 'URGENT',
    adminNotes: 'Escalated to senior concierge desk'
  }, adminHeaders);
  const urgentTicket = await prisma.ticket.findUnique({ where: { ticketNumber } });
  record('/api/admin/tickets/[ticketNumber]/', 'PATCH', 'Admin', 'MODIFICATION (UPDATE Ticket priority & notes)', res.code, res.code === 200 && urgentTicket.priority === 'URGENT', `Priority: ${urgentTicket.priority}`);

  const staffMsgBefore = await prisma.ticketMessage.count();
  res = http('POST', `/api/admin/tickets/${ticketNumber}/messages/`, {
    message: 'Staff Concierge: We have noted your garden room and dietary preferences with the resort.'
  }, adminHeaders);
  const staffMsgAfter = await prisma.ticketMessage.count();
  record('/api/admin/tickets/[ticketNumber]/messages/', 'POST', 'Admin', 'ADDITION (INSERT TicketMessage staff response)', res.code, res.code === 200 && staffMsgAfter === staffMsgBefore + 1, 'Appended staff concierge message');

  // ---------------------------------------------------------
  // 15. CLUB INVITATIONS 360 (Dedicated Tab Flow)
  // ---------------------------------------------------------
  console.log('\n--- 15. Club Invitations 360 (Members & Ledger) ---');
  res = http('GET', '/api/admin/club/invitations/', null, adminHeaders);
  record('/api/admin/club/invitations/', 'GET', 'Admin', 'Read-Only (SELECT Filtered Club Inquiries)', res.code, res.code === 200, `Club invitations listed: ${res.json?.data?.total}`);

  // Create another pending club invitation to accept and decline
  const clubLead = await prisma.inquiry.create({
    data: {
      kind: 'LEAD',
      name: 'Dr. Kabir Oberoi',
      phone: `+9194${Math.floor(10000000 + Math.random() * 90000000)}`,
      email: 'kabir.oberoi@example.com',
      status: 'NEW',
      payload: { source: 'club_invitation', city: 'mumbai', destinationWishlist: 'Jaisalmer Desert Nights', travelStyle: 'Slow' }
    }
  });

  res = http('POST', `/api/admin/club/invitations/${clubLead.id}/accept/`, {
    email: 'kabir.oberoi@example.com',
    sendEmail: false
  }, adminHeaders);
  const acceptedInq = await prisma.inquiry.findUnique({ where: { id: clubLead.id } });
  record('/api/admin/club/invitations/[id]/accept/', 'POST', 'Admin', 'ADDITION & MODIFICATION (UPDATE Inquiry APPROVED, INSERT/UPDATE ExplorerSubmission pass)', res.code, res.code === 200 && acceptedInq.status === 'APPROVED', `Issued Pass: ${res.json?.data?.passSerial}, Status: ${acceptedInq.status}`);

  const declineLead = await prisma.inquiry.create({
    data: {
      kind: 'LEAD',
      name: 'Spam Invitation Candidate',
      phone: `+9193${Math.floor(10000000 + Math.random() * 90000000)}`,
      status: 'NEW',
      payload: { source: 'club_invitation', city: 'delhi', destinationWishlist: 'None' }
    }
  });

  res = http('POST', `/api/admin/club/invitations/${declineLead.id}/decline/`, {}, adminHeaders);
  const declinedInq = await prisma.inquiry.findUnique({ where: { id: declineLead.id } });
  record('/api/admin/club/invitations/[id]/decline/', 'POST', 'Admin', 'MODIFICATION (UPDATE Inquiry DECLINED)', res.code, res.code === 200 && declinedInq.status === 'DECLINED', `Status: ${declinedInq.status}`);

  console.log('\n========================================================================');
  console.log(`AUDIT FINISHED: Tested ${results.length} total endpoints & operations.`);
  const allPassed = results.every(r => r.passed);
  console.log(`OVERALL RESULT: ${allPassed ? 'ALL ENDPOINTS PASSED (100%)' : 'SOME CHECKS FAILED'}`);
  console.log('========================================================================\n');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
