# Design direction — "Engraved Night"

ONEX looks and reads like a well-made object: an engraved travel card, a timetable and a field notebook at once. It does not look like a booking engine. The look is built from the master plan §6 tokens and a few decisions made for this build.

## The idea in one line

**Night for desire, Paper for decisions, one champagne hairline to tie them together.**

## What borrowed, what refused

| Reference | Taken | Left behind |
|---|---|---|
| CRED / NeoPOP | One deliberate geometric rule applied everywhere; editorial control of every image; a system you can recognise without the logo | Neo-pop colour, 3D buttons, gamified rewards |
| Premium print (cards, timetables, maps) | Hairline rules, mono metadata, dimension lines, foil as an accent only | Ornament, gold-on-black everywhere |
| Editorial magazines | Big display serif, drop caps, numbered sections | Endless scroll of photos |
| Generic SaaS / AI templates | — | Gradient hero blobs, glass cards, rounded rectangles, icon-and-three-columns grids |

## System

- **Type.** Cormorant Garamond for display, set large with italic champagne accents ("Places worth *keeping.*"). Manrope for everything functional. Geist Mono for metadata: coordinates, destination numbers, times, labels. Mono is what makes ONEX feel like a timetable.
- **Colour.** Obsidian `#0B0A08` and ivory `#E8E0D2` on Night surfaces; paper `#F4EFE6` and ink `#16140F` on Paper surfaces. Champagne `#C7A86B` (deep brass `#8A6D33` on paper) only for hairlines, numbers and small marks: never a button fill, never body text. Each destination has an environmental accent (Hyderabad midnight, Hampi terracotta, Coorg forest…), used only inside its art.
- **The Meridian.** A 1px champagne hairline that carries mono metadata (`DESTINATION 007 · 17.3616° N 78.4747° E`). It opens sections, crosses the card, labels the footer and becomes the vertical line of the itinerary. It is the signature.
- **Frames.** Square corners plus a 1px inset hairline 6px inside the edge (`.frame`). Chips are the only rounded element.
- **Spacing.** 4px base; 20/32/56px page gutters; sections at 72px (mobile) and 120px (desktop); content measure capped at ~62ch.
- **Motion.** One-time reveals only: images open from the bottom, headings rise, the route draws itself. The hero card idles and tilts toward the pointer. Everything collapses to a short fade under `prefers-reduced-motion`. No animation library is used.

## Art: why illustrations instead of stock photos

The plan forbids passing off AI or stock images as the real hotel, meal or experience (plan §7, tier R). Until real photography is commissioned, every destination gets one **engraved-night scene** drawn in code (`src/art/scene.ts`):

> a deep environmental ground → a faint graticule (the Meridian as a map grid) → topographic contour hairlines → a low moon → the landmark drawn in champagne line-art over a solid silhouette → film grain and vignette.

There are seven landmarks: the Charminar, Hampi's boulders and stone chariot, the Yana towers and Gokarna headland, a shuttered Puducherry facade with bougainvillea, Coorg's estate hills and a coffee branch, Kabini's drowned trees and a coracle, and an Alappuzha kettuvallam with palms. Because the scenes are code, they are crisp at any size, weigh nothing over the network and stay consistent. The same function renders the page art, the cards and the share images.

When photography arrives, it replaces the art in stay, food and Experience slots. The scenes remain as card art and section texture.

## The hero object

The homepage leads with the **Destination Card in 3D**, not a stock landscape. The card is the thing every trip ends with, so the first screen shows the promise. It is CSS 3D: two faces, a foil sheen that follows the pointer, and a tap to turn it over. It needs no WebGL and adds almost no weight.

## Section rationale (homepage)

| Section | Why it looks the way it does |
|---|---|
| Hero | Typography, then the card object, then a live "next from your city" line. The answer to "what is this and what leaves soon" fits on one screen. |
| Two doors | The two things ONEX sells, side by side as tall panels. Not a feature grid. |
| Travel · Collect · Belong | A ledger of three rows, each anchored to an object: a route, cards, a member number. |
| Leaving soon | A scroll-snap rail filtered by the visitor's city. |
| The Experience | An editorial spread: named, timed moments instead of a list of sights. |
| The card you keep | A technical drawing with dimension lines and numbered callouts. |
| What you won't see | The honesty rules as a two-column ledger. This replaces fake testimonials before the first departure. |
| Stories / Community / First word | Magazine layout, two quiet doors (Scouts, Partners), and a short, honest form. |
