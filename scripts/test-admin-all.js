const { execFileSync } = require('child_process');

function curl(method, path, body = null) {
  const args = [
    '-s', '-L',
    '-w', '\n%{http_code}',
    '-b', 'cookies.txt',
    '-X', method,
    `http://127.0.0.1:3000${path}`,
  ];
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

function test(name, method, path, body = null) {
  const { code, text } = curl(method, path, body);
  const ok = code >= 200 && code < 300;
  console.log(`[${code}] ${method} ${path} -> ${ok ? 'SUCCESS' : 'FAILED'}`);
  if (!ok) {
    console.log(`   Response: ${text.slice(0, 300)}`);
  }
  return { ok, code, text };
}

async function run() {
  console.log('=== ADMIN ENDPOINTS SEQUENTIAL VERIFICATION ===\n');

  // 1. Overview
  test('Overview', 'GET', '/api/admin/overview/');

  // 2. Bookings
  test('Bookings List', 'GET', '/api/admin/bookings/');
  test('Bookings Export CSV', 'GET', '/api/admin/bookings/export/');
  test('Booking Detail', 'GET', '/api/admin/bookings/OXD-BK-2026-630232/');
  test('Booking Patch', 'PATCH', '/api/admin/bookings/OXD-BK-2026-630232/', { adminNotes: 'Audit notes updated' });
  test('Booking Delete (Cancel)', 'DELETE', '/api/admin/bookings/OXD-BK-2026-630232/');

  // 3. Inquiries
  test('Inquiries List', 'GET', '/api/admin/inquiries/');
  test('Inquiry Patch', 'PATCH', '/api/admin/inquiries/cmw7m6k4e0003ji0847hwqp3q/', { status: 'APPROVED' });

  // 4. Lookup
  test('Lookup by Phone', 'GET', '/api/admin/lookup/?q=%2B919876543210');

  // 5. Submissions
  test('Submissions List', 'GET', '/api/admin/submissions/');
  test('Submissions Export', 'GET', '/api/admin/submissions/export/');

  // 6. Scouts
  test('Scouts List', 'GET', '/api/admin/scouts/');
  const randomEmail = `scout_new_${Date.now()}@college.edu`;
  test('Scout Create', 'POST', '/api/admin/scouts/create/', {
    name: 'New Scout Intern',
    email: randomEmail,
    phone: `+9198${Math.floor(10000000 + Math.random() * 90000000)}`,
    cohort: 'Cohort 2026'
  });
  test('Scout Reward', 'POST', '/api/admin/scouts/cmw3luygi0002gmvkdrxk4azp/rewards/', {
    points: 200,
    reason: 'Campus leader incentive'
  });

  // 7. Refunds
  test('Refunds List', 'GET', '/api/admin/refunds/');
  test('Refund Preview', 'POST', '/api/admin/refunds/preview/', {
    bookingNumber: 'OXD-BK-2026-630232',
    tier: 'STANDARD'
  });

  // 8. Tickets
  test('Tickets List', 'GET', '/api/admin/tickets/');
  test('Ticket Detail', 'GET', '/api/admin/tickets/OXD-TK-2026-94552/');
  test('Ticket Staff Reply', 'POST', '/api/admin/tickets/OXD-TK-2026-94552/messages/', {
    message: 'Your Jain meal preference has been confirmed with our culinary lead.'
  });

  // 9. Club Invitations
  test('Club Invitations List', 'GET', '/api/admin/club/invitations/');
  test('Club Invitation Accept', 'POST', '/api/admin/club/invitations/cmw7m6k4e0003ji0847hwqp3q/accept/', {
    email: 'premhagaragi@gmail.com',
    sendEmail: false
  });
  test('Club Invitation Decline', 'POST', '/api/admin/club/invitations/cmw3luz2o0008gmagyw1aq6fe/decline/', {});

  console.log('\n=== ALL ADMIN ENDPOINTS COMPLETED ===');
}

run();
