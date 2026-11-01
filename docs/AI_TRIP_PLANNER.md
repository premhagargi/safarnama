# ONEX AI Trip Planner — Enhancement Roadmap

**Project:** ONE-X-DESTINY / safarnama  
**Date:** November 2026  
**Status:** v3 shipped — multi-turn + streaming next

---

## Current State (v3)

| Capability | Status |
|---|---|
| Groq `llama-3.3-70b-versatile` backend | ✅ |
| Full ONEX catalogue in system prompt | ✅ |
| Structured JSON card output (image, coords, tags, price) | ✅ |
| Leaflet map with destination markers | ✅ |
| Where / When / Who / Budget context chips | ✅ |
| Detail panel (photo, Save, Add to trip, tabs) | ✅ |
| Page-aware open (destination/trip page pre-fills Where) | ✅ |
| Rate limiting (12 req / 10 min per IP) | ✅ |
| Prompt injection filter | ✅ |
| Slug validation (no hallucinated trips) | ✅ |
| Deterministic fallback (no API key) | ✅ |
| Multi-turn memory | ❌ |
| Streaming responses | ❌ |
| Saved trips persisted | ❌ |
| AI asks clarifying questions | ❌ |

---

## Tier 1 — Quick Wins (1–2 days)

### 1. Multi-turn Conversation Memory
**Impact: HIGH. Biggest UX gap right now.**

Pass full message history to Groq instead of just the latest message. Currently every message is stateless — the AI doesn't remember "you asked for something peaceful" from two messages ago.

**What changes:**
- `PlannerPane.tsx` — accumulate `{ role, content }` history array
- `POST /api/plan` — accept `history?: { role: string; content: string }[]`
- Route — pass history as Groq `messages` array before the new user message

**Result:** "Make it cheaper" / "How about longer?" / "Any with a beach?" all work as follow-ups.

---

### 2. AI Asks Clarifying Questions
**Impact: HIGH. Makes it feel like a consultant, not a search box.**

When query is vague ("I want something nice"), the AI should ask one targeted question instead of guessing.

**What changes:**
- System prompt: add instruction — if query is vague, return `cards: []` and a question as the message
- `PlannerPane.tsx` — detect empty cards + question, render as a prompt bubble with 2–3 quick-reply buttons

**Example:**
> User: "I want something nice"  
> AI: "Are you thinking mountains, desert, or somewhere off the beaten path?"  
> [Mountains] [Desert] [Surprise me]

---

### 3. Persist Saved Trips in localStorage
**Impact: MEDIUM. Saves frustration on page refresh.**

Saved cards (`saved` state in PlannerPane) currently reset on every page load.

**What changes:**
- `PlannerPane.tsx` — `useEffect` to read/write `localStorage.getItem("onex-saved")` on mount and on every save toggle
- Wrap in try/catch (SSR safe)

---

### 4. Enquiry Pre-fill from Planner
**Impact: HIGH for conversion.**

"Create trip (3)" button currently links to `/enquire/`. It should carry the full conversation context — saved cards, chat summary, context chips — into the enquiry form so the team knows exactly what the user wants without them repeating themselves.

**What changes:**
- Encode saved slugs + context as URL params: `/enquire/?trips=spiti-winter,kutch-rann&who=couple&budget=medium`
- `EnquiryForm.tsx` — read and pre-fill from params

---

## Tier 2 — Meaningful Upgrade (1 week)

### 5. Streaming Responses
**Impact: MEDIUM. Feels alive, reduces perceived latency.**

Use Groq's streaming API + Next.js `StreamingTextResponse`. Text appears word-by-word while cards load after.

**What changes:**
- `POST /api/plan` → switch to `stream: true`, return `ReadableStream`
- `PlannerPane.tsx` — consume stream, append tokens to current AI message in state
- Cards arrive in a final JSON chunk after the stream ends

---

### 6. Voice Input
**Impact: HIGH on mobile.**

Single line addition. Native browser speech-to-text, no API needed.

**What changes:**
- `PlannerPane.tsx` input bar — add mic button, wire to `webkitSpeechRecognition` / `SpeechRecognition`
- On transcript, set input value and auto-send

---

### 7. "You Might Also Like" Cross-sell
**Impact: MEDIUM for discovery.**

After showing Spiti results, the AI suggests a contrasting destination ("If you liked the remoteness of Spiti, Meghalaya is its green opposite").

**What changes:**
- System prompt — add instruction to include one contrast suggestion in the message field when returning ≥2 cards
- No UI changes needed

---

### 8. Seasonal Intelligence
**Impact: HIGH for trust.**

The AI should warn when a destination is out of season for the requested time.

**What changes:**
- Add `bestMonths: string[]` to destination data schema
- Inject into catalogue context
- System prompt — instruct to flag season mismatch with a note in the card subtitle

---

## Tier 3 — Competitive Moat (1–2 months)

### 9. User Account Memory
Saved trips sync to user account, not just localStorage. AI remembers past conversations.

> "Last time you looked at Spiti but said budget was tight — we now have a 6-day option from ₹32,000."

**Stack:** Extend existing Prisma schema — `PlannerSession`, `SavedTrip` tables. Auth already exists via Prisma.

---

### 10. WhatsApp Handoff
At end of planner conversation, offer "Continue on WhatsApp". Opens WA with a pre-written message containing the full trip shortlist + context, addressed to the ONEX team number.

**What changes:**
- "Send to WhatsApp" button generates `https://wa.me/91XXXXXXXXXX?text=...` with encoded summary
- Zero backend needed

---

### 11. Itinerary Builder Mode
AI assembles a rough day-by-day plan from real trip itinerary data.

> "Day 1: Arrive Chandigarh, transfer to Shimla (6h). Day 2: Shimla → Sangla..."

**Stack:** Expose `itinerary` array from trip data into system prompt. Add `mode: "itinerary"` to API request.

---

### 12. Trip Comparison
Side-by-side compare two saved trips — days, price, pace, stay type, best season.

**What changes:**
- "Compare" button appears when 2+ trips saved
- New `PlannerCompare` panel renders a table diff

---

## Suggested Build Order

```
Week 1:  Multi-turn memory (#1) → AI clarifying questions (#2) → localStorage persist (#3)
Week 2:  Enquiry pre-fill (#4) → Seasonal intelligence (#8) → Voice input (#6)
Week 3:  Streaming (#5) → Cross-sell suggestion (#7)
Month 2: WhatsApp handoff (#10) → User accounts (#9)
Month 3: Itinerary builder (#11) → Trip comparison (#12)
```

---

## Notes

- All Tier 1 items are self-contained — no schema changes, no new dependencies
- Multi-turn memory (#1) is the single highest-leverage change; do it first
- Streaming (#5) requires switching Groq call from `fetch → json` to `fetch → ReadableStream` — test on staging first, the JSON schema output format behaves differently in stream mode
- WhatsApp handoff (#10) costs zero and converts better than most paid CRM integrations at this stage