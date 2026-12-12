# Phase 5: AI in the CRM (plan only)

**Status:** plan, nothing built. December 2026.
**Scope:** the admin CRM. The guest-facing trip planner has its own roadmap in `AI_TRIP_PLANNER.md`.

## The rule everything follows

AI in the CRM suggests; a person decides. It drafts, sorts and summarises. It never sends a message, changes a booking, moves money or edits a record by itself. Every suggestion shows up labelled as a draft, in the place the person would have typed anyway, and the existing buttons (with their idempotency keys and confirmations) do the real work.

Money stays out of reach entirely: no AI step can create a refund, record a payment, change an amount or pick a refund speed. It may explain what the refund policy works out to, using the same `refund-policy.ts` numbers the modal already shows.

## What to build, in order

| # | Feature | Where | Why it's first | Effort |
|---|---|---|---|---|
| 1 | Reply drafts | Support desk composer | Most staff time goes here; replies are short and checkable | 2 days |
| 2 | Triage on arrival | New tickets and enquiries | Sets category and priority, flags anything urgent (a trip within 72 hours, a payment problem) | 1 day |
| 3 | Customer brief | Customer profile, booking drawer | One paragraph: trips, open issues, money owed either way, what they asked for before | 1 day |
| 4 | Itinerary first draft | Itinerary builder, from an enquiry | Turns "6 days, Spiti, family of 4, July" into days built from our own catalogue | 3 days |
| 5 | Ask the CRM | Command palette (⌘K) | "unpaid Spiti bookings in July" becomes the existing Bookings filters | 2 days |
| 6 | Newsletter helper | Newsletter builder | Subject line options and a first draft of a block from a trip | 1 day |
| 7 | WhatsApp inbox triage | Later, once inbound messages are read | Sorts guest replies into "needs a person" and "thanks" | later |

### 1. Reply drafts
- A "Draft a reply" button in the ticket composer. It reads the ticket thread, the linked booking (status, dates, what was paid, any refund and its state) and our policies, and fills the composer.
- Staff edit and press Send as today. The draft never sends itself.
- The draft states facts only from the records it was given; anything it can't see, it leaves as a gap to fill (e.g. "[pickup time]") rather than guessing.

### 2. Triage
- Runs once when a ticket or enquiry is created, after the response, like the WhatsApp messages.
- Writes a suggested category, priority and a one-line summary into their own fields. Staff see "Suggested" until they accept or change it.
- Hard rules beat the model: a departure within 72 hours or a failed refund is always high priority, whatever the model says.

### 3. Customer brief
- Built from our own tables only, cached per customer, refreshed when a booking, ticket or refund changes.
- No guesses about the person (no "seems price-sensitive"), only what happened: trips, open issues, money owed.

### 4. Itinerary first draft
- Input: the enquiry's destination, dates, party size and budget. Output must validate against the existing `ItineraryPlanDay` shape and only use trips, stays and activities from our catalogue (same slug check the trip planner already does).
- Opens as a Draft itinerary; the guest link isn't made until staff press Send as today.

### 5. Ask the CRM
- The model only translates a question into the filters each list page already supports (status, dates, trip, search). The output is checked against the allowed enums with `pickEnum`, then the normal list API runs.
- It never writes SQL and never sees rows it wasn't asked about.

## How it's built

- **One small module**, `src/lib/ai/`, over fetch with no SDK, the same way Resend and WhatsApp are done. One function per feature, each with its own prompt file and an output schema checked before anything reaches the screen.
- **Provider:** nothing in the code calls an AI model today (`AI_TRIP_PLANNER.md` describes a Groq planner, but no Groq call is in `src/`). The module takes the provider and model from env, so we can start on a cheap model and move reply drafts to a stronger one without code changes elsewhere.
- **Switches:** `AI_CRM_ENABLED` turns the whole thing off; each feature also has its own flag. With no key, buttons are hidden, not broken.
- **Record of every run:** a new `AiRun` table (feature, prompt version, input size, time taken, whether staff used, edited or threw away the suggestion). This is how we'll know which features earn their place.
- **Limits:** per-admin rate limit, timeouts with a plain "Couldn't draft this, write it yourself" fallback, and the same loading-then-tick button states as the rest of the CRM.
- **Privacy:** send the model only the fields a feature needs. No card or bank details ever (we don't store them anyway). Guest phone numbers and emails are left out of prompts unless the draft needs them.
- **Testing:** a small fixed set of real-looking tickets and enquiries (made up, not real guests) with the answers we'd accept, run before every prompt change.

## What it needs from you, when we start
- Your pick of AI provider, and its key added in Vercel by you.
- `prisma db push` once for the `AiRun` table and the suggested-triage fields.
- 10 to 20 example replies your team considers good, to set the tone.
