import React from "react";
import { Reveal } from "@/components/scroll/primitives";
import { CLUB_ARTEFACTS } from "@/data/club";

export function ClubArtefacts() {
  return (
    <section className="surface-paper section border-b border-paper-line" aria-labelledby="artefacts-h">
      <div className="wrap grid gap-14">
        <Reveal className="grid gap-4">
          <p data-reveal-item className="t-meta text-crimson">
            Tactile Privileges
          </p>
          <h2 id="artefacts-h" data-reveal-item className="t-display-m text-ink">
            Physical artefacts, <br />
            <em className="font-normal italic text-crimson">not digital badges.</em>
          </h2>
          <p data-reveal-item className="measure text-[1.0625rem] text-ink-muted">
            We don’t award pixels or digital checkmarks. Every completed journey adds to a physical archive that lives on your shelf and travels on your luggage.
          </p>
        </Reveal>

        <div className="grid gap-6 md:grid-cols-3">
          {CLUB_ARTEFACTS.map((item) => (
            <article
              key={item.id}
              className="oxd-card oxd-card--interactive group relative flex flex-col"
            >
              <div className="oxd-card__surface flex flex-1 flex-col justify-between border border-paper-line/45 bg-paper-50/40 p-6 sm:p-7">
                <div className="grid gap-5">
                  <div className="flex items-center justify-between">
                    <span className="font-[family-name:var(--font-mono)] text-[2rem] font-extralight text-crimson">
                      {item.number}
                    </span>
                    <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ink-muted">
                      Artefact
                    </span>
                  </div>

                  <h3 className="font-[family-name:var(--font-display)] text-[1.375rem] font-light text-ink transition-colors group-hover:text-crimson">
                    {item.title}
                  </h3>

                  <p className="font-[family-name:var(--font-mono)] text-[0.75rem] uppercase tracking-wider text-crimson">
                    {item.material}
                  </p>

                  <p className="text-[0.9375rem] leading-relaxed text-ink-muted">
                    {item.description}
                  </p>
                </div>

                <div className="mt-8 border-t border-paper-line pt-4">
                  <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ink-muted/70">
                    Standard Issue · Hand Crafted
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
