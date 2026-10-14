# Implementation notes — static frontend, 14 Oct 2026

What was built, what is placeholder, what waits for the backend, and how it was tested.

## 1. Page inventory

Navigation: **desktop** has a slim Night header with five primary links (active link gets a champagne underline), the origin chip, and a "Get first word" button. **Mobile** has the logo and a menu button that opens a full-height Night panel with numbered serif links, the origin picker, secondary links and a CTA. Escape closes the panel and focus is trapped inside it. The **footer** links every section, all five "Trips from your city" pages and every policy.

| Route | Purpose / user intent | Content hierarchy | Responsive behaviour | Interactions (all frontend-only) |
|---|---|---|---|---|
| `/` | "What is ONEX and what leaves from my city?" | Hero (H1, card object, next departure) → Tours/Vacations doors → Travel·Collect·Belong → Leaving soon → The Experience → The card → Honesty rules → Stories → Scouts/Partners → Get first word | Card drops below the headline on mobile; doors stack; rail shows 1 card + peek on mobile, 4 on desktop | Origin picker re-filters the hero line, doors and rail; 3D card tilt + flip; scroll reveals |
| `/tours/`, `/vacations/` | Browse and compare | Opener with art → filter bar → result count → card grid | 1 / 2 / 3 columns; chips wrap | Filter by origin, month; empty state with "Clear filters" |
| `/tours/[slug]/`, `/vacations/[slug]/` | Decide whether to go | Hero (facts, price from) → in-page nav → overview & why → Experiences → **unlock panel** → itinerary → route sketch → stay & food → included → dates & prices → card preview → reviews (empty state) → tools → FAQ → end CTA → related | Sticky booking panel on desktop; sticky action bar (price · date · seats · "See dates") on mobile; tables scroll inside their frame | Public/unlocked split (see §3); origin chips switch the transit leg; working **.ics** download for the next date |
| `/destinations/` | See every place, by number | "Atlas" index: art, number, city, coordinates, trip count | Rows compress to thumbnail + text on mobile | Whole row is a link |
| `/destinations/[city]/` | Everything going to one place | Opener with art + overview → trips → stories | Grid 1–3 columns | — |
| `/from/[city]/` (5 pages) | Long-tail SEO: "weekend trips from Hubballi" | Trips with transit from that city → own-way Vacations → FAQ (pickup points derived from data) → Get first word if empty | Same grid | Links to the other four cities |
| `/stories/`, `/stories/[slug]/` | Read, then find the trip | Lead story + grid; article with drop cap, pull quotes, sticky trip card | Trip card moves below the article on mobile | — |
| `/about/` | How ONEX works; what this preview is | Six steps → the Host → card spec sheet → honesty rules → the Club, later → "About this preview" | — | Anchors `#the-card`, `#this-preview` |
| `/help/` | Answers before asking | Topic index → grouped FAQs → contact | Topic index becomes a scrolling chip row on mobile | Native `<details>` accordions |
| `/scouts/` | Recruit college Scouts | How it works → rules → points table (marked *Proposal*) → example leaderboard → apply form | — | Form shown, submit disabled |
| `/partners/` | Recruit hotels, food and experience partners | Categories → process → promises → sign-up form | — | Form shown, submit disabled |
| `/policies/cancellation/`, `/privacy/`, `/terms/` | Policy structure | Each is marked **Draft — not in force**; terms not yet decided read "To be confirmed" | — | — |
| 404 | Recover | "This page didn't make the cut." → Tours / Home | — | — |

## 2. Placeholder content

| What | Where | Marked on site |
|---|---|---|
| 4 Tours, 3 Vacations: itineraries, stays, prices, dates, seats | `src/data/trips.ts` | PLACEHOLDER tags next to prices and dates; "Placeholder:" prefix on property names; "Sample data" on the dates table |
| 7 destinations (coordinates are real) | `src/data/destinations.ts` | via the preview banner |
| 3 stories | `src/data/stories.ts` | "Sample story" tag |
| Scout points values | `src/app/scouts/page.tsx` | "Proposal" tag |
| Policy text | `src/app/policies`, `privacy`, `terms` | "Draft — not in force" |

The trips follow the plan's working assumptions: Hyderabad launches first from Bengaluru, Tour prices fall in the ~₹12–22k hypothesis, and Vacations may run without transit ("make your own way"). None of these trips or prices are stakeholder-approved.

