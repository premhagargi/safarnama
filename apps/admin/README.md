# OXD Admin (the CRM as a phone app)

An Expo app for the One X Destiny team. Its frame is native: sign-in, the floating
bottom bar, All pages, and App settings (pick the bar's four pages and their order,
light or dark, sign out). Every CRM page shows inside it, from the live CRM, with the
CRM's own menus hidden, so every CRM feature works in the app.

- CRM address: `extra.crmUrl` in app.json (the live site). Override with `EXPO_PUBLIC_CRM_URL`.
- The CRM knows it is inside the app from the web view's user agent (`OXDAdminApp`).
  Its side: `src/lib/admin/app/app-mode.ts` and `src/components/admin/shell/AppBridge.tsx`.
  Messages both ways are listed in `src/lib/bridge.ts` here.
- The menu and icons come from the CRM itself (`@/components/admin/shell/nav`,
  `@/components/ui/house-icons/paths`), so a page added to the CRM menu appears in All pages.
- Files (CSV exports, passport scans, visas) open in the phone's share sheet.

## First build (from your computer)

Expo's servers can't be reached from Claude's machine, so the first build starts on yours.

```bash
cd apps/admin
npm install
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

Say yes when it asks to create the project and to make a new Android keystore. The
build ends with a link to an .apk you can install on an Android phone.

iPhone: `npx eas-cli@latest build -p ios --profile preview` needs an Apple developer
account and the phone registered (`npx eas-cli@latest device:create`).

## Trying it without a build

```bash
cd apps/admin
npx expo start
```

Scan the QR code with Expo Go on the phone.

## Checks

```bash
npm run typecheck
npm run lint
```
