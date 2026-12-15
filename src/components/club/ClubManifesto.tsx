import React from "react";
import { Reveal } from "@/components/scroll/primitives";

export function ClubManifesto() {
  return (
    <section className="surface-night section border-b border-night-line" aria-labelledby="manifesto-h">
      <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
        <Reveal className="grid content-start gap-4">
          <p data-reveal-item className="t-meta text-champagne">
            The Philosophy
          </p>
          <h2 id="manifesto-h" data-reveal-item className="t-display-m text-ivory">
            Why we don’t do <br />
            <em className="font-normal italic text-champagne">points, tiers, or plastic cards.</em>
          </h2>
        </Reveal>

        <Reveal className="grid gap-6 text-[1.0625rem] leading-relaxed text-ivory/85">
          <p data-reveal-item>
            Modern travel clubs have turned journeys into accounting exercises: expiring airline miles,
            tier qualifying thresholds, and laminated cards that promise everything and deliver a generic
            room overlooking the air conditioning unit.
          </p>
          <p data-reveal-item>
            <strong>The One X Destiny Club is the opposite of that.</strong> It exists for one reason: to protect the
            quality of our departures for the people who actually care about how they travel. We cap every
            hosted group at 20 travellers, often fewer, so you never feel like a tour bus. We book our friends into the
            highest category suites in boutique havelis before the internet finds them. And we give you a direct,
            unmediated line to the person who designed your route.
          </p>
          <div data-reveal-item className="grid gap-4 border-l-2 border-champagne/40 pl-6 pt-2 italic text-ivory">
            <p>
              &ldquo;The luxury of travel isn’t a complimentary cocktail. It’s sitting in Patwon ki Haveli before
              the town wakes up, with a host who knows which stone carver signed the doorway.&rdquo;
            </p>
            <p className="not-italic font-[family-name:var(--font-mono)] text-[0.75rem] uppercase tracking-wider text-champagne">
              — The One X Destiny way
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
