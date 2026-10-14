"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Ensures clean scroll restoration to top on route changes,
 * preventing browser scroll-padding or smooth-scroll drift.
 */
export function ScrollToTop() {
  const pathname = usePathname();

  useEffect(() => {
    // Only scroll to top if there isn't a hash anchor in the URL
    if (typeof window !== "undefined" && !window.location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
  }, [pathname]);

  return null;
}
