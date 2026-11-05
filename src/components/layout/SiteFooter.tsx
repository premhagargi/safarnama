import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { Meridian } from "@/components/ui/primitives";
import { VelocityMarquee } from "@/components/scroll/primitives";
import { DESTINATIONS } from "@/data/destinations";
import { COLLECTION_NAV, LEGAL_NAV, MEMBERS_NAV, PRIMARY_NAV, SECONDARY_NAV } from "@/lib/nav";
import { SITE } from "@/lib/site";

export function SiteFooter() {
  const col = "grid content-start gap-1";
  const head = "t-meta mb-3 text-champagne";
  const link = "inline-flex min-h-10 items-center text-[0.9375rem] text-ivory-muted transition-colors hover:text-ivory";
  return (
    <footer className="surface-night overflow-hidden border-t border-night-line">
      {/* The scroll made visible: this line runs at the speed you scroll, and reverses when you do. */}
      <div className="border-b border-night-line py-6 lg:py-10">
        <VelocityMarquee text="Spiti · Jaisalmer · Udaipur · Varanasi · Kutch · Meghalaya ·" />
      </div>

      <div className="wrap pb-10 pt-16 lg:pt-24">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr] lg:gap-20">
          <div className="grid content-start gap-6">
            <Logo size="lg" />
            <p className="font-[family-name:var(--font-display)] text-[2rem] font-extralight leading-tight text-ivory">{SITE.tagline}</p>
            <p className="measure text-[0.9375rem] text-ivory-muted">
              A private travel society. Hosted expeditions, stay-led escapes and members&rsquo; gatherings — small groups, a Host on the ground, and a numbered card at the end of every journey.
            </p>
            <Link href="/club/#join" className="btn btn-ghost-night justify-self-start">
              Request an invitation
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
            <nav aria-label="The Collection" className={col}>
              <h2 className={head}>The Collection</h2>
              {COLLECTION_NAV.map((i) => (
                <Link key={i.href} href={i.href} className={link}>
                  {i.label}
                </Link>
              ))}
              <Link href="/gatherings/" className={link}>
                Gatherings
              </Link>
              <Link href="/enquire/" className={link}>
                Ask the Concierge
              </Link>
            </nav>
            <nav aria-label="Destinations" className={col}>
              <h2 className={head}>The Atlas</h2>
              {DESTINATIONS.map((d) => (
                <Link key={d.slug} href={`/destinations/${d.slug}/`} className={link}>
                  {d.city}
                </Link>
              ))}
            </nav>
            <nav aria-label="ONEX" className={col}>
              <h2 className={head}>ONEX</h2>
              {[...PRIMARY_NAV.slice(1), MEMBERS_NAV, SECONDARY_NAV[0], ...SECONDARY_NAV.slice(4)].map((i) => (
                <Link key={i.href} href={i.href} className={link}>
                  {i.label}
                </Link>
              ))}
            </nav>
            <nav aria-label="Help and policies" className={col}>
              <h2 className={head}>Help</h2>
              {[SECONDARY_NAV[1], SECONDARY_NAV[2], SECONDARY_NAV[3], ...LEGAL_NAV].map((i) => (
                <Link key={i.href} href={i.href} className={link}>
                  {i.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>

        <Meridian className="mt-16">
          {SITE.base.toUpperCase()} · {SITE.homeCoordinates}
        </Meridian>

        <div className="mt-6 flex flex-col gap-3 text-[0.8125rem] text-ivory-muted md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} ONE-X-DESTINY. All rights reserved.</p>
          <p className="t-meta">Photography via Unsplash contributors</p>
        </div>
      </div>
    </footer>
  );
}