## 3. Deferred backend features

Nothing below is simulated. Each feature shows its designed UI with a disabled action and a visible note.

| Feature | Static build | Backend hand-off (plan §9) |
|---|---|---|
| **Details unlock** | Form shown with submit disabled. A separate, clearly labelled **"Preview the unlocked page"** link shows reviewers the unlocked layout without collecting anything. The server HTML holds only the public half, which is exactly what Google sees in production. | `POST /api/leads/unlock` → Lead + signed `onex_lead` cookie → server renders the unlocked half. Swap `UnlockProvider` state for the cookie check. |
| Get first word / waitlist | Disabled submit | `POST /api/leads/first-word`, `/api/leads/waitlist` |
| Booking + payment | "Booking opens at launch" (disabled) | Holds, travellers, Razorpay order + webhook verification |
| Live seats | Static sample numbers | `GET /api/availability/:departureOriginId`, uncached |
| Origin default | Bengaluru, remembered in localStorage | Cloudflare geolocation header |
| Brochure PDF, "Send to my WhatsApp" | Disabled, tagged "At launch" | PDF render + WhatsApp Cloud API |
| Scout apply / partner apply | Disabled submit | `POST /api/scouts/...`, `/api/partners/apply` |
| Scout links `/r/[code]`, `/verify/[id]`, Member home, Scout dashboard, admin, Host view | Not built (need auth/data) | Plan §5A, §8 |

## 4. SEO

- **Per page:** unique `<title>` (≤ ~65 characters with the brand suffix), meta description written in search language, canonical URL, `hreflang en-IN`, Open Graph + Twitter card with a 1200×630 image made for that page (23 images in `public/og/`), exactly one H1, and a visible breadcrumb.
- **Structured data:** `TravelAgency` + `WebSite` sitewide; `TouristTrip` with day-title itinerary on trip pages; `BreadcrumbList`; `ItemList` on indexes; `TouristDestination` with geo coordinates; `Article` on stories; `FAQPage` on Help and city pages. **Price offers are emitted only when a trip is non-provisional**, so placeholder prices can't reach Google. Unlocked details never appear in structured data.
- **Gating:** server HTML contains only the public half, with no user-agent switching (plan §11).
- **Long tail:** five `/from/[city]/` landing pages generated from data, plus destination pages and stories, all cross-linked.
- **Crawl controls:** `sitemap.xml` lists all 34 public URLs. While `INDEXABLE = false`, `robots.txt` disallows everything and every page is `noindex, nofollow`. Setting it to `true` was tested: robots switches to allow + sitemap, and pages to `index, follow`.
- **Performance:** fully static HTML; art is inline SVG (no image requests); fonts are self-hosted and split by `unicode-range` (only Latin downloads); about 190 KB of gzipped JS for the shared Next/React runtime plus small client components.

## 5. QA results

Run against the production build (`/out`) in headless Chromium:

- **Build:** `next build` passes TypeScript and generates all 39 outputs (36 pages + sitemap, robots, manifest).
- **Every route × 5 widths** (360, 390, 768, 1024, 1440): no horizontal overflow, no console errors, no failed requests. Fixed along the way: a phone breakpoint that triggered tablet layouts, grid columns growing to fit scrollable tables, a mobile menu collapsed by the header's backdrop blur, and a transit label overflowing in the unlocked view.
- **SEO audit script:** every page has a title, description, canonical, existing OG image, exactly one H1 and valid JSON-LD; no duplicate titles.
- **Interactions (scripted):** trip filters (origin, month) update results and count; card flip; origin picker updates the hero line and persists; unlock preview; origin chips switch the transit leg; the .ics download; mobile menu open, Escape-to-close with focus returned, and close on navigation.

**Not verified here:** Safari/iOS and Firefox rendering, real-device touch behaviour, a screen-reader pass (semantic HTML, focus states and ARIA are in place but untested with VoiceOver/TalkBack), and Lighthouse scores. Run these before launch.

## 6. Still to decide (from the plan)

The plan's open decisions (Tour/Vacation definitions, online payment for Vacations, using the words "Tours" and "Vacations", OTP timing, Edits reusing the unlock) are built to the recommended answers. Also needed: the real package list, commissioned photography for stays, food and Experiences, contact channels, the domain, and the legal text.
