# One X Destiny: hand-off for Claude

This file sits at the top of the repo on `main`. Open Claude Code in the repo and say "read CLAUDE_HANDOFF.md first", or paste it in.
It covers all three: the website, the guest app and the CRM app.
Written 28 December 2026. Check anything that may have moved since (branches, what is live) before relying on it.

There are no passwords, keys or tokens in this file. Never add any: the repo is public.

---

## 1. Who and what

- **Company:** One X Destiny, a travel company in India. Hosted small-group tours and stay-led vacations. Prices in rupees, Indian number and date formats.
- **Never call it "Safarnama"** in anything people see. The GitHub repo keeps that old name: `premhagargi/safarnama`.
- **Owner:** Prem, a full stack engineer. Direct, wants senior-level work, and wants to be told plainly when something is wrong.
- **One repo holds all of it.** The top-level `README.md` is from the launch page and out of date; go by this file.

| Product | Where | Branch | State |
|---|---|---|---|
| Guest website and all APIs (Next.js, Prisma, Supabase Postgres, Vercel) | `/src`, `/prisma` | `main` | Live at https://onexdestiny.vercel.app |
| CRM for the team (inside the same Next.js app, its own sign-in) | `/src/app/admin`, `/src/components/admin` | `main` | Live |
| Guest phone app (Expo, React Native) | `/apps/mobile` | `mobile-app` | Code finished, never yet run on a real phone |
| OXD Admin, the CRM as a phone app (Expo) | `/apps/admin` | `main` | Code finished, never yet run on a real phone |

## 2. Branches: read this before any git command

- `main` is live. A push to it deploys the site. **Nothing goes to `main` without Prem saying yes to that exact change.**
- `mobile-app` holds the guest app. **It must never be merged into `main`.** It also carries a site redesign that Prem looked at live and had taken back. Merge `main` into `mobile-app`, never the other way.
- If the app needs a change to a site API, make that change alone on a branch from `main`, keep it backward compatible, and ask before it goes live.
- To get the app onto `main` one day, bring over only `apps/mobile` (`git checkout mobile-app -- apps/mobile`) on a branch from `main`, together with anything it reads from `/src` that `main` lacks. Then ask.
- `design/live-trip-page` is a saved design, not live. `passport-scanner` is already part of both `main` and `mobile-app`.
- On `mobile-app`, `scripts/vercel-ignore.sh` skips the site build when a push only touches `apps/` or `packages/`. `main` does not have that script yet, so every push there deploys.

**Commits show Prem only.** Author and committer: `premhagargi <prem@bloortech.com>`. No Claude author, committer or `Co-Authored-By` line, and no "generated with" footer.

## 3. Run and build

Node 22. Use the npm lockfiles that are there. Quick version, from the repo folder on Prem's computer:

| | Commands |
|---|---|
| Guest app | `git fetch origin && git switch mobile-app && git pull && cd apps/mobile && npm install && npx eas-cli@latest login && npx eas-cli@latest build --platform android --profile preview` |
| CRM app | `git switch main && git pull && cd apps/admin && npm install && npx eas-cli@latest login && npx eas-cli@latest build --platform android --profile preview` |
| Website and CRM | Nothing to build by hand. A push to `main` deploys it. |

### Website and CRM

```bash
git switch main && git pull
cp .env.example .env      # then fill in a local Postgres and your own test values
npm install               # also makes the Prisma client
npx prisma db push        # local, empty database only. Never the live one
npm run db:seed           # test data
npm run dev               # http://localhost:3000, the CRM is at /admin
npm test && npm run lint && npm run build
```

`scripts/create-admin.mjs` makes a CRM login.

### Guest app

```bash
git fetch origin && git switch mobile-app && git pull
cd apps/mobile
npm install
npx expo start          # development
npm run check           # types, lint and 76 unit tests, all passing on 28 Dec
```

A test version for an Android phone. This has to start on Prem's own computer, because it signs in to his Expo account (`premhagaragi`):

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

Say yes to creating the project and to a new Android keystore. It ends with a link to an `.apk`. The first build writes a project id into `app.json`: commit that. Never ask Prem for his password or an access token.

### CRM app (OXD Admin)

```bash
git switch main && git pull
cd apps/admin
npm install
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

Same answers as above: yes to the project, yes to a new keystore, and it ends with an `.apk` link. The two apps are separate Expo projects. `npm run typecheck` and `npm run lint` are its checks.

### iPhone, either app

Needs a paid Apple Developer account. Run `npx eas-cli@latest device:create`, then the same build with `--platform ios`.

### Settings

`EXPO_PUBLIC_SITE_URL` (guest app) and `EXPO_PUBLIC_CRM_URL` (admin app) say which site they talk to. Both default to the live site. To work against a local site, run it with a local Postgres and test data, and point the app there. **Don't make bookings on the live site while testing.**

## 4. Guest app, how it is laid out

```
apps/mobile/src
  app/        one file a screen (expo-router). (tabs)/ holds every page that can sit on the bottom bar
  features/   the parts of those screens, by subject
  morph/      photo, name, dates and price that travel between screens
  ui/         buttons, fields, sheets, icons, loading and error states
  lib/        API client, session, catalogue, dates, money, saved trips, haptics
  theme/      colours, type sizes, spacing, springs
