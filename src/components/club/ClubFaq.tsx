import React from "react";
import { Reveal } from "@/components/scroll/primitives";
import { Faq } from "@/components/ui/Faq";
import { CLUB_FAQS } from "@/data/club";

export function ClubFaq() {
  return (
    <section className="surface-paper section" aria-labelledby="faq-h">
      <div className="wrap grid gap-12">
        <Reveal className="grid gap-4">
          <p data-reveal-item className="t-meta text-brass">
            Frequently Asked Questions
          </p>
          <h2 id="faq-h" data-reveal-item className="t-display-m">
            Clear rules, <br />
            <em className="font-normal italic">no fine print.</em>
          </h2>
          <p data-reveal-item className="measure text-[1.0625rem] text-ink-muted">
            Everything you need to know about joining The One X Destiny Club, how journey credits are applied, and companion privileges.
          </p>
        </Reveal>

        <div className="max-w-3xl">
          <Faq items={CLUB_FAQS} />
        </div>
      </div>
    </section>
  );
}
