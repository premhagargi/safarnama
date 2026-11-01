"use client";

import type { ReactNode } from "react";

// In-memory set for instantaneous checks during client-side navigation in current tab
const visitedSet = new Set<string>();
const STORAGE_KEY = "onex_visited_hero";

export function hasVisitedPage(pageKey: string): boolean {
  if (typeof window === "undefined") return false;
  if (visitedSet.has(pageKey)) return true;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const list: string[] = JSON.parse(raw);
    if (Array.isArray(list) && list.includes(pageKey)) {
      visitedSet.add(pageKey);
      return true;
    }
  } catch {
    // sessionStorage unavailable
  }
  return false;
}

export function recordVisitedPage(pageKey: string): void {
  visitedSet.add(pageKey);
  if (typeof window === "undefined") return;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    if (!list.includes(pageKey)) {
      list.push(pageKey);
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    }
  } catch {
    // ignore quota errors
  }
}

interface HeroEntranceProps {
  pageKey?: string;
  children: ReactNode;
  className?: string;
}

/**
 * HeroEntrance wraps hero sections. The entrance motion (background smooth fade,
 * typography line rise, and metadata fade) is driven by Frame-0 compositor CSS keyframes
 * in globals.css ([data-hero-bg], [data-hero-line], [data-hero-fade]), guaranteeing zero
 * hydration lag, zero blank frames, and zero FOUC.
 */
export function HeroEntrance({ children, className = "" }: HeroEntranceProps) {
  return (
    <div className={`contents ${className}`}>
      {children}
    </div>
  );
}