```

- `~/` is the app's `src`. `@/` is the site's `/src`: only pure files (no React, Next or database) may come from there, so a price or refund rule is written once.
- Trips come from `GET /api/catalogue`, live seats and prices from `GET /api/packages`. The catalogue is kept on the phone, so the app opens with no signal.
- Sheets are see-through routes. Any new one must be added to the `OVER` list in `app/_layout.tsx`.
- **A trip photo keeps one shape everywhere** (`useFrame()`), because it grows from the card into the page. Don't change one side alone.
- React Compiler is on: read and write shared values with `.get()` and `.set()`.
- `ui/Say.tsx` is the line for hints and errors. It takes no room until it has something to say.
- `features/bar/places.ts` lists what can go on the bottom bar. A new one also needs a file in `app/(tabs)`.

- `features/window` is the aeroplane window between the right code and the app. Its pictures are rendered ahead and only moved; `assets/window/README.md` says how to make them again. If they can't open within half a second, the guest goes straight in.

### What it does

Home the same as the site's; tours and vacations with filters; search; places; trips by days of leave; the trip page with a choice of city, dates, day chart, reviews and related trips; seats; checkout; booked trips with documents, invoice, changes and cancelling; saved trips with a private note; wallet; Club with a membership check; stories; shop preview; about, journey, partners, scouts, enquiry; help with messages; checking a booking without signing in; saved travellers and passports with the scanner; notifications, a switch for each kind; email code sign-in that opens into the app through an aeroplane window; a floating pill bar guests arrange themselves.

### Not in it

- Real payments. Checkout records demo payments, the same as the site today.
- Buying from the shop. It is a preview on the site too.
- A Scout's own trail page. It opens on the web.
- Finding an old support question without signing in. Signing in with that email shows it.

## 5. OXD Admin, how it works

The frame is native: sign-in, a floating bar, All pages, app settings. Each CRM page is the live CRM inside it, with the CRM's own menus hidden. So a CRM fix that goes live reaches the app with no new build. The CRM knows it is inside the app from the web view's user agent (`OXDAdminApp`); see `src/lib/admin/app/app-mode.ts` and `src/components/admin/shell/AppBridge.tsx`. `apps/admin/README.md` has the rest.

**Guests are never admins.** The CRM has its own sign-in and accounts. Don't mix the two.

### CRM layout (redesign live 28 December)

Prem found the CRM screens wordy, so every screen was made compact. The rules, and where they live in `src/components/admin/ui/`:

- **Titles:** `PageHeader` has no paragraph under the title. Actions sit on the title row, and on phones they show only their icon (the words stay for screen readers). A live figure can sit by the title (`count`).
- **Search and filters:** `ListToolbar` puts search and one filter on one row. With more filters, phones get a sliding row under the search. Placeholders read "Search bookings" and the like.
- **Lists on phones:** every `DataTable` takes a `phoneRow` (title, aside, sub, badge, action): two lines, the key figure on the right, the status under it, no labels, no chevrons. Each list page sets its own. A new list should too.
- **Figures:** `Figures` (one panel with hairlines) instead of boxed `Stat` tiles.
- **Detail panels:** `DrawerSection` is a heading and a hairline, not a box. `DetailList` is one label and value per line. `ContactActions` gives Call, WhatsApp and Email buttons, and `SummaryFigures` the headline numbers, both in `ContactActions.tsx`.
- **Badges** are soft pills with a dot and no ring.

Keep new screens to these: no explaining paragraphs, short labels, one clear action per screen.

## 6. What has been tested, and what hasn't

Tested, on 28 December, in the browser version against a local copy of the site with test data:

- Sign-in: email, wrong code, change email, resend, paste, right code. Five phone sizes. The window on three, one with motion turned down.
- A whole booking on three phone sizes: trip, another city, seats, sign-in, checkout with its errors, demo payment, booked, trips, checking it by number, cancelling.
- Every page on the bottom bar, and adding, moving, removing and resetting.
- 30 screens on a 360 by 640 phone, 16 screens with the site failing, and the main ones with a slow site and with no signal.
- The Android and iPhone code bundles build with no errors.

**Not tested, because it needs a real phone.** Check these first on the first build:

1. The guest app: the window after sign-in, photo growing into the trip page, swipe back, keyboard on sign-in and checkout, haptics, Paste code, Open mail, sharing, saving an invoice, the passport camera, and scrolling on a cheap Android.
2. OXD Admin: the sign-in carrying into every page, Android's back button, and a CSV export opening the share sheet.
3. Large text and a screen reader on both.

## 7. Open issues

1. **Two guests can both get the last seat.** `src/app/api/bookings/route.ts` checks the seats and then takes them. Two requests at the same moment can both pass the check. The usual fix is one conditional update (`updateMany` where `seatsAvailable >= travellers`) and a stop when it changes no row. This is booking logic: show Prem the change and get a yes first.
2. **Wallet credit and vouchers can't be used at checkout**, on the site or in the app, though both show them. The app says so on the Wallet page. Needs a decision from Prem on the rules.
3. **The Club and the wallet disagree.** The Club page counts finished trips. The wallet and the membership check count confirmed ones, so someone who has only booked can read as a member there and gets the reward line early.
4. **Notification wording:** Prem hasn't picked between the drafts yet.
5. **The wallet pays its reward too early.** `src/app/api/user/wallet/route.ts` lists a "Journey Completion Reward" for trips that are booked but not travelled yet. Goes with item 3.
6. **Vacation cards contradict themselves.** `groupSize` in `src/data/trips.ts` says "Your own party, 2–6" while the card shows seats left out of a group.
7. **Smaller ones.** The refund window in the CRM always starts on "guest cancelled" as the reason. The Explorer pass shows a random `EXP-` number that is never saved. An empty test account or two may still be in the CRM's customers.

## 8. What only Prem can do

**Supabase, SQL editor.** Run the files in `docs/db` that haven't been run, oldest first. They create these tables, so look in the table list to see which are missing:

| File | Tables | Until then |
|---|---|---|
| `2026-12-17-add-missing-tables.sql` | Invoice, Review, Newsletter and others | CRM pages that use them fail |
| `2026-12-17-add-document-tables.sql` | TravellerDocument, DocumentFile and others | No document uploads |
| `2026-12-23-add-email-log.sql` | EmailMessage | Emails aren't logged |
| `2026-12-23-add-saved-passports.sql` | SavedPassport | Saved passports don't work |
| `2026-12-23-add-visas.sql` | TravellerVisa, VisaFile | Visas don't work |
| `2026-12-24-add-app-sessions.sql` | AppSession | App guests sign in again after 7 days |
| `2026-12-24-add-notifications.sql` (after app sessions) | PushDevice, PushChoices and others | No notifications |

**Never run `prisma db push` against the live database.** It would drop a column.

**Vercel, environment settings.** Names only; see `.env.example`. File storage (R2), `CRON_SECRET`, `PII_KEY` (keep a safe copy: saved passports can't be read without it), company legal name, address, GSTIN and support phone. Remove `NEXT_PUBLIC_SITE_URL` while the address in use is the vercel.app one, then redeploy.

**Notifications on a real Android phone** need a Firebase project: its `google-services.json` for the build and its service account key given to Expo. Don't commit the key.

## 9. Standing rules from Prem

- **Research first.** See how established travel and Indian consumer apps do it before proposing anything.
- **Senior UI, no AI slop.** Every change, "even a button". No generic fonts, no decorative gradients, no identical card grids, no filler copy. No icon library: draw each icon in the house set.
- **Whitespace, his words:** "Preserve whitespace proactively, keeping layouts clean and compact. When additional space is needed, expand sections naturally rather than compressing content or compromising readability. Prioritize efficient use of space without sacrificing clarity or visual hierarchy." So keep no empty room for errors or hints. Open it, smoothly, when they appear.
- **Sizes** like Airbnb or Instagram, never "zoomed in". Body text 15, buttons 48, controls at least 44 to tap.
- **Light theme** wherever possible. **Floating pill bar** on iPhone and Android, set by the user.
- **Sign-in stays quiet:** one loud headline, plain words, near-black button, red only for errors. Photos only fade, show no place names, and aren't places we sell. Email code only for now.
- **The site's sign-in matches the app's:** `src/components/auth`, used by the header, booking and `/account`. Photo above the form on a phone, beside it on a computer. The window after the right code is `src/lib/cabin-window.ts`, with a wide cabin for computers (`scripts/window-art`). The site keeps its password option for people who have one.
- **Every tap works.** No layout shifts, proper loading and error states, an idempotency key on every write.
- **Motion with a purpose**, smooth on a cheap Android, and still for people who turned motion off.
- **Illustrations:** soft, brand colours, free floating, right for the moment, and not always the bird.
- **"End to end" means the whole journey walked**, every button and number, guest side and CRM side, before calling it done. Say exactly what was run and where.
- **Date order, nothing pinned (28 December, his words "No need pin recently cancelled on top, go chronologically", "I'm talking user as well").** Guest trips on the site and in the app, and every CRM list, go in plain date order. No "recently cancelled" or similar section above the rest.
- **Don't change booking, refund or passport logic** without asking.
- **Never say flights are included.** That question is still open on some trips abroad.
- **Ask before:** anything on `main`, anything live, spending, emails to real people, deleting data.

## 10. What to do next

1. Get both Android builds started on Prem's computer, and fix whatever they report.
2. Go through the phone checks in section 6 with him and fix what a real phone shows.
3. Ask him to run the SQL files in section 8, then walk sign-in, saved passports and notifications again.
4. Take the last-seat fix (section 7, item 1) to him. It is the one that can cost real money.
5. Then the wallet rules.
