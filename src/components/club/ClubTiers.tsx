import React from "react";
import { Reveal } from "@/components/scroll/primitives";
import { CLUB_TIERS } from "@/data/club";

export function ClubTiers() {
  return (
    <section className="surface-paper bg-paper-100/50 section border-b border-paper-line" aria-labelledby="tiers-h">
      <div className="wrap grid gap-12">
        <Reveal className="grid gap-3">
          <p data-reveal-item className="t-meta text-crimson">
            Membership Structure
          </p>
          <h2 id="tiers-h" data-reveal-item className="t-display-m text-ink">
            How Membership Works
          </h2>
          <p data-reveal-item className="measure text-[1.0625rem] text-ink-muted">
            Membership is earned automatically through journeys, with privileges expanding over time.
          </p>
        </Reveal>

        {/* Responsive Tiers Matrix */}
        <div className="grid gap-6 lg:grid-cols-3">
          {CLUB_TIERS.map((tier) => (
            <div
              key={tier.id}
              className={`oxd-card relative flex flex-col ${
                tier.highlight
                  ? "!border-crimson/55 ring-1 ring-crimson/20 !shadow-[0_14px_38px_-10px_rgb(196_39_70/0.16)]"
                  : ""
              }`}
            >
              {tier.highlight && (
                <div className="absolute -top-3 left-6 z-10 rounded-full bg-crimson px-3 py-0.5 font-[family-name:var(--font-mono)] text-[0.625rem] font-bold uppercase tracking-[0.14em] text-ivory">
                  Core Tier
                </div>
              )}

              <div className="oxd-card__surface flex flex-1 flex-col justify-between border border-paper-line/45 bg-paper-50/40 p-5 sm:p-7">
                <div className="grid gap-5">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-[0.16em] text-crimson">
                        {tier.badge}
                      </span>
                    </div>
                    <h3 className="mt-1 font-[family-name:var(--font-display)] text-[1.65rem] font-light text-ink">
                      {tier.name}
                    </h3>
                    <p className="mt-1.5 text-xs text-ink-muted">
                      {tier.subtitle}
                    </p>
                  </div>

                  <div className="border-t border-paper-line pt-4">
                    <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ink-muted">
                      Qualification
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-crimson">
                      {tier.qualification}
                    </p>
                  </div>

                  <div className="border-t border-paper-line pt-4">
                    <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ink-muted mb-3">
                      Privileges Included
                    </p>
                    <ul className="grid gap-2.5">
                      {tier.features.map((feat, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-xs sm:text-[0.8125rem] leading-relaxed text-ink-soft">
                          <svg
                            viewBox="0 0 24 24"
                            className="mt-0.5 h-3.5 w-3.5 flex-none text-crimson"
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

                <div className="mt-7 border-t border-paper-line pt-5">
                  {tier.id === "explorer" ? (
                    <a href="/destinations/" className="btn btn-ghost-paper w-full text-center text-xs font-semibold">
                      Explore Destinations
                    </a>
                  ) : tier.id === "member" ? (
                    <a href="#join" className="btn btn-crimson w-full text-center text-xs font-semibold">
                      Request Member Invitation
                    </a>
                  ) : (
                    <a href="#join" className="btn btn-ghost-paper w-full text-center text-xs font-semibold">
                      Inquire for Patron Batch
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
