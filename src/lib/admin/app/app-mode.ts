"use client";

import { useSyncExternalStore } from "react";

/**
 * The One X Destiny admin app (apps/admin) shows CRM pages inside its own screens.
 * Its web view adds this word to the user agent, so the CRM can leave out its own
 * menu, top bar and bottom bar there: the app draws those natively.
 */
export const ADMIN_APP_UA = "OXDAdminApp";

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage: (message: string) => void };
    /** What the admin app can ask of the page it shows. */
    __oxdAdmin?: AdminPageBridge;
  }
}

export type AdminPageBridge = {
  refresh: () => Promise<boolean>;
  openSearch: () => void;
  setTheme: (theme: "light" | "dark") => void;
  signOut: () => Promise<void>;
};

/** Messages the page sends to the app. Keep in step with apps/admin/src/lib/bridge.ts. */
export type AppMessage =
  | { type: "route"; path: string; title: string }
  | { type: "session"; signedIn: boolean; email?: string; name?: string | null; role?: string }
  | { type: "counts"; counts: Record<string, number> }
  | { type: "theme"; theme: "light" | "dark" }
  | { type: "open-external"; url: string }
  | { type: "open-app-settings" }
  | { type: "overlay"; open: boolean }
  | { type: "file"; name: string; mime: string; base64: string };

function detect(): boolean {
  if (typeof navigator === "undefined") return false;
  if (navigator.userAgent.includes(ADMIN_APP_UA) || typeof window.ReactNativeWebView !== "undefined") return true;
  const w = window as Window & { __OXD_APP__?: number };
  if (w.__OXD_APP__ === 1) return true;
  // The app's browser preview opens pages with ?oxd-app=1; the tab remembers it while it lives.
  try {
    if (new URLSearchParams(window.location.search).get("oxd-app") === "1") sessionStorage.setItem("oxd-app", "1");
    return sessionStorage.getItem("oxd-app") === "1";
  } catch {
    return false;
  }
}

const noop = () => () => {};

/** True inside the admin app. Always false while rendering on the server. */
export function useInAdminApp(): boolean {
  return useSyncExternalStore(noop, detect, () => false);
}

export function isInAdminApp(): boolean {
  return detect();
}

export function postToApp(message: AppMessage) {
  if (typeof window === "undefined") return;
  const json = JSON.stringify({ oxd: 1, ...message });
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(json);
  // The app's browser preview shows the CRM in a frame.
  else if (window.parent !== window) window.parent.postMessage(json, "*");
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""));
    reader.onerror = () => reject(reader.error ?? new Error("Couldn't read the file"));
    reader.readAsDataURL(blob);
  });
}

/** In the app, files go to the phone's share sheet (save, send, open) instead of a browser download. */
export async function sendFileToApp(blob: Blob, name: string): Promise<void> {
  const base64 = await blobToBase64(blob);
  postToApp({ type: "file", name, mime: blob.type || "application/octet-stream", base64 });
}

/** Opens a file the CRM serves (a scan, a visa) in the app: fetched with the CRM session, then handed over. */
export async function openFileInApp(url: string): Promise<void> {
  const res = await fetch(url, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw new Error(res.status === 401 ? "You're signed out. Sign in again and retry." : "Couldn't open the file.");
  const blob = await res.blob();
  const fromHeader = /filename="?([^";]+)"?/i.exec(res.headers.get("content-disposition") ?? "")?.[1];
  const ext = (blob.type.split("/")[1] ?? "bin").replace("jpeg", "jpg").replace(/[^a-z0-9]/gi, "");
  await sendFileToApp(blob, fromHeader ?? `file.${ext}`);
}
