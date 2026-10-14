import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { Meridian } from "@/components/ui/primitives";
import { LEGAL_NAV, PRIMARY_NAV, SECONDARY_NAV } from "@/lib/nav";
import { ORIGINS } from "@/data/origins";
import { SITE } from "@/lib/site";

export function SiteFooter() {
  const col = "grid content-start gap-1";
  const head = "t-meta mb-3 text-champagne";
  const link = "inline-flex min-h-10 items-center text-[0.9375rem] text-ivory-muted transition-colors hover:text-ivory";
  return (
    <footer className="surface-night border-t border-night-line">
      <div className="wrap pb-10 pt-16 lg:pt-24">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr] lg:gap-20">
          <div className="grid content-start gap-6">
            <Logo />
            <p className="font-[family-name:var(--font-display)] text-[2rem] leading-tight text-ivory">
              {SITE.tagline}
            </p>
            <p className="measure text-[0.9375rem] text-ivory-muted">
              Tours and Vacations from Karnataka, on fixed dates, with a Host on the ground. Every trip ends with a numbered card.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
            <nav aria-label="Travel" className={col}>
              <h2 className={head}>Travel</h2>
              {PRIMARY_NAV.slice(0, 3).map((i) => (
                <Link key={i.href} href={i.href} className={link}>
                  {i.label}
                </Link>
              ))}
            </nav>
            <nav aria-label="Trips from your city" className={col}>
              <h2 className={head}>Leaving from</h2>
              {ORIGINS.map((o) => (
                <Link key={o.slug} href={`/from/${o.slug}/`} className={link}>
                  {o.name}
                </Link>
              ))}
            </nav>
            <nav aria-label="ONEX" className={col}>
              <h2 className={head}>ONEX</h2>
              {[PRIMARY_NAV[3], PRIMARY_NAV[4], ...SECONDARY_NAV.slice(2)].map((i) => (
                <Link key={i.href} href={i.href} className={link}>
                  {i.label}
                </Link>
              ))}
            </nav>
            <nav aria-label="Help and policies" className={col}>
              <h2 className={head}>Help</h2>
              {[SECONDARY_NAV[1], ...LEGAL_NAV].map((i) => (
                <Link key={i.href} href={i.href} className={link}>
                  {i.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>

        <Meridian className="mt-16">BENGALURU · {SITE.homeCoordinates}</Meridian>

        <div className="mt-6 flex flex-col gap-3 text-[0.8125rem] text-ivory-muted md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} ONEX DESTINY. Company, GST and contact details are published at launch.</p>
          <p className="t-meta">Preview build · placeholder trips</p>
        </div>
      </div>
    </footer>
  );
}
