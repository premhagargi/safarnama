import React from "react";
import { Reveal } from "@/components/scroll/primitives";
import { CLUB_PERKS } from "@/data/club";

export function ClubPerks() {
  return (
    <section className="surface-paper section border-b border-paper-line" aria-labelledby="perks-h">
      <div className="wrap grid gap-14">
        <Reveal className="grid gap-4">
          <p data-reveal-item className="t-meta text-brass">
            Privileges & Benefits
          </p>
          <h2 id="perks-h" data-reveal-item className="t-display-m">
            Six privileges that actually change <br />
            <em className="font-normal italic">how you travel.</em>
          </h2>
          <p data-reveal-item className="measure text-[1.0625rem] text-ink-muted">
            Grounded hospitality, tangible flexibility, and insider access across India’s most compelling landscapes.
          </p>
        </Reveal>

        {/* 6-Grid Feature Cards */}
        <div className="grid gap-px border border-paper-line bg-paper-line md:grid-cols-2 lg:grid-cols-3">
          {CLUB_PERKS.map((perk, idx) => (
            <article
              key={perk.id}
              className="group relative flex flex-col justify-between bg-paper-0 p-8 transition-colors duration-300 hover:bg-white"
            >
              <div className="grid gap-5">
                <div className="flex items-center justify-between">
                  <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-[0.14em] text-brass">
                    {perk.tag}
                  </span>
                  <span className="font-[family-name:var(--font-mono)] text-[1rem] font-light text-ink-muted/50">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                </div>

                <h3 className="font-[family-name:var(--font-display)] text-[1.375rem] font-medium leading-tight text-ink transition-colors group-hover:text-brass">
                  {perk.title}
                </h3>

                <p className="text-[0.9375rem] font-medium text-ink/90">
                  {perk.summary}
                </p>

                <p className="text-[0.875rem] leading-relaxed text-ink-muted">
                  {perk.detail}
                </p>
              </div>

              <div className="mt-8 border-t border-paper-line/60 pt-4">
                <span className="inline-flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ink/60">
                  <span className="h-1 w-1 rounded-full bg-brass" />
                  Guaranteed Member Benefit
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
