import { DESTINATIONS } from "@/data/destinations";
import { Scene } from "@/components/art/Scene";
import { Meridian } from "@/components/ui/primitives";

/**
 * Editorial Destination Teaser
 *
 * Showcases the 7 inaugural journeys through bespoke engraved line art
 * and evocative destination titles, cultivating anticipation without
 * exposing package catalogues, pricing tables, or booking engines.
 */
export function DestinationTeaser() {
  return (
    <section className="surface-night relative isolate overflow-hidden border-t border-night-line py-20 lg:py-32" aria-labelledby="horizons-title">
      {/* Background Graticule */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-[0.04] [background-image:linear-gradient(to_right,#e8e0d2_1px,transparent_1px),linear-gradient(to_bottom,#e8e0d2_1px,transparent_1px)] [background-size:64px_64px]" />

      <div className="wrap">
        {/* Section Header */}
        <div className="mx-auto max-w-3xl text-center">
          <Meridian className="justify-center">
            INAUGURAL HORIZONS · PRIVATE PORTFOLIO
          </Meridian>
          <h2 id="horizons-title" className="t-display-m mt-4 text-ivory">
            Seven journeys. <em className="font-normal italic text-champagne">Deliberate pace.</em>
          </h2>
          <p className="measure mx-auto mt-4 text-[1rem] leading-relaxed text-ivory-muted">
            The first departures will span ancient boulder kingdoms, private coffee estates, and silent backwaters. Each journey is limited to a private cohort of twelve guests with an on-ground Host.
          </p>
        </div>

        {/* Destination Cards Showcase */}
        <div className="mt-16 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 lg:gap-8">
          {DESTINATIONS.map((dest) => (
            <article
              key={dest.slug}
              className="group relative overflow-hidden rounded-sm border border-night-line bg-night-800 transition-all duration-300 hover:border-champagne/50 hover:shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
            >
              {/* Art Stage */}
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-night-900">
                <Scene
                  destination={dest}
                  scale={0.92}
                  decorative
                  className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-night-800 via-transparent to-black/30" />
                
                {/* Number Badge */}
                <span className="absolute left-3.5 top-3.5 rounded-sm border border-champagne/40 bg-night-900/80 px-2 py-0.5 font-[family-name:var(--font-mono)] text-[0.6875rem] font-semibold text-champagne backdrop-blur-xs">
                  DESTINATION {dest.number}
                </span>
              </div>

              {/* Text Meta */}
              <div className="p-5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-[family-name:var(--font-display)] text-[1.4rem] font-semibold tracking-wide text-ivory">
                    {dest.city}
                  </h3>
                  <span className="t-meta !text-[0.625rem] text-ivory-muted/70">
                    {dest.region}
                  </span>
                </div>

                <p className="mt-2 text-[0.875rem] italic leading-snug text-champagne/90">
                  “{dest.headline}”
                </p>

                <div className="mt-4 border-t border-night-line pt-3">
                  <span className="t-meta !text-[0.625rem] !tracking-wider text-ivory-muted/60">
                    {dest.coordinates}
                  </span>
                </div>
              </div>
            </article>
          ))}

          {/* Reserved Invitation Slot Card */}
          <div className="relative flex flex-col justify-between overflow-hidden rounded-sm border border-dashed border-champagne/40 bg-night-800/50 p-6 text-center sm:col-span-2 lg:col-span-1">
            <div className="my-auto flex flex-col items-center gap-3">
              <span className="h-2 w-2 rounded-full bg-champagne animate-ping" />
              <span className="t-meta !text-[0.6875rem] !tracking-[0.2em] text-champagne">
                PRIVATE ACCESS
              </span>
              <h3 className="font-[family-name:var(--font-display)] text-[1.35rem] font-medium text-ivory">
                Be Among the First
              </h3>
              <p className="text-[0.8125rem] leading-relaxed text-ivory-muted">
                Inaugural departure dates and private bookings will be extended solely to the priority waitlist.
              </p>
            </div>
            <a
              href="#priority-invitation"
              className="btn btn-primary-night mt-4 w-full !min-h-10 !text-[0.75rem]"
            >
              Join Priority List
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
