import type { ExpoConfig } from "expo/config";

/** A bare app for trying the scanner on real phones. On Android it may not use the internet at all, so nothing it reads can leave. */
const config: ExpoConfig = {
  name: "Scanner test",
  slug: "passport-scanner-test",
  owner: "premhagaragi",
  version: "0.1.0",
  orientation: "portrait",
  userInterfaceStyle: "light",
  ios: { bundleIdentifier: "com.onexdestiny.scannertest", supportsTablet: false, config: { usesNonExemptEncryption: false } },
  android: { package: "com.onexdestiny.scannertest", allowBackup: false, blockedPermissions: ["android.permission.INTERNET", "android.permission.SYSTEM_ALERT_WINDOW", "android.permission.RECORD_AUDIO"] },
  plugins: ["@onexdestiny/passport-scanner"],
};

export default config;
