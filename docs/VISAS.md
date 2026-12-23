# Visas for Indian passports

Checked on 23 Dec 2026. Visa rules change, so the rules live in one file,
`src/lib/visas/rules.ts`, with a `CHECKED_ON` date that guests see. Re-check
the official sites below before each season and update that file.

## Who does what

| Trip | Visa for Indian passports | Who applies | What the guest uploads |
|---|---|---|---|
| Thailand | None. 30 days visa-free. Thailand Digital Arrival Card in the 3 days before landing. | Nobody | Nothing (reminder only) |
| Malaysia, trips until 31 Dec 2026 | None. 30 days visa-free. Malaysia Digital Arrival Card. | Nobody | Nothing |
| Malaysia, trips from 1 Jan 2027 | eVISA (MyVISA) before travel, plus the arrival card. | Guest | The approved eVISA, which we check |
| Vietnam | e-visa on evisa.gov.vn, about 3 working days. | Guest | The approved e-visa, which we check |
| Singapore | Visa through an authorised agent, 1 to 3 working days. SG Arrival Card. | We apply | A passport-size photo (JPG or PNG) |
| Dubai | UAE tourist visa before travel. | We apply | A passport-size photo (JPG or PNG) |

"We apply" on Singapore and Dubai, and "guest applies" on Vietnam and Malaysia 2027,
are business choices, not law. Change `route` in `rules.ts` to switch.

## How it works
- The booking's passport page (the emailed link) shows the country's rule in plain words,
  with numbered steps, a done-by date and the official links.
- Under each traveller's passport, the guest uploads the photo (we apply) or the
  approved visa (guest applies). A consent box is required.
- In the CRM booking drawer, under Passports and visas, the team sees the rule and,
  for each traveller, the visa status. Actions: Open photo, Mark applied, Upload approved
  visa (with valid-until), Open visa, Looks right, Send back with a note.
- When the team uploads an approved visa, the guest downloads it from the same page.
- A traveller counts as ready when the passport is checked and the visa is approved.

## Data protection (same rules as passports, see PASSPORT_DATA.md)
- Photos and visa files are encrypted with `PII_KEY` (AES-256-GCM), bound to the
  booking, traveller and kind.
- Every file opened and every status change is written to `DocumentAccessLog`.
- Files are deleted 30 days after the trip, or as soon as the booking is cancelled.
  The daily job does it and logs `VISA_PURGE`. Account deletion removes them too.
- The send-back note is shown to the guest, so the team writes no ID numbers in it.

## To switch it on
Run `docs/db/2026-12-23-add-visas.sql` in the Supabase SQL editor. Until then, visa
uploads don't appear and the CRM says the visa tables are missing. Nothing else changes.

## Official sites
- Thailand Digital Arrival Card: https://tdac.immigration.go.th
- Malaysia Digital Arrival Card: https://imigresen-online.imi.gov.my/mdac/main
- Malaysia eVISA: https://malaysiavisa.imi.gov.my
- Singapore ICA: https://www.ica.gov.sg and SG Arrival Card: https://eservices.ica.gov.sg/sgarrivalcard
- Vietnam e-visa: https://evisa.gov.vn
- GDRFA Dubai: https://www.gdrfad.gov.ae

## Secondary sources read on 23 Dec 2026
- https://en.wikipedia.org/wiki/Visa_requirements_for_Indian_citizens
- https://blog.wego.com (Malaysia visa-free ending 31 Dec 2026)
- https://voyfaro.com, https://myquicktrippers.com, https://vismora.com, https://hiddenroutes.in
