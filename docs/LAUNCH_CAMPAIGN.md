# ONEX DESTINY — Launch Announcement Campaign

## Overview

The main branch currently serves an **exclusive, single-page launch announcement homepage**.

This phase is designed to build anticipation, communicate exclusivity, and invite early visitors to join the **Inaugural Priority List** via a dedicated luxury QR-code invitation component.

---

## 1. Single-Page Scope

- **Public-facing surface:** Restricted strictly to the homepage (`/`).
- **No full catalogue or booking engine:** Packages, detailed dates, prices, booking holds, payments, user authentication, and backend accounts are omitted.
- **Minimal Campaign Header & Footer:**
  - `LaunchHeader`: Brand wordmark, `EXCLUSIVE ACCESS · COMING SOON` status badge, and smooth-scroll anchor to the QR invitation.
  - `LaunchFooter`: Brand wordmark, coordinates (`12.9716° N 77.5946° E`), campaign phase tag (`PHASE 01: PRIORITY ADMISSION`), and copyright.
- **Preserved Codebase:** All existing multi-page components, trip datasets, destination databases, and layout headers/footers (`SiteHeader`, `SiteFooter`) remain completely intact in `src/` for the subsequent full-website release.

---

## 2. Mandatory Campaign Messaging

All three core statements appear with prominent typographic hierarchy on the homepage:

1. **Primary Headline (Hero H1):**
   > “An exclusive experience is on the way.”

2. **Supporting Statement (Hero Lead Paragraph):**
   > “Sign up now for early-bird access to our exclusive experience.”

3. **Priority-List Message (Section H2):**
   > “Stay updated and join our priority list to claim exclusive early-bird access.”

---

## 3. How to Insert the Real QR Code Image and Google Form URL

The configuration is centralized in a single file: `src/lib/campaign.ts`.

### Step 1: Add the Square QR Code Image
1. Export your square (1:1) QR code as a PNG or WebP image (e.g. `qr-priority.png`).
2. Place the image file in the `public/` directory:
   ```
   public/qr-priority.png
   ```
3. Open `src/lib/campaign.ts` and set `qrImageSrc`:
   ```ts
   export const CAMPAIGN_CONFIG = {
     qrImageSrc: "/qr-priority.png",
     // ...
   };
   ```

> **Note on Quiet Zone & Sizing:** The `<QrInvitation />` component automatically provides a high-contrast `#FFFDF8` interior surface with padding that maintains the standard ISO/IEC 18004 quiet zone. Do not crop or recolor the code.

### Step 2: Add the Google Form URL
1. Copy the public URL of your Google Form (e.g. `https://forms.gle/xyz123abc`).
2. In `src/lib/campaign.ts`, set `googleFormUrl`:
   ```ts
   export const CAMPAIGN_CONFIG = {
     // ...
     googleFormUrl: "https://forms.gle/xyz123abc",
   };
   ```
3. Once set, the mobile direct action button in the QR card will automatically activate and link directly to the Google Form for visitors browsing from mobile phones who cannot scan their own screen.

---

## 4. Building and Testing

```bash
# Development server (Turbopack)
npm run dev

# Static HTML/CSS export to /out
npm run build

# Serve static export locally
npm start

# Automated verification across mobile (375px), tablet (768px), and desktop (1440px)
node scripts/test-launch.mjs
```
