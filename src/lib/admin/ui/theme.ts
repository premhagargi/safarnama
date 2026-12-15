"use client";

import { useSyncExternalStore } from "react";

/**
 * Light or dark for the CRM. The choice lives on <html data-oxd-theme>, which the
 * CSS in globals.css reads; it is saved in localStorage once someone picks, and
 * until then follows the device's own setting. THEME_BOOT_SCRIPT (theme-boot.ts) runs in <head>
 * before first paint so the page never flashes the wrong theme.
 */
export type CrmTheme = "light" | "dark";

import { ATTR, KEY, SYSTEM_DARK } from "./theme-boot";

const listeners = new Set<() => void>();

function current(): CrmTheme {
  return document.documentElement.getAttribute(ATTR) === "dark" ? "dark" : "light";
}

function saved(): CrmTheme | null {
  try {
    const t = localStorage.getItem(KEY);
    return t === "light" || t === "dark" ? t : null;
  } catch {
    return null;
  }
}

function apply(theme: CrmTheme, animate: boolean) {
  const root = document.documentElement;
  if (animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.classList.add("oxd-theme-switching");
    window.setTimeout(() => root.classList.remove("oxd-theme-switching"), 260);
  }
  root.setAttribute(ATTR, theme);
  listeners.forEach((l) => l());
}

export function setCrmTheme(theme: CrmTheme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* private mode: the switch still works for this visit */
  }
  apply(theme, true);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Until someone picks, follow the device when it switches between light and dark.
  const media = matchMedia(SYSTEM_DARK);
  const onSystem = () => {
    if (!saved()) apply(media.matches ? "dark" : "light", true);
  };
  media.addEventListener("change", onSystem);
  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", onSystem);
  };
}

export function useCrmTheme(): CrmTheme {
  return useSyncExternalStore(subscribe, current, () => "light");
}
