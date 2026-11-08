const { execFileSync } = require('child_process');

function curl(method, path, body = null, headers = {}, cookieFile = null) {
  const args = [
    '-s', '-L',
    '-w', '\n%{http_code}',
    '-X', method,
    `http://127.0.0.1:3000${path}`,
  ];
  if (cookieFile) {
    args.push('-b', cookieFile);
  }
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
    return { code, text };
  } catch (err) {
    return { code: 0, text: err.message };
  }
}

function test(name, method, path, body = null, headers = {}, cookieFile = null) {
  const { code, text } = curl(method, path, body, headers, cookieFile);
  const ok = code >= 200 && code < 300;
  console.log(`[${code}] ${method} ${path} -> ${ok ? 'SUCCESS' : 'FAILED'}`);
  if (!ok) {
    console.log(`   Response: ${text.slice(0, 300)}`);
  }
  return { ok, code, text };
}

async function run() {
  console.log('=== CUSTOMER ENDPOINTS SEQUENTIAL VERIFICATION ===\n');

  // 1. Health
  test('Health Core', 'GET', '/api/health/');
  test('Health Database', 'GET', '/api/health/db/');
  test('Health Payment Gateway', 'GET', '/api/health/payment/');

  // 2. Packages
  test('Packages List', 'GET', '/api/packages/');
  test('Package Detail', 'GET', '/api/packages/spiti-high-desert-circuit--spi-2027-06-12--delhi/');

  // 3. Inquiries & Club
  test('Inquiries Submit', 'POST', '/api/inquiries/', {
    kind: 'LEAD',
    name: 'Customer Sequential Tester',
    phone: '+919876543210',
    email: 'seqtester@example.com',
    payload: { source: 'club_invitation', city: 'delhi', destinationWishlist: 'Spiti' }
  });
  test('Club Status Check', 'POST', '/api/club/status/', { phone: '+919876543210' });

  // 4. Explorer Profile
  const randomPhone = `+9198${Math.floor(10000000 + Math.random() * 90000000)}`;
  test('Explorer Check Phone', 'POST', '/api/explorer-profile/check-phone/', { phone: randomPhone });
  test('Explorer Profile Submit', 'POST', '/api/explorer-profile/', {
    fullName: 'Explorer Sequential User',
    email: `explorer_${Date.now()}@example.com`,
    whatsapp: randomPhone,
    dreamDestination: 'spiti'
  });

  // 5. Trip Planner (Groq AI / Deterministic fallback)
  test('AI Trip Planner', 'POST', '/api/plan/', { message: 'I want a luxury retreat in Jaisalmer in winter' });

  // 6. Auth
  const userEmail = `cust_${Date.now()}@example.com`;
  const userPhone = `+9198${Math.floor(10000000 + Math.random() * 90000000)}`;
  test('Auth Register', 'POST', '/api/auth/register/', {
    name: 'Customer Tester',
    email: userEmail,
    password: 'Password@123',
    phone: userPhone
  });
  test('Auth Login', 'POST', '/api/auth/login/', {
    email: userEmail,
    password: 'Password@123'
  });
  test('Auth Me (Session)', 'GET', '/api/auth/me/', null, {}, 'cookies.txt');

  // 7. OTP Flow
  const otpSendRes = test('Auth OTP Send', 'POST', '/api/auth/otp/send/', {
    email: 'audittest_seq@example.com',
    phone: '+919876543210'
  });
  let otpParsed = {};
  try { otpParsed = JSON.parse(otpSendRes.text); } catch (_) {}
  if (otpParsed?.data?.challengeToken && otpParsed?.data?.devOtp) {
    test('Auth OTP Verify (Valid Code)', 'POST', '/api/auth/otp/verify/', {
      email: 'audittest_seq@example.com',
      otp: otpParsed.data.devOtp,
      challengeToken: otpParsed.data.challengeToken
    });
  }

  // 8. Bookings & Payments Flow
  const bookingRes = test('Bookings Create', 'POST', '/api/bookings/', {
    packageSlug: 'spiti-high-desert-circuit--spi-2027-06-12--delhi',
    travellers: 1,
    leadName: 'Customer Sequential Buyer',
    leadEmail: 'seqbuyer@example.com',
    leadPhone: '+919876543210'
  });
  let bData = {};
  try { bData = JSON.parse(bookingRes.text)?.data || {}; } catch (_) {}

  if (bData.bookingNumber && bData.accessToken) {
    test('Booking Detail by Access Token', 'GET', `/api/bookings/${bData.bookingNumber}/`, null, {
      'x-booking-token': bData.accessToken
    });

    const orderRes = test('Payment Create Order', 'POST', '/api/payments/create-order/', {
      bookingNumber: bData.bookingNumber
    }, { 'x-booking-token': bData.accessToken });
    let oData = {};
    try { oData = JSON.parse(orderRes.text)?.data || {}; } catch (_) {}

    if (oData.orderId) {
      test('Payment Verify (Client Side)', 'POST', '/api/payments/verify/', {
        bookingNumber: bData.bookingNumber,
        razorpay_order_id: oData.orderId,
        razorpay_payment_id: `pay_${Date.now()}`,
        razorpay_signature: `sig_${Date.now()}`
      }, { 'x-booking-token': bData.accessToken });

      test('Payment Booking Status', 'GET', `/api/payments/${bData.bookingNumber}/status/`, null, {
        'x-booking-token': bData.accessToken
      });
    }
  }

  // 9. Webhook
  test('Payment Webhook Handler', 'POST', '/api/payments/webhook/', {});

  // 10. Scouts Public Flow
  test('Scout Referral Track', 'POST', '/api/scouts/referrals/track/', { code: 'OXD-ADITYA-Y737' });
  test('Scout Code Unlock', 'GET', '/api/scouts/OXD-ADITYA-Y737/unlock/');
  test('Scout Board (Authenticated)', 'GET', '/api/scouts/leaderboard/', null, {}, 'cookies.txt');

  // 11. Support Self-Service Flow
  if (bData.bookingNumber) {
    test('Support Booking Status', 'POST', '/api/support/booking-status/', {
      bookingNumber: bData.bookingNumber,
      identifier: 'seqbuyer@example.com'
    });
  }

  const ticketRes = test('Support Ticket Create', 'POST', '/api/support/tickets/', {
    customerName: 'Customer Sequential User',
    customerEmail: 'seqbuyer@example.com',
    customerPhone: '+919876543210',
    subject: 'Sequential Support Check',
    message: 'Testing support inquiry dispatch.',
    category: 'GENERAL_CONCIERGE'
  });
  let tData = {};
  try { tData = JSON.parse(ticketRes.text)?.data || {}; } catch (_) {}

  if (tData.ticketNumber) {
    test('Support Ticket Detail', 'GET', `/api/support/tickets/${tData.ticketNumber}/`);
    test('Support Ticket Message', 'POST', `/api/support/tickets/${tData.ticketNumber}/messages/`, {
      message: 'Follow-up reply message.',
      senderName: 'Customer Sequential User'
    });
    test('Support Ticket Close', 'POST', `/api/support/tickets/${tData.ticketNumber}/close/`, {
      resolutionNotes: 'Tested and verified.'
    });
  }

  // 12. Auth Logout
  test('Auth Logout', 'POST', '/api/auth/logout/');

  console.log('\n=== ALL CUSTOMER ENDPOINTS COMPLETED ===');
}

run();
