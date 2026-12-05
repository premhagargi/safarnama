"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Route changes land cleanly at the top using native scroll. */
export function ScrollToTop() {
  const pathname = usePathname();

  useEffect(() => {
    if (window.location.hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  return null;
}
