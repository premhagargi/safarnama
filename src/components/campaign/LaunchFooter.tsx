import { Logo } from "@/components/brand/Logo";
import { Meridian } from "@/components/ui/primitives";
import { CAMPAIGN_CONFIG } from "@/lib/campaign";
import { SITE } from "@/lib/site";

/**
 * Minimal Launch Campaign Footer
 *
 * Highly restrained and campaign-focused. Excludes multi-page links,
 * fake social URLs, and premature policies, maintaining strict brand elegance.
 */
export function LaunchFooter() {
  return (
    <footer className="surface-night border-t border-night-line">
      <div className="wrap pb-12 pt-16 lg:pb-16 lg:pt-20">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-8 text-center">
          <Logo asLink={false} />

          <p className="font-[family-name:var(--font-display)] text-[1.75rem] font-light leading-snug text-ivory sm:text-[2.1rem]">
            {SITE.tagline}
          </p>

          <p className="t-meta !text-[0.75rem] !tracking-[0.24em] text-champagne">
            {CAMPAIGN_CONFIG.mantra}
          </p>

          <p className="max-w-xl text-[0.875rem] leading-relaxed text-ivory-muted">
            Curated, unhurried journeys through the heritage landscapes and wild sanctuaries of Karnataka.
            Fixed departure dates, private cohorts, and a Host on the ground.
          </p>

          <Meridian className="w-full max-w-md">
            {SITE.base.toUpperCase()} · {SITE.homeCoordinates}
          </Meridian>

          <div className="flex flex-col items-center gap-2 text-[0.75rem] text-ivory-muted/70 sm:flex-row sm:gap-6">
            <p>© {new Date().getFullYear()} One X Destiny. All rights reserved.</p>
            <span aria-hidden className="hidden sm:inline text-champagne/40">·</span>
            <p className="t-meta !text-[0.6875rem] !tracking-wider text-champagne/80">
              PHASE 01 · PRIORITY ADMISSION
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
