import React from "react";
import { Reveal } from "@/components/scroll/primitives";
import { CLUB_ARTEFACTS } from "@/data/club";

export function ClubArtefacts() {
  return (
    <section className="surface-night section border-b border-night-line" aria-labelledby="artefacts-h">
      <div className="wrap grid gap-14">
        <Reveal className="grid gap-4">
          <p data-reveal-item className="t-meta text-champagne">
            Tactile Privileges
          </p>
          <h2 id="artefacts-h" data-reveal-item className="t-display-m">
            Physical artefacts, <br />
            <em className="font-normal italic text-champagne">not digital badges.</em>
          </h2>
          <p data-reveal-item className="measure text-[1.0625rem] text-ivory-muted">
            We don’t award pixels or digital checkmarks. Every completed journey adds to a physical archive that lives on your shelf and travels on your luggage.
          </p>
        </Reveal>

        <div className="grid gap-px border border-night-line bg-night-line md:grid-cols-3">
          {CLUB_ARTEFACTS.map((item) => (
            <article
              key={item.id}
              className="group relative flex flex-col justify-between bg-night-900 p-8 transition-colors duration-300 hover:bg-night-800"
            >
              <div className="grid gap-5">
                <div className="flex items-center justify-between">
                  <span className="font-[family-name:var(--font-mono)] text-[2rem] font-extralight text-champagne">
                    {item.number}
                  </span>
                  <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ivory-muted">
                    Artefact
                  </span>
                </div>

                <h3 className="font-[family-name:var(--font-display)] text-[1.375rem] font-light text-ivory transition-colors group-hover:text-champagne">
                  {item.title}
                </h3>

                <p className="font-[family-name:var(--font-mono)] text-[0.75rem] uppercase tracking-wider text-champagne/80">
                  {item.material}
                </p>

                <p className="text-[0.9375rem] leading-relaxed text-ivory-muted">
                  {item.description}
                </p>
              </div>

              <div className="mt-8 border-t border-night-line pt-4">
                <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-ivory/40">
                  Standard Issue · Hand Crafted
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
