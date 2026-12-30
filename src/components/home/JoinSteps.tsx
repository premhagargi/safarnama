"use client";

import { useEffect, useRef } from "react";
import { withGsap } from "@/lib/gsap-later";

type Step = { step: string; title: string; line: string };

/**
 * How joining works, as three steps joined by a line that draws itself as
 * the steps scroll up the screen. Each step brightens once the line reaches
 * it. Phones: the line runs down the left; wider screens: across the top.
 * Without script or with reduced motion, every step shows at full strength.
 */
export function JoinSteps({ steps }: { steps: Step[] }) {
  const ref = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = ref.current;
    if (!list || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const items = Array.from(list.querySelectorAll<HTMLElement>("[data-step]"));
    const paint = (p: number) => {
      list.style.setProperty("--p", p.toFixed(3));
      items.forEach((item, i) => {
        // A step lights up when the line has reached it.
        const reached = steps.length < 2 ? true : p >= i / (steps.length - 1) - 0.02;
        item.dataset.on = String(reached);
      });
    };
    return withGsap(({ ScrollTrigger }) => {
      const st = ScrollTrigger.create({
        trigger: list,
        start: "top 78%",
        end: "bottom 62%",
        onUpdate: (self) => paint(self.progress),
        onRefresh: (self) => paint(self.progress),
      });
      paint(st.progress);
      return () => {
        st.kill();
        list.style.removeProperty("--p");
        items.forEach((item) => delete item.dataset.on);
      };
    });
  }, [steps.length]);

  return (
    <ol ref={ref} className="relative grid gap-5 pl-8 md:grid-cols-3 md:gap-6 md:pl-0 md:pt-10">
      {/* The track and the drawn line */}
      <span aria-hidden className="absolute bottom-6 left-[11px] top-[35px] w-px bg-paper-line md:bottom-auto md:left-[35px] md:right-[calc((100%_-_48px)/3_-_35px)] md:top-[11px] md:h-px md:w-auto" />
      <span
        aria-hidden
        className="join-line absolute bottom-6 left-[10.5px] top-[35px] w-[2px] bg-crimson md:bottom-auto md:left-[35px] md:right-[calc((100%_-_48px)/3_-_35px)] md:top-[10.5px] md:h-[2px] md:w-auto"
      />
      {steps.map((w) => (
        <li key={w.step} data-step className="join-step relative flex">
          <span
            aria-hidden
            className="absolute -left-8 top-6 grid h-[23px] w-[23px] place-items-center rounded-full border-2 border-crimson bg-paper-50 md:left-6 md:-top-10"
          >
            <span className="h-2 w-2 rounded-full bg-crimson" />
          </span>
          <div className="oxd-card flex flex-1">
            <div className="oxd-card__surface grid flex-1 content-start gap-4 border border-paper-line/45 bg-paper-50/45 p-6 lg:p-8">
              <span className="font-[family-name:var(--font-display)] text-[3.5rem] font-extralight italic leading-none text-crimson">{w.step}</span>
              <span className="t-heading-l text-ink">{w.title}</span>
              <p className="text-[0.975rem] leading-relaxed text-ink-muted">{w.line}</p>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
