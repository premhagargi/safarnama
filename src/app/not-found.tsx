import { Spot } from "@/components/art/Spot";
import Link from "next/link";
import { DESTINATIONS } from "@/data/destinations";

export default function NotFound() {
  return (
    <main className="surface-paper relative isolate flex min-h-[100svh] flex-col justify-between bg-paper-50 text-ink">
      {/* Subtle grid */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.35] [background-image:linear-gradient(to_right,#e0d2c0_1px,transparent_1px),linear-gradient(to_bottom,#e0d2c0_1px,transparent_1px)] [background-size:80px_80px]"
      />

      {/* Top Ledger Bar */}
      <header className="wrap flex items-center justify-between border-b border-paper-line py-6">
        <Link
          href="/"
          className="font-[family-name:var(--font-mono)] text-[0.75rem] uppercase tracking-[0.2em] text-ink transition-colors hover:text-crimson"
        >
          One X Destiny
        </Link>
        <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-[0.14em] text-ink-muted">
          Status 404 · Not Found
        </span>
      </header>

      {/* Centerpiece Content */}
      <section className="wrap relative z-10 my-auto py-16 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <Spot name="bird_lost" float className="mx-auto mb-4 max-w-[200px] sm:max-w-[240px]" />
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-crimson/25 bg-paper-0 px-3.5 py-1 text-[0.6875rem] font-[family-name:var(--font-mono)] uppercase tracking-[0.18em] text-crimson">
            <span className="h-1.5 w-1.5 rounded-full bg-crimson" />
            <span>Uncharted Coordinates</span>
          </div>

          <h1 className="font-[family-name:var(--font-display)] text-[clamp(2.75rem,6vw,4.75rem)] font-extralight leading-[1.05] tracking-tight text-ink">
            The trail ends here.
          </h1>

          <p className="mx-auto mt-6 max-w-lg text-[1.0625rem] font-light leading-relaxed text-ink-soft sm:text-[1.125rem]">
            Not every route is in our atlas. Some mountain passes close under fresh snowfall, river channels shift after the monsoon, and occasionally a coordinate leads to open silence.
          </p>

          <p className="mx-auto mt-3 max-w-md text-[0.9375rem] text-ink-muted">
            The curated destinations are still where we left them. Take a breath, or step back onto the marked route.
          </p>

          {/* Direct, clean navigation */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/"
              className="btn btn-crimson !h-12 !px-7 !text-[0.875rem]"
            >
              Return to home
            </Link>
            <Link
              href="/tours/"
              className="btn btn-ghost-paper !h-12 !px-7 !text-[0.875rem]"
            >
              Explore journeys
            </Link>
          </div>
        </div>

        {/* Quiet Atlas Index Ledger */}
        <div className="mx-auto mt-20 max-w-3xl border-t border-paper-line pt-8">
          <div className="flex flex-col gap-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
            <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-[0.16em] text-ink-muted">
              Active Destinations
            </span>
            <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 sm:justify-end">
              {DESTINATIONS.map((d) => (
                <Link
                  key={d.slug}
                  href={`/destinations/${d.slug}/`}
                  className="font-[family-name:var(--font-mono)] text-[0.75rem] text-ink-soft transition-colors hover:text-crimson"
                >
                  <span className="mr-1.5 text-crimson">{d.number}</span>
                  {d.city}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </section>

      {/* Bottom Footer Line */}
      <footer className="wrap border-t border-paper-line py-6 text-center sm:flex sm:items-center sm:justify-between sm:text-left">
        <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] text-ink-muted">
          One X Destiny · Curated journeys across India &amp; beyond
        </span>
        <span className="mt-2 block font-[family-name:var(--font-mono)] text-[0.6875rem] text-ink-muted sm:mt-0">
          Ref: 00.0000° N, 00.0000° E
        </span>
      </footer>
    </main>
  );
}
