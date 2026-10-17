import { Meridian } from "@/components/ui/primitives";

/**
 * Travel · Collect · Belong — three words anchored to three objects
 * (plan §3, homepage section 3): a route drawing itself, a card turning,
 * a member number. Laid out as a ledger, not three equal feature tiles.
 */
export function Loop() {
  return (
    <section className="surface-night section border-t border-night-line" aria-labelledby="loop-title">
      <div className="wrap">
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-end lg:gap-20">
          <div className="gsap-rise grid gap-5">
            <Meridian lead end>How it works</Meridian>
            <h2 id="loop-title" className="t-display-m">
              Travel. Collect. <em className="font-normal italic text-champagne">Belong.</em>
            </h2>
          </div>
          <p className="gsap-rise t-body-l measure text-ivory-muted">
            You choose a date and the city you leave from. We handle the rest: transit, stay, the people on the ground, the details. On the last evening, your Host hands you a card with your name and number on it.
          </p>
        </div>

        <ol className="mt-16 grid border-t border-night-line lg:mt-24">
          {/* 01 — Travel: the route */}
          <li className="grid gap-6 border-b border-night-line py-10 md:grid-cols-[120px_1fr_1.1fr] md:items-center md:gap-10 lg:py-14">
            <span className="t-meta text-champagne">01</span>
            <div className="grid gap-3">
              <h3 className="t-heading-l">Travel</h3>
              <p className="measure text-ivory-muted">Fixed dates, overnight transit from your city, a Host who knows the place. Nothing to plan.</p>
            </div>
            <svg viewBox="0 0 520 140" className="gsap-draw h-auto w-full max-w-[520px] text-champagne" aria-hidden>
              <path d="M10 110 C80 110 90 40 160 50 S260 120 320 80 S420 20 510 30" fill="none" stroke="currentColor" strokeWidth="1.4" style={{ ["--len" as string]: 640 }} />
              <path d="M10 126 H510" stroke="currentColor" strokeWidth=".6" opacity=".25" />
              {[
                [10, 110, "BLR"],
                [160, 50, "21:30"],
                [320, 80, "07:00"],
                [510, 30, "HYD"],
              ].map(([x, y, t]) => (
                <g key={String(t)}>
                  <circle cx={x as number} cy={y as number} r="4.5" fill="#0B0A08" stroke="currentColor" strokeWidth="1.2" />
                  <text x={x as number} y={(y as number) - 14} textAnchor="middle" fill="#A39C8F" fontSize="11" fontFamily="var(--font-mono)" letterSpacing=".08em">
                    {t}
                  </text>
                </g>
              ))}
            </svg>
          </li>

          {/* 02 — Collect: the card */}
          <li className="grid gap-6 border-b border-night-line py-10 md:grid-cols-[120px_1fr_1.1fr] md:items-center md:gap-10 lg:py-14">
            <span className="t-meta text-champagne">02</span>
            <div className="grid gap-3">
              <h3 className="t-heading-l">Collect</h3>
              <p className="measure text-ivory-muted">Every completed trip ends with a numbered card — printed, foiled, handed over in person — and its twin on your phone.</p>
            </div>
            <div className="flex items-center gap-4" aria-hidden>
              {["007", "003", "005"].map((n, i) => (
                <div
                  key={n}
                  className="grid aspect-[63/88] w-[84px] content-between border border-champagne/50 bg-night-800 p-2.5 shadow-[0_18px_40px_rgb(0_0_0/0.5)] sm:w-[104px]"
                  style={{ transform: `rotate(${(i - 1) * 6}deg) translateY(${i === 1 ? -8 : 0}px)` }}
                >
                  <span className="t-meta !text-[0.5625rem] text-ivory/60">ONE-X</span>
                  <span className="font-[family-name:var(--font-mono)] text-[1.35rem] leading-none text-champagne">{n}</span>
                  <span className="h-px bg-champagne/60" />
                </div>
              ))}
            </div>
          </li>

          {/* 03 — Belong: the member number */}
          <li className="grid gap-6 border-b border-night-line py-10 md:grid-cols-[120px_1fr_1.1fr] md:items-center md:gap-10 lg:py-14">
            <span className="t-meta text-champagne">03</span>
            <div className="grid gap-3">
              <h3 className="t-heading-l">Belong</h3>
              <p className="measure text-ivory-muted">Your first trip gives you a member number. It stays yours, it goes on every card, and it will matter when the Club opens.</p>
            </div>
            <div className="grid gap-2">
              <span className="t-meta text-ivory-muted">ONE-X-DESTINY · Member</span>
              <span className="font-[family-name:var(--font-mono)] text-[clamp(2rem,6vw,3.75rem)] leading-none tracking-[0.04em] text-ivory">
                OXD<span className="text-champagne">-</span>000037
              </span>
              <span className="t-meta text-ivory-muted">Earned, never sold</span>
            </div>
          </li>
        </ol>
      </div>
    </section>
  );
}
