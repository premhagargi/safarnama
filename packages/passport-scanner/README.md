# Passport scanner

Reads a passport's photo page on the phone, tells the guest what to change while they hold it, takes the picture by itself, then lets them check every detail. Works for any passport that follows the ICAO standard, from any country.

Nothing is sent anywhere. Camera frames stay in memory, and the photo is deleted when the scanner closes. The app gets the details and the photo only when the guest presses Save.

The website uses the same reading rules (`src/core`) and wording (`src/copy.ts`). Its camera, text models and screens are in the site's own `src/lib/passport-scan` and `src/components/passports/scan`.

## Use it in the app

```tsx
import { PassportFlow } from "@onexdestiny/passport-scanner";

<PassportFlow
  traveller="Asha"
  today="2026-12-23"
  tripEnds="2027-02-10"
  bookedName="Asha Sample"
  onSave={async (details, photo) => { /* save, and upload the photo only if this trip needs it. Throw to show "That didn't save". */ }}
  onType={openTypingForm}
  onUpload={openUpload}
  onClose={close}
/>
```

- `today` is the date where the guest is. `tripEnds` and `bookedName` add notes about expiry and name. They never block.
- `details.nationality` is a word, the way the site stores it, and `nationalityCode` is the passport's own code. Sites that take only A to Z can use `plainNationality(code)` from `@onexdestiny/passport-scanner/core`.
- The photo is deleted when the scanner closes, so finish the upload, or copy the file, inside `onSave`.
- Ask for consent on the app's own screen before opening the scanner, or in `onSave` before anything is stored.
- `theme` takes your own colours and fonts. See `src/ui/theme.ts`.

Add `"@onexdestiny/passport-scanner"` to `plugins` in the app config for the camera permission text, and point Metro at this folder the way `example/metro.config.js` does. It needs its own native code, so it runs in a development or release build and not in Expo Go.

## Where things are

| Folder | What it does |
| --- | --- |
| `src/core` | All decisions: reading, check digits, tips, when to take the picture. Plain TypeScript, no phone needed. |
| `src` | The screens. |
| `android`, `ios` | The camera and the phone's own text reader (ML Kit, Apple Vision). They report what they see and decide nothing. |
| `example` | A bare app for trying it on a phone. On Android it can't use the internet at all. |
| `harness` | Draws and films invented passports, and walks the screens like a guest. |

## Try it on an Android phone

From `example`, after `npm install`:

- **With Android Studio installed and the phone plugged in:** `npm run android`
- **Without it:** `npx eas-cli@latest build --platform android --profile phone`, signed in to your Expo account. It gives a link to open on the phone.

iPhones need a Mac with Xcode (`npm run ios`), or the same build command with `--platform ios` and a paid Apple developer account.

## Test it

```sh
npm install
npm run check                                   # types and logic
node harness/pages.mjs out/pages                # draw the invented passports
python3 harness/film.py out/pages out/film      # film them: about 20 minutes on one core
FILM=out/film npx vitest run --config harness/vitest.config.mts
node harness/web/serve.mjs out/film &           # the screens in a browser
node harness/web/walk.mjs                       # every button, tip and size
```

The films are read by an open text reader, not by the phone's own, and use a font close to the one on passports. So they prove the logic and the screens. How well real phones read real passports has to be measured on real phones. The limits to tune are in `src/core/look.ts`.
