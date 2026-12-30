"use client";

import { useEffect } from "react";

/**
 * Counts one visit to a step (a trip page, a checkout) toward the CRM's funnel,
 * once per browser tab. Sends no cookie and no id; renders nothing.
 */
export function useCountStep(step: "view" | "checkout", trip: string) {
  useEffect(() => {
    const key = `oxd.counted.${step}.${trip}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Private mode without storage: count it anyway.
    }
    const body = JSON.stringify({ step, trip });
    if (!navigator.sendBeacon?.("/api/events/", body)) {
      void fetch("/api/events/", { method: "POST", body, keepalive: true }).catch(() => undefined);
    }
  }, [step, trip]);
}

export function CountStep({ step, trip }: { step: "view" | "checkout"; trip: string }) {
  useCountStep(step, trip);
  return null;
}
