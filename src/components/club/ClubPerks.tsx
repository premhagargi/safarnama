import React from "react";
import { Reveal } from "@/components/scroll/primitives";
import { CLUB_PERKS } from "@/data/club";

export function ClubPerks() {
  return (
    <section className="surface-paper section border-b border-paper-line" aria-labelledby="perks-h">
      <div className="wrap grid gap-12">
        <Reveal className="grid gap-3">
          <p data-reveal-item className="t-meta text-brass">
            Privileges & Benefits
          </p>
          <h2 id="perks-h" data-reveal-item className="t-display-m">
            Member Privileges
          </h2>
          <p data-reveal-item className="measure text-[1.0625rem] text-ink-muted">
            Grounded benefits that apply automatically across our hosted tours and stays.
          </p>
        </Reveal>

        {/* 6-Grid Feature Cards */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {CLUB_PERKS.map((perk, idx) => (
            <article
              key={perk.id}
              className="oxd-card oxd-card--interactive group relative flex flex-col"
            >
              <div className="oxd-card__surface flex flex-1 flex-col justify-between border border-paper-line/45 bg-paper-50/40 p-6 sm:p-7">
                <div className="grid gap-4">
                  <div className="flex items-center justify-between">
                    <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-[0.14em] text-brass font-medium">
                      {perk.tag}
                    </span>
                    <span className="font-[family-name:var(--font-mono)] text-[0.875rem] font-light text-ink-muted/50">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                  </div>

                  <h3 className="font-[family-name:var(--font-display)] text-[1.25rem] sm:text-[1.35rem] font-medium leading-snug text-ink transition-colors group-hover:text-brass">
                    {perk.title}
                  </h3>

                  <p className="text-[0.9375rem] leading-relaxed text-ink-muted">
                    {perk.summary}
                  </p>
                </div>

                <div className="mt-6 border-t border-paper-line/60 pt-4">
                  <span className="inline-flex items-center gap-2 font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ink/70">
                    <span className="h-1 w-1 rounded-full bg-brass" />
                    Guaranteed Member Benefit
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
