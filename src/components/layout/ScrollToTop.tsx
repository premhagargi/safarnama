"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getLenis } from "@/components/scroll/SmoothScroll";

/**
 * Route changes land at the top. With Lenis running, the jump must go
 * through Lenis (`immediate`) — a bare window.scrollTo would leave Lenis's
 * internal target at the old position and it would ease back down.
 */
export function ScrollToTop() {
  const pathname = usePathname();

  useEffect(() => {
    if (window.location.hash) return;
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  return null;
}
