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

    npm run typecheck && npm run lint && npm test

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
