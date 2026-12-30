# Emergency plan

What the team and hosts do when something goes wrong on a trip. Written 30 Dec 2026 from how
established operators run it (a named person on the ground, a back-up line at the office, a
team that speaks to families) and what the site and CRM now give you. Read it with every new
host, and check the phone numbers at the start of each season.

## Before every departure

1. **Name the host** in CRM > Departures > the date: name, phone, and a briefing (meeting point,
   guests to look out for, anything a supplier told you).
2. **Send the host their link** with "Copy host link". It opens the travellers, ages, rooms,
   each booking's phone and emergency contact, and the local emergency numbers, on their phone,
   with no sign-in. Send it to the host's own number only. If it goes anywhere else, press
   "Replace link" and the old one stops opening.
3. **Check every booking has an emergency contact.** The manifest download shows the gaps.
4. **Trips abroad:** confirm each traveller's passport is in (Documents), and their insurance
   policy number once insurance is a rule (Prem's decision, open).
5. **Office line:** someone answers the public number (NEXT_PUBLIC_SUPPORT_PHONE) at all hours
   while a group is out. Guests see it on their trip page as the number to call if they can't
   reach the host.

Guests see "In an emergency" on their trip page from two weeks before the trip until it ends:
the host's number, ours, and the local numbers (`src/data/emergency.ts`).

## On the trip: the order of calls

| Who | When |
| --- | --- |
| Local emergency number | Anyone hurt, missing, or in danger. Always first. |
| Host | Stays with the guest; the rest of the group goes on with a second person if there is one. |
| Office | The host calls once the guest is safe. The office takes over everything else. |
| Emergency contact | The office calls, not the host, so the family hears it once, clearly. |
| Insurer and embassy | The office, for trips abroad. |

Local numbers we show: India 112. Thailand tourist police 1155, police 191, ambulance 1669.
UAE police 999, ambulance 998, fire 997. Malaysia 999. Singapore police 999, ambulance and fire
995. Vietnam police 113, ambulance 115, fire 114.

## Kinds of emergency

- **Illness or injury.** Host takes the guest to the nearest proper hospital, keeps receipts and
  the doctor's notes, and writes down times. Office calls the emergency contact and, abroad, the
  insurer before any big bill if it can.
- **Missing traveller.** Host checks the last place and time they were seen, calls their phone,
  asks the group, and calls the police after an hour (sooner for a child, or after dark).
  Office calls the emergency contact.
- **Lost passport abroad.** Police report first, then the Indian embassy or consulate for an
  emergency certificate. Office moves the guest's onward plans.
- **Weather, strikes, closures, unrest.** Host keeps the group together and safe; office decides
  whether the day changes or the trip ends early, and tells every guest and family the same thing.
- **A supplier lets you down** (coach no-show, hotel overbooked). Host calls the supplier from
  CRM > Suppliers; office finds a replacement and records the cost on the departure.

## After

- Write what happened, in order, with times, within 24 hours. Keep receipts.
- Put it on the guest's support ticket so the whole team sees it.
- Refunds and claims follow the cancellation policy. Anything outside it is Prem's call.
- If the plan didn't work, change this page.
