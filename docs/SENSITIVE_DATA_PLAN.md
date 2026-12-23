# Passport and ID details: customer to CRM

Status: built (Dec 17 and Dec 23). The current rules are in PASSPORT_DATA.md.

## Where things stand
- A signed-in customer can save an ID type and number (Aadhaar, passport, voter ID, licence)
  under Account > Travellers. It is stored as plain text in `SavedTraveller.idNumber`.
- `GET /api/user/travellers` sends the full number back to the browser.
- Bookings don't collect ID details, and the CRM doesn't show them.
- File storage (R2) serves files from a public address. It must never hold passport scans.
- The privacy page says booking details are "secured using industry-standard encryption".
  Nothing in the app encrypts these fields itself.

## Rules
1. Ask only when a trip needs it, after booking, never at checkout.
2. Passport for international trips. For Indian trips, whichever ID the hotel or permit needs.
3. Never store Aadhaar numbers. Accept another ID, or a masked Aadhaar copy checked and not kept.
4. Never store card or bank details. Razorpay holds those.
5. Delete once the reason has passed: 30 days after the trip ends.
6. No ID data in emails, WhatsApp messages, logs, URLs, exports or analytics.

## What to build
### A. Close today's gap (first, small)
- Encrypt `idNumber` with AES-256-GCM and a key held only in Vercel (`PII_KEY`), with a key version
  so it can be changed later. A database copy alone then reveals nothing.
- Send only the last 4 characters to the browser. Editing means typing the number again.
- Remove Aadhaar from the choices and delete stored Aadhaar numbers.
- Correct the privacy page.

### B. Collect from the guest
- A private per-booking link (same signing as review links, valid until the trip starts), sent by
  email. Also reachable from the booking in the account.
- One section per traveller: name as on passport, number, nationality, date of birth, expiry,
  and a photo of the data page. A tick box saying why we need it and when we delete it.
- Refuse a passport that expires within 6 months of the return date.
- Under-18s: the booking's adult gives consent for them.

### C. Store
- New table `TravellerDocument` (booking, traveller, type, encrypted fields, last 4, expiry,
  status, delete-after date). New tables only, as before.
- Scans go to a **private** Supabase Storage bucket, encrypted before upload.
  Only the server can read them. JPG, PNG or PDF, 5 MB at most, type checked from the file itself.

### D. Use in the CRM
- Booking drawer, "Documents": who has sent what (Missing, To check, Checked, Expiring).
- Numbers show as `••••1234`. "Reveal" and "Open scan" need a named permission, are limited to
  super admins and operations, and write one row to `DocumentAccessLog`: who, what, when.
- Ask again / remind, with a list of departures that still have missing documents.
- Sharing with an airline or hotel is a deliberate download, also logged.

### E. Delete and prove it
- The existing daily job removes numbers and scans past their date, and records that it did.
- A guest can delete theirs, and account deletion removes them.

## Before launch
- India's Digital Personal Data Protection Act applies: clear notice, consent, deletion on request
  and breach reporting. Have someone qualified check the wording and retention period.
- Turn on two-step sign-in for Supabase and Vercel. Keep a copy of `PII_KEY` somewhere safe:
  if it is lost, the stored numbers can't be recovered.
- Ask staff to stop collecting passport photos over WhatsApp once the link exists.

## Order
A, then B with C, then D, then E. E must ship before real passports are collected.

## To decide
1. Which trips need an ID, and which ID.
2. Who on the team may open a passport.
3. Whether 30 days after the trip is right, or a visa agent or auditor needs longer.

## Related ideas from your note (separate work)
Already here: leads, itineraries, invoices, payments, confirmation emails.
Not here: payment reminders on a schedule, vouchers, supplier costing and margins.
GDS access (Amadeus, Sabre, Galileo) isn't worth it for fixed group departures; revisit it only if
you start selling flights one by one.
