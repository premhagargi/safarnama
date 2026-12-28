# Passport details: how we hold them

Last reviewed 23 Dec 2026. Not legal advice: have someone qualified check the wording and
retention periods before real passports are collected at scale.

## What others do (looked up 23 Dec 2026)
- **MakeMyTrip** keeps saved travellers in the account, which the guest can read, correct and
  delete there. It says it won't share passport, PAN or Aadhaar details without consent unless the
  law asks, and keeps data "as long as reasonably necessary". Withdrawing consent is by email only,
  and may cancel a booking. (Its policy, as reported by Zoutons, Dec 2026.)
- **Thomas Cook India** collects passport copies for visa and forex services, names encryption and
  pseudonymisation as safeguards, shares with airlines and hotels, and keeps data only as long as
  needed. Questions go to a data protection contact. (thomascook.in privacy policy.)
- **Airlines and e-visa forms** for our destinations ask for the same fields: name as printed,
  number, nationality, sex, date of birth, issue and expiry dates, sometimes place of issue.

## What India's law asks (DPDP Act 2023, DPDP Rules notified Nov 2025)
Most duties apply 18 months after the Rules were notified (around May 2027). We build to them now.
- **Notice and consent** in plain words, for a stated purpose, as easy to withdraw as to give.
- **Use only for that purpose** and delete when it's served.
- **Reasonable security**: encryption or masking, access control, and logs of access kept for a year.
- **Breach**: tell each affected person without delay, and the Data Protection Board within 72 hours.
- **Children**: a parent or guardian consents for anyone under 18.
- **Rights**: see, correct and delete their data, and a named contact for complaints.

## Our rules
1. **Two separate stores.**
   - *Saved passport* (Account > Passports): the guest's own, to fill trip documents. No picture is kept: a
     scan is read inside the guest's browser and only the checked details are saved.
   - *Trip document* (per booking, from the private link): details plus a photo of the page,
     for the team to arrange that trip.
2. **Encrypted.** Every detail is sealed with AES-256-GCM and `PII_KEY` (held only in Vercel),
   bound to its owner, so a row moved elsewhere won't open. Only the last 4 characters and the
   expiry date are readable, for lists and clean-up.
3. **Masked by default.** The browser gets the number only as `••••1234`. A guest sees their own
   full number after an emailed code, and it hides again after 30 seconds.
4. **The team never sees saved passports.** They see only what a guest sends for a booking. Every
   "Show details", "Open scan", check, send-back, request and deletion is written to
   `DocumentAccessLog` and shown in the booking drawer.
5. **Deleted on time.** Saved: when the guest deletes it, when it expires, or after 365 days
   without use. Trip documents: 30 days after the trip, or when the booking is cancelled.
   Account deletion removes both. The daily job does the clean-up.
6. **No Aadhaar numbers**, no card or bank numbers, and no ID data in emails, WhatsApp, logs,
   URLs or analytics. Errors log only their type.
7. **Consent recorded** with its date on every save; deleting is the withdrawal, one tap away.
8. **Download** gives saved passports by their last 4 characters and expiry only.

## Visas
Visa photos and visa files follow the same rules as trip documents: encrypted, logged on
every open, deleted 30 days after the trip. Details in `docs/VISAS.md`.

## Checks we run
- Indian passport numbers: 1 letter (not Q or X), then 7 digits, the first not 0; or 2 letters, then 6 or 7 digits.
- Expiry after issue, at most 10 years later, and not already passed. "Renew soon" under 6 months.
- Trip documents for trips abroad need a passport valid 6 months past the return date.

## To switch it on
1. Run `docs/db/2026-12-23-add-saved-passports.sql` in the Supabase SQL editor (and the two
   Dec 17 files, if not done yet). Not `prisma db push`.
2. Set `PII_KEY` in Vercel (`openssl rand -base64 32`) and keep a copy somewhere safe: without
   it, stored passports can never be read again.
3. Set `CRON_SECRET` so the daily clean-up runs.
4. For visas, run `docs/db/2026-12-23-add-visas.sql` too.

Without 1 and 2 the Passports page says it isn't open yet, and nothing is stored.

## Sources
- https://www.india-briefing.com/news/dpdp-rules-2025-india-data-protection-law-compliance-40769.html/
- https://zoutons.com/news/makemytrip-privacy-policy-2026
- https://www.thomascook.in/privacy-policy
