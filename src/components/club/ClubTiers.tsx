import React from "react";
import { Reveal } from "@/components/scroll/primitives";
import { CLUB_TIERS } from "@/data/club";

export function ClubTiers() {
  return (
    <section className="surface-night section border-b border-night-line" aria-labelledby="tiers-h">
      <div className="wrap grid gap-14">
        <Reveal className="grid gap-4">
          <p data-reveal-item className="t-meta text-champagne">
            The Fellowship
          </p>
          <h2 id="tiers-h" data-reveal-item className="t-display-m">
            Three levels of belonging, <br />
            <em className="font-normal italic text-champagne">earned by journeying.</em>
          </h2>
          <p data-reveal-item className="measure text-[1.0625rem] text-ivory-muted">
            You don’t buy a status tier. You take journeys, return with stories, and your privileges grow with every circuit.
          </p>
        </Reveal>

        {/* Responsive Tiers Matrix */}
        <div className="grid gap-6 lg:grid-cols-3">
          {CLUB_TIERS.map((tier) => (
            <div
              key={tier.id}
              className={`relative flex flex-col justify-between rounded-xl border p-7 sm:p-9 transition-all duration-300 ${
                tier.highlight
                  ? "border-champagne/60 bg-night-800/80 shadow-[0_12px_40px_rgba(199,168,107,0.12)] ring-1 ring-champagne/30"
                  : "border-night-line bg-night-900/60"
              }`}
            >
              {tier.highlight && (
                <div className="absolute -top-3.5 left-8 rounded-full border border-champagne/50 bg-champagne px-3 py-0.5 font-[family-name:var(--font-mono)] text-[0.625rem] font-bold uppercase tracking-[0.14em] text-night-900">
                  Most Popular
                </div>
              )}

              <div className="grid gap-6">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-[0.16em] text-champagne">
                      {tier.badge}
                    </span>
                  </div>
                  <h3 className="mt-1 font-[family-name:var(--font-display)] text-[1.75rem] font-light text-ivory">
                    {tier.name}
                  </h3>
                  <p className="mt-2 text-[0.875rem] text-ivory-muted">
                    {tier.subtitle}
                  </p>
                </div>

                <div className="border-t border-night-line pt-4">
                  <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ivory-muted">
                    Qualification
                  </p>
                  <p className="mt-0.5 text-[0.875rem] font-medium text-champagne">
                    {tier.qualification}
                  </p>
                </div>

                <div className="border-t border-night-line pt-5">
                  <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ivory-muted mb-3">
                    Privileges Included
                  </p>
                  <ul className="grid gap-3">
                    {tier.features.map((feat, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-[0.875rem] leading-relaxed text-ivory/90">
                        <svg
                          viewBox="0 0 24 24"
                          className="mt-0.5 h-4 w-4 flex-none text-champagne"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-8 border-t border-night-line pt-6">
                {tier.id === "explorer" ? (
                  <a href="/destinations/" className="btn btn-ghost-night w-full text-center">
                    Explore Destinations
                  </a>
                ) : tier.id === "member" ? (
                  <a href="#join" className="btn btn-primary-night w-full text-center">
                    Request Member Invitation
                  </a>
                ) : (
                  <a href="#join" className="btn btn-ghost-night w-full text-center">
                    Inquire for Patron Batch
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
