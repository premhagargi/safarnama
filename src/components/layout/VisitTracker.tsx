"use client";

import { useEffect } from "react";

const KEY = "onex.visit";
/** Private links hold a secret in their address, so they are never reported. */
const PRIVATE = /^\/(admin|review|documents|itinerary|unsubscribe|support\/.+|booking|account|verify)(\/|$)/;

/**
 * Tells the server about one arrival per browser tab, or a second one when the
 * visitor comes back through a different campaign link. Shows nothing.
 */
export function VisitTracker() {
  useEffect(() => {
    const { pathname, search } = window.location;
    if (PRIVATE.test(pathname)) return;
    const tagged = /[?&](utm_source|gclid|gbraid|wbraid|fbclid)=/.test(search);
    const mark = tagged ? search : "seen";
    try {
      const seen = sessionStorage.getItem(KEY);
      if (seen && (!tagged || seen === mark)) return;
      sessionStorage.setItem(KEY, mark);
    } catch {
      /* storage blocked: the server still drops repeats */
    }
    void fetch("/api/visits/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: pathname, search, referrer: document.referrer }),
      keepalive: true,
    }).catch(() => undefined);
  }, []);
  return null;
}
