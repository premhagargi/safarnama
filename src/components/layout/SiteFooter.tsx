import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { Meridian } from "@/components/ui/primitives";
import { DESTINATIONS } from "@/data/destinations";
import { LEGAL_NAV, MEMBERS_NAV, PRIMARY_NAV, SECONDARY_NAV } from "@/lib/nav";
import { GOOGLE_REVIEWS, SITE, officeLines, supportPhone } from "@/lib/site";

export function SiteFooter() {
  const phone = supportPhone();
  const col = "grid content-start gap-1";
  const head = "t-meta mb-3 text-crimson";
  const link = "inline-flex min-h-10 items-center text-[0.9375rem] text-ink-muted transition-colors hover:text-ink";
  return (
    <footer className="surface-paper bg-paper-100 overflow-hidden border-t border-paper-line text-ink">
      <div className="wrap pb-10 pt-16 lg:pt-24">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr] lg:gap-20">
          <div className="grid content-start gap-6">
            <Logo tone="paper" size="lg" />
            <p className="font-[family-name:var(--font-display)] text-[2rem] font-extralight leading-tight text-ink">{SITE.tagline}</p>
            <p className="measure text-[0.9375rem] text-ink-muted">
              A members&rsquo; travel club. Small-group tours and stay-led vacations — with a host on the ground and a card at the end of every trip.
            </p>
            <Link href="/club/#join" className="btn btn-crimson justify-self-start">
              Join the club
            </Link>
            <address className="grid gap-1 text-[0.875rem] not-italic leading-relaxed text-ink-muted">
              <span>
                {officeLines().map((l) => (
                  <span key={l} className="block">
                    {l}
                  </span>
                ))}
              </span>
              <a href={`tel:${phone.e164}`} className="tnum inline-flex min-h-10 items-center justify-self-start text-ink underline-offset-4 hover:underline">
                {phone.display}
              </a>
            </address>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
            <nav aria-label="Travel" className={col}>
              <h2 className={head}>Travel</h2>
              {PRIMARY_NAV.map((i) => (
                <Link key={i.href} href={i.href} className={link}>
                  {i.label}
                </Link>
              ))}
            </nav>
            <nav aria-label="Destinations" className={col}>
              <h2 className={head}>Destinations</h2>
              {DESTINATIONS.map((d) => (
                <Link key={d.slug} href={`/destinations/${d.slug}/`} className={link}>
                  {d.city}
                </Link>
              ))}
            </nav>
            <nav aria-label="Company" className={col}>
              <h2 className={head}>Company</h2>
              {[MEMBERS_NAV, ...SECONDARY_NAV.slice(0, 2), SECONDARY_NAV[6], SECONDARY_NAV[4], SECONDARY_NAV[5]].map((i) => (
                <Link key={i.href} href={i.href} className={link}>
                  {i.label}
                </Link>
              ))}
            </nav>
            <nav aria-label="Help and policies" className={col}>
              <h2 className={head}>Help</h2>
              {[SECONDARY_NAV[2], SECONDARY_NAV[3], ...LEGAL_NAV].map((i) => (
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

        <div className="mt-6 flex flex-col gap-3 text-[0.8125rem] text-ink-muted md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} One X Destiny. All rights reserved.</p>
          {GOOGLE_REVIEWS ? (
            <a href={GOOGLE_REVIEWS.read} target="_blank" rel="noopener noreferrer" className="text-ink underline underline-offset-4">
              Read our Google reviews
            </a>
          ) : (
            <p className="t-meta">Hosted small-group journeys</p>
          )}
        </div>
      </div>
    </footer>
  );
}
