"use client";

import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { CAMPAIGN_CONFIG } from "@/lib/campaign";

/**
 * Minimal Launch Campaign Header
 *
 * Replaces conventional multi-page navigation menus during the launch phase.
 * Presents exclusively:
 * - Brand wordmark (ONEX DESTINY)
 * - Exclusive access / Coming soon status badge
 * - Smooth scroll call-to-action to the Priority Invitation
 */
export function LaunchHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 transition-[border-color,background-color] duration-300 ${
        scrolled
          ? "border-b border-night-line bg-night-900/95 backdrop-blur-md"
          : "border-b border-transparent bg-night-900"
      }`}
    >
      <div className="wrap flex h-16 items-center justify-between gap-4 lg:h-[72px]">
        {/* Brand Wordmark (Static or anchors to top) */}
        <div className="flex items-center gap-3">
          <Logo asLink={false} />
        </div>

        {/* Center/Right Status Pill & CTA */}
        <div className="flex items-center gap-3 sm:gap-5">
          {/* Status Badge */}
          <div className="hidden items-center gap-2 rounded-full border border-champagne/30 bg-night-800/80 px-3 py-1 sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-champagne animate-pulse" />
            <span className="t-meta !text-[0.625rem] !tracking-[0.16em] text-champagne">
              {CAMPAIGN_CONFIG.statusBadge}
            </span>
          </div>

          {/* Direct Anchor to QR Frame */}
          <a
            href="#priority-invitation"
            className="btn btn-ghost-night !min-h-9 !px-4 !text-[0.75rem] !tracking-[0.12em]"
          >
            Claim Access
          </a>
        </div>
      </div>
    </header>
  );
}
