import { Meridian } from "@/components/ui/primitives";
import { CAMPAIGN_CONFIG } from "@/lib/campaign";

/**
 * Editorial Campaign Manifesto
 *
 * Articulates the brand's uncompromising philosophy and anticipation
 * for the upcoming launch without exposing multi-page links or booking engines.
 */
export function CampaignManifesto() {
  return (
    <section className="surface-night relative isolate overflow-hidden border-t border-night-line py-20 lg:py-28" aria-label="The Campaign Vision">
      <div className="wrap">
        <div className="mx-auto max-w-4xl">
          {/* Eyebrow */}
          <div className="flex items-center justify-between border-b border-night-line pb-4">
            <span className="t-meta !text-[0.6875rem] !tracking-[0.2em] text-champagne">
              THE COUNTDOWN TO SOMETHING EXTRAORDINARY
            </span>
            <span className="t-meta !text-[0.6875rem] text-ivory-muted/70">
              DISPATCH · 001
            </span>
          </div>

          {/* Large Editorial Lead */}
          <blockquote className="mt-10 font-[family-name:var(--font-display)] text-[clamp(1.75rem,4vw,2.75rem)] font-normal leading-[1.2] text-ivory">
            “We believe travel is degraded when it is hurried, mass-produced, or reduced to a checklist of thirty crowded monuments. <em className="italic text-champagne">Places are worth keeping.</em>”
          </blockquote>

          {/* Two-Column Philosophy Columns */}
          <div className="mt-12 grid gap-10 sm:grid-cols-2 sm:gap-14 text-ivory-muted">
            <div className="space-y-4 text-[0.9375rem] leading-relaxed">
              <h3 className="font-[family-name:var(--font-display)] text-[1.3rem] font-semibold text-ivory">
                The Cohort Principle
              </h3>
              <p>
                Every departure from Bengaluru will be restricted to a private group of twelve.
                Small enough to dine together at a single estate table, agile enough to walk the Old City at dawn before the markets wake, and quiet enough to leave no footprint behind.
              </p>
            </div>

            <div className="space-y-4 text-[0.9375rem] leading-relaxed">
              <h3 className="font-[family-name:var(--font-display)] text-[1.3rem] font-semibold text-ivory">
                The Collectible Record
              </h3>
              <p>
                Each journey leaves a lasting physical proof: an engraved brass Destination Card stamped with your member number, coordinates, and journey date. A tactile talisman of memory rather than a forgotten digital ticket.
              </p>
            </div>
          </div>

          {/* Meridian Divider with Home Coordinates */}
          <div className="mt-14">
            <Meridian className="justify-center">
              {CAMPAIGN_CONFIG.mantra}
            </Meridian>
          </div>
        </div>
      </div>
    </section>
  );
}
