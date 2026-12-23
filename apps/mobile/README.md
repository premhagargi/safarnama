# One X Destiny, the phone app

React Native with Expo (SDK 58), one codebase for iPhone and Android. It lives beside the site and shares its rules, so a
date, a price or a refund can't say one thing here and another there.

## Run it

    cd apps/mobile
    npm install
    npx expo start

`EXPO_PUBLIC_SITE_URL` is the site it talks to (see `.env.example`). The site has to be new enough to have
`/api/catalogue`.

## Check it

    npm run check

## Shared with the site

`@/…` is the site's `src/`. Only files with no React, Next or database in them may be used from there: leave days,
cancellation rules, icon paths and types. `metro.config.js` lets the app read them. The trips themselves come over
`/api/catalogue`, so a changed date reaches guests without an app release.

## Where things are

- `src/app` screens, one file a route
- `src/features` the parts of those screens
- `src/morph` what makes the photo, name, dates and price travel between screens
- `src/ui` buttons, text, sheets, icons, loading and error states
- `src/lib` the API, saved trips, prices, dates, haptics
- `src/theme` colours, type, spacing and springs

A push that only touches `apps/` doesn't rebuild the site (`scripts/vercel-ignore.sh`).

## Put a test version on a phone

The site has to be live with the changes on the `app-server` branch, and both files in `docs/db/2026-12-24-*.sql` run once in
Supabase, app sessions first. Then:

    cd apps/mobile
    npm install
    npx eas-cli@latest login
    npx eas-cli@latest init
    npx eas-cli@latest build --platform android --profile preview

`init` links this folder to a project in the Expo account and writes its id into `app.json`; commit that. The build ends with a
link to open on the phone. Android needs no Play Store account. An iPhone build needs a paid Apple Developer account and
`npx eas-cli@latest device:create` first.

## Notifications

What they say is in one file on the site's side, `src/lib/push/words.ts`. Which exist and when they may arrive is in
`src/lib/push/rules.ts`. The evening reminders of a trip are kept on the phone (`src/features/notify/evenings.ts`).
To reach a real phone they need a Firebase project (its `google-services.json` in this folder, named under `android` in
`app.json`, and its service account key given to Expo) and, for iPhone, the key Expo makes with a paid Apple account.
