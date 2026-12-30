# TCS on trips abroad: what to build once a CA confirms

Status, 30 Dec 2026: **not collected**. The CRM's setup card shows this as open.

Selling an overseas tour package makes One X Destiny a seller that must collect TCS
(section 206C(1G)) from the buyer on top of the price, deposit it, and file quarterly
returns so the buyer sees the credit in their Form 26AS.

## What the CA needs to confirm first

1. **The rate.** Business Today reported a flat 2% with no threshold from 1 April 2026
   (link in the end-to-end review). Thomas Cook's TCS page still shows the older 5% and 20%.
2. **What it is charged on:** the GST-inclusive price, or the price before GST.
3. **Refunds:** whether TCS collected is refunded on cancellation or adjusted in the
   quarterly return, and how a credit note is issued.
4. **Registration:** a TAN for the company, and who files Form 27EQ each quarter.

## What changes in the code then (about a day's work)

- `src/lib/tcs.ts`: the rate and base from settings (`TCS_ENABLED`, `TCS_RATE_PERCENT`),
  trips abroad only (`isAbroadDestination` in `src/lib/trip-rules.ts`).
- Checkout (`BookingFlow`): a PAN field for the lead guest on trips abroad, checked for
  format; the TCS line and "Total payable incl. TCS" in the summary.
- Bookings API: the TCS amount stored with the booking and added to what is paid. PAN
  stored encrypted with `PII_KEY` (it is a government ID number), never in logs or exports.
- Invoices: TCS shown on its own line, outside the taxable value.
- Refunds and the finance register: TCS shown apart, following the CA's answer to point 3.
- Split bookings: TCS on each share, under the lead's PAN unless the CA says otherwise.

Until then the site says (terms, "Booking and payment") that any tax the law requires,
such as TCS on a trip abroad, is shown before the guest pays.
