# Passports, visas and booking emails: gap review (23 Dec 2026)

Compared what the live site and CRM do with how tour operators and visa
services handle the same steps, and with the rules that apply. "Confirmed"
means seen in our code or on the live site; "inferred" means not checked.

## Fixed on 23 Dec
- Booking confirmation email (there was none): guest gets trip, dates, booking
  number, travellers, amount and the next step (passports link). Team alert too.
- Sent-back email: the guest is told what to fix when a passport, ID or visa is
  sent back. Visa-ready email when the team uploads an approved visa.
- CRM refund or cancellation email to the guest (there was none). Guest
  self-cancel no longer waits on the mailbox and alerts the team.
- Team alert when a booking's documents are all in.
- Email log with send-once and daily retry (needs docs/db/2026-12-23-add-email-log.sql).
- Newsletters can send through the SMTP mailbox (test inbox unless live; 300/day cap).
- Passports page: sign-in required, plain address, focused layout, photo guide,
  closes when all is in or 14 days after the last link.

## Fixed later on 23 Dec
- Name check: the CRM compares each passport name with the name typed at
  checkout and warns (different order, a missing middle name, or a different
  name). It never blocks the guest. The passport name isn't sent to the CRM
  list; only the result is.
- Emergency contact: asked at checkout (someone not on the trip), shown in the
  CRM booking and the guest's booking page. Dietary and medical needs are not
  collected: health details are sensitive data and need their own consent.
- Before-you-fly email: 3 days before a trip abroad, with the free official
  arrival card (TDAC, MDAC, SG Arrival Card, each "within 3 days before
  arrival" on its official page), visa and passport reminders, and anything
  still missing. Sent once; needs CRON_SECRET for the daily job.
- Visa dates: the CRM warns when a visa's valid-until date is before the trip's
  last day, both on the saved visa and while typing the date.

## Open, most important first
1. Visa refusal and visa fee terms. Legal and business, needs Prem and a lawyer.
   Our terms and cancellation policy say nothing about a refused visa or who pays
   the visa fee on Dubai and Singapore, where we apply (confirmed). Indian
   operators treat visa fees as non-refundable and travellers lose advance
   payments on refusal; Thomas Cook India and SOTC launched a visa-rejection
   cover with ICICI Lombard in April 2026 for exactly this.
   Source: https://www.freepressjournal.in/business/thomas-cook-india-launches-visa-rejection-cover-to-protect-travellers-from-financial-losses
2. Name on the passport vs the booking and flight tickets. Common practice.
   Airlines require the ticket name to match the passport (Air India's name
   format rules; G Adventures asks for the "full name as it appears on your
   passport" at booking). We take a free-text name at booking and the passport
   later, and nothing compares them (confirmed). A mismatch found at check-in
   can mean a re-issued ticket or a denied boarding.
   Sources: https://www.airindia.com/in/en/passenger-name-format.html,
   https://www.gadventures.com/faqs/booking-related/
3. Email is sent from a personal Gmail address. Practice, needs Prem.
   Works today (sign-in codes arrive), but Gmail allows about 500 recipients a
   day, and guests can't tell real mail from phishing. Veena World tells guests
   that only @veenaworld.com addresses are theirs. Suggest a domain mailbox
   (Google Workspace, or Resend on onexdestiny.com with SPF, DKIM and DMARC).
   Source: https://www.veenaworld.com/faq/visa
4. Sharing passports and photos with the visa partner. Legal, needs a lawyer.
   On Dubai and Singapore we pass passports and photos to an accredited agent
   (confirmed in our flow). Under the DPDP Act that partner is a processor: it
   needs a written contract, and the privacy notice should say who gets the data
   and that it leaves India.
5. DPDP duties outside the code. Legal.
   The Rules (notified 14 Nov 2025, phased over 18 months) ask for a named
   contact for data questions, answers to requests within 90 days, breach notice
   to people and the Board, and verifiable parental consent for children. Our
   privacy page's contact block depends on COMPANY_LEGAL_NAME and address being
   set in Vercel (confirmed); the document access log is kept forever, where a
   year is what the Rules ask for (confirmed). No written breach plan (inferred).
   Source: https://pib.gov.in/PressReleasePage.aspx?PRID=2190655
6. Before-you-fly reminder. Practice, small build.
   Thailand, Malaysia and Singapore want an arrival card filled in the 3 days
   before landing. We show it on the passports page but send no reminder
   (confirmed). Intrepid and G Adventures send final documents and a
   pre-departure checklist about two weeks before.
   Sources: https://www.intrepidtravel.com/en/pre-departure-travel-checklist,
   https://www.gadventures.com/faqs/booking-related/
7. Travel insurance. Business decision.
   G Adventures requires proof of medical insurance with USD 200,000 evacuation
   cover; our terms only recommend it (confirmed).
8. Emergency contact and medical or dietary needs aren't collected per traveller
   (confirmed). G Adventures collects both at booking. Small build.
9. Visa dates vs trip dates. Small build.
   The team records "valid until", but nothing warns if a visa ends before the
   return date (confirmed).
10. Settings only Prem can check: CRON_SECRET in Vercel (the daily job sends
    reminders, retries emails and deletes old passports), and the email log SQL.

## Couldn't check
- Whether the booking confirmation arrives live: the checkout's terms box is the
  guest's to tick, so a demo booking has to be made by Prem.
- Vercel settings and Supabase data beyond what the site shows.
