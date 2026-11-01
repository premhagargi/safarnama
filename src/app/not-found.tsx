import Link from "next/link";
import { DESTINATIONS } from "@/data/destinations";

export default function NotFound() {
  return (
    <main className="surface-night relative isolate flex min-h-[100svh] flex-col justify-between bg-night-900 text-ivory">
      {/* Subtle night atmosphere grid */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.05] [background-image:linear-gradient(to_right,#e8e0d2_1px,transparent_1px),linear-gradient(to_bottom,#e8e0d2_1px,transparent_1px)] [background-size:80px_80px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 h-[500px] w-[500px] rounded-full bg-champagne/[0.04] blur-[140px]"
      />

      {/* Top Ledger Bar */}
      <header className="wrap flex items-center justify-between border-b border-night-line/60 py-6">
        <Link
          href="/"
          className="font-[family-name:var(--font-mono)] text-[0.75rem] uppercase tracking-[0.2em] text-ivory/80 transition-colors hover:text-champagne"
        >
          ONE-X-DESTINY
        </Link>
        <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-[0.14em] text-ivory/40">
          Status 404 · Not Found
        </span>
      </header>

      {/* Centerpiece Content */}
      <section className="wrap relative z-10 my-auto py-16 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-champagne/30 bg-night-800/60 px-3.5 py-1 text-[0.6875rem] font-[family-name:var(--font-mono)] uppercase tracking-[0.18em] text-champagne backdrop-blur-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-champagne" />
            <span>Uncharted Coordinates</span>
          </div>

          <h1 className="font-[family-name:var(--font-display)] text-[clamp(2.75rem,6vw,4.75rem)] font-extralight leading-[1.05] tracking-tight text-ivory">
            The trail ends here.
          </h1>

          <p className="mx-auto mt-6 max-w-lg text-[1.0625rem] font-light leading-relaxed text-ivory/70 sm:text-[1.125rem]">
            Not every route is in our atlas. Some mountain passes close under fresh snowfall, river channels shift after the monsoon, and occasionally a coordinate leads to open silence.
          </p>

          <p className="mx-auto mt-3 max-w-md text-[0.9375rem] text-ivory/50">
            The six destinations are still where we left them. Take a breath, or step back onto the marked route.
          </p>

          {/* Direct, clean navigation */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/"
              className="btn btn-primary-night !h-12 !px-7 !text-[0.875rem]"
            >
              Return to home
            </Link>
            <Link
              href="/tours/"
              className="btn btn-ghost-night !h-12 !px-7 !text-[0.875rem]"
            >
              Explore journeys
            </Link>
          </div>
        </div>

        {/* Quiet Atlas Index Ledger */}
        <div className="mx-auto mt-20 max-w-3xl border-t border-night-line/80 pt-8">
          <div className="flex flex-col gap-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
            <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-[0.16em] text-ivory/40">
              Active Destinations
            </span>
            <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 sm:justify-end">
              {DESTINATIONS.map((d) => (
                <Link
                  key={d.slug}
                  href={`/destinations/${d.slug}/`}
                  className="font-[family-name:var(--font-mono)] text-[0.75rem] text-ivory/70 transition-colors hover:text-champagne"
                >
                  <span className="mr-1.5 text-champagne/60">{d.number}</span>
                  {d.city}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </section>

      {/* Bottom Footer Line */}
      <footer className="wrap border-t border-night-line/60 py-6 text-center sm:flex sm:items-center sm:justify-between sm:text-left">
        <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] text-ivory/40">
          ONEX Destiny · Six places across India, taken slowly
        </span>
        <span className="mt-2 block font-[family-name:var(--font-mono)] text-[0.6875rem] text-ivory/30 sm:mt-0">
          Ref: 00.0000° N, 00.0000° E
        </span>
      </footer>
    </main>
  );
}
