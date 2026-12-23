import type { ExpoConfig } from "expo/config";

/**
 * Over-the-air updates are set up but switched off: `updates.enabled` stays
 * false until the project is linked with `eas init` and `eas update:configure`.
 */
const config: ExpoConfig = {
  name: "One X Destiny",
  slug: "one-x-destiny",
  owner: "premhagaragi",
  version: "0.1.0",
  scheme: "onexdestiny",
  orientation: "portrait",
  userInterfaceStyle: "light",
  backgroundColor: "#fffdf9",
  icon: "./assets/icon.png",
  runtimeVersion: { policy: "appVersion" },
  updates: { enabled: false },
  ios: {
    bundleIdentifier: "com.onexdestiny.app",
    supportsTablet: false,
    config: { usesNonExemptEncryption: false },
    infoPlist: { LSApplicationQueriesSchemes: ["message", "googlegmail", "ms-outlook", "ymail"] },
  },
  android: {
    package: "com.onexdestiny.app",
    adaptiveIcon: { foregroundImage: "./assets/icon-foreground.png", monochromeImage: "./assets/icon-monochrome.png", backgroundColor: "#c42746" },
    predictiveBackGestureEnabled: false,
    allowBackup: false,
    softwareKeyboardLayoutMode: "resize",
  },
  web: { output: "single", bundler: "metro" },
  plugins: [
    "expo-router",
    "expo-font",
    ["expo-secure-store", { faceIDPermission: false }],
    // The scanner's plugin words the camera question. Choosing a photo or a file needs no permission.
    "@onexdestiny/passport-scanner",
    ["expo-image-picker", { photosPermission: false, cameraPermission: false, microphonePermission: false }],
    ["expo-notifications", { icon: "./assets/notification.png", color: "#c42746", defaultChannel: "bookings" }],
    ["expo-splash-screen", { backgroundColor: "#fff6ea", image: "./assets/splash.png", imageWidth: 220 }],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
};

export default config;
