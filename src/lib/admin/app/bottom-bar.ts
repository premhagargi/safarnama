"use client";

import { useSyncExternalStore } from "react";
import { NAV_ITEMS, type NavItem } from "@/components/admin/shell/nav";

/**
 * The phone's bottom bar: four pages chosen in Settings, then More (the full menu).
 * Saved on this device. The admin app keeps its own choice the same way.
 */
export const BOTTOM_BAR_SLOTS = 4;
export const DEFAULT_BOTTOM_BAR = ["/admin/dashboard", "/admin/bookings", "/admin/customers", "/admin/tickets"];
const KEY = "oxd-crm-bottom-bar";

const listeners = new Set<() => void>();
let cache: { raw: string | null; value: string[] } | null = null;

function valid(list: unknown): string[] | null {
  if (!Array.isArray(list)) return null;
  const known = new Set(NAV_ITEMS.map((i) => i.href));
  const clean = list.filter((h): h is string => typeof h === "string" && known.has(h));
  const unique = [...new Set(clean)].slice(0, BOTTOM_BAR_SLOTS);
  return unique.length > 0 ? unique : null;
}

function read(): string[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    raw = null;
  }
  if (cache && cache.raw === raw) return cache.value;
  let value = DEFAULT_BOTTOM_BAR;
  if (raw) {
    try {
      value = valid(JSON.parse(raw)) ?? DEFAULT_BOTTOM_BAR;
    } catch {
      value = DEFAULT_BOTTOM_BAR;
    }
  }
  cache = { raw, value };
  return value;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useBottomBar(): string[] {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_BOTTOM_BAR);
}

export function bottomBarItems(hrefs: string[]): NavItem[] {
  return hrefs.map((h) => NAV_ITEMS.find((i) => i.href === h)).filter((i): i is NavItem => Boolean(i));
}

/** Returns false when the browser refused to save (private mode, storage full). */
export function saveBottomBar(hrefs: string[]): boolean {
  const value = valid(hrefs) ?? DEFAULT_BOTTOM_BAR;
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    return false;
  }
  listeners.forEach((l) => l());
  return true;
}
