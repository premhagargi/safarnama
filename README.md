# ONEX DESTINY — Launch Campaign (Exclusive Preview)

> **Current Phase: Launch Campaign Announcement.**
> The main branch serves a single, exclusive, art-directed launch announcement homepage. Full catalogue pages, pricing grids, and booking systems are reserved for the subsequent launch phase. See [docs/LAUNCH_CAMPAIGN.md](docs/LAUNCH_CAMPAIGN.md).

### Quick Setup: Adding Real QR Code & Google Form
When your square QR code asset and Google Form are ready:
1. Save the square QR image in `public/` (e.g. `public/qr-priority.png`).
2. Open `src/lib/campaign.ts` and set:
   ```ts
   export const CAMPAIGN_CONFIG = {
     qrImageSrc: "/qr-priority.png",
     googleFormUrl: "https://forms.gle/your-form-id",
   };
   ```
3. Run `npm run build`. The QR frame will display the live code with full contrast, and the mobile direct link will activate.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # static site written to /out
npm start        # serves /out locally
```

Requires Node 20+ (22.18+ for `npm run og`). `/out` is plain HTML, CSS and JS. It can be hosted on any static host or CDN (Cloudflare Pages, Netlify, S3, or nginx on the planned VPS).

## Stack

| | |
|---|---|
| Framework | Next.js 16 (App Router), `output: "export"`, React 19, TypeScript |
| Styling | Tailwind CSS v4, design tokens in `src/app/globals.css` (`@theme`) |
| Fonts | Cormorant Garamond, Manrope, Geist Mono, self-hosted via Fontsource (no Google requests) |
| Art | Hand-drawn SVG line-art, generated in code (`src/art/scene.ts`), no image downloads |
| Share images | `npm run og` renders 1200×630 PNGs and app icons with Playwright |

The plan's stack named Next.js 15. This build uses Next.js 16 because 15 pulls in a PostCSS version with a published advisory. The API surface used here is the same.

## Project map

```
src/
  app/                    routes (one folder per URL)
  art/scene.ts            the "engraved night" illustration system
  components/
    art/ brand/ card/     Scene, Logo, Destination Card (flat + 3D)
    home/                 homepage sections
    trip/                 trip cards, detail page, itinerary, unlock, dates
    layout/               header, footer, page hero, preview banner
    forms/                PlaceholderForm (designed, never submits)
    seo/                  JSON-LD + breadcrumbs
    ui/                   primitives, icons, FAQ accordion
  data/                   ← ALL placeholder content lives here
  lib/                    site config, nav, SEO helpers, formatting
scripts/og.mts            share-image + icon generator
docs/                     design direction, implementation notes, master plan
```

## Replacing the placeholder trips

1. Edit `src/data/trips.ts` (and `destinations.ts`, `stories.ts`). The shape is defined in `src/data/types.ts` and mirrors plan §9 (Trip → Departure → Departure Origin).
2. Set `provisional: false` on each approved record. This removes its PLACEHOLDER marks and allows price offers in its structured data.
3. Run `npm run og` to regenerate the share images, then `npm run build`.

Pages, filters, the sitemap, the "Trips from your city" pages and the structured data all update from the data. No page code needs to change.

## Launch switches (`src/lib/site.ts`)

| Switch | Now | At launch |
|---|---|---|
| `INDEXABLE` | `false`: robots.txt disallows all, every page is noindex | `true` once real trips are in |
| `PREVIEW_NOTICE` | `true`: slim "preview" strip on every page | `false` |
| `SITE.url` | `https://onexdestiny.com` | confirm the domain |
| `SITE.contact` | `null` | add WhatsApp / email |

Further reading: `docs/DESIGN_DIRECTION.md` (the visual system) and `docs/IMPLEMENTATION.md` (page inventory, backend hand-off and QA results).
