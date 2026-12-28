import Constants from "expo-constants";
import { Platform } from "react-native";

const fromConfig = (Constants.expoConfig?.extra as { crmUrl?: string } | undefined)?.crmUrl;

/**
 * Where the CRM lives. The browser preview of the app runs on the CRM's own
 * address (see README), so it uses relative paths there.
 */
export const CRM_URL = Platform.OS === "web" ? "" : (process.env.EXPO_PUBLIC_CRM_URL ?? fromConfig ?? "https://onexdestiny.vercel.app").replace(/\/+$/, "");

export const CRM_ORIGIN = Platform.OS === "web" ? (typeof window !== "undefined" ? window.location.origin : "") : CRM_URL;

/** Next serves pages with a trailing slash. */
export function crmPageUrl(path: string): string {
  const [p, q] = path.split("?");
  const isFile = /\.[a-z0-9]+$/i.test(p);
  const withSlash = p.endsWith("/") || isFile ? p : `${p}/`;
  return `${CRM_URL}${withSlash}${q ? `?${q}` : ""}`;
}

/** Added to the web view's user agent; the CRM hides its own menus when it sees it. */
export const APP_UA = "OXDAdminApp/0.1";
