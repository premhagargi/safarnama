"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";

export type Door = {
  title: string;
  href: string;
  line: string;
  meta: string;
  image: string;
  cta: string;
};

/**
 * The four things we do, as one quiet list.
 * Phones: each row is a photo and its words side by side, so all four fit
 * in about one screen. Desktop: the list on the left; the photo beside it
 * follows whichever row you point at or tab to.
 */
export function SocietyIndex({ doors }: { doors: Door[] }) {
  const [active, setActive] = useState(0);

  return (
    <div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
      <ul className="grid">
        {doors.map((d, i) => {
          const on = active === i;
          return (
            <li key={d.href} className="border-b border-paper-line/70 last:border-b-0 lg:border-b lg:last:border-b">
              <Link
                href={d.href}
                aria-label={`${d.title}: ${d.cta.toLowerCase()}`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                className="group grid grid-cols-[6.5rem_1fr] items-center gap-4 py-4 sm:grid-cols-[8rem_1fr] sm:gap-5 lg:grid-cols-[1fr_auto] lg:gap-8 lg:py-7"
              >
                {/* Phones and tablets: the photo sits beside its words */}
                <span className="relative block aspect-[4/5] overflow-hidden rounded-[14px] bg-paper-100 lg:hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`${d.image}-sm.webp`}
                    alt=""
                    width={480}
                    height={600}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                </span>

                <span className="grid min-w-0 gap-1.5 lg:gap-2">
                  <span className="flex items-center justify-between gap-3 lg:block">
                    <span
                      className={`font-[family-name:var(--font-display)] text-[1.75rem] font-light leading-[1.05] text-ink transition-colors duration-300 sm:text-[2rem] lg:text-[clamp(2.4rem,3.6vw,3.25rem)] lg:font-extralight ${
                        on ? "lg:text-ink" : "lg:text-ink/50 lg:group-hover:text-ink"
                      }`}
                    >
                      {d.title}
                    </span>
                    <Icon name="chevronRight" size={18} className="shrink-0 text-ink-muted transition-transform duration-200 group-active:translate-x-0.5 lg:hidden" />
                  </span>
                  <span className={`text-[0.9375rem] leading-snug text-ink-soft lg:max-w-[44ch] lg:leading-relaxed lg:transition-colors ${on ? "" : "lg:text-ink-muted"}`}>
                    {d.line}
                  </span>
                  <span className="text-[0.8125rem] text-ink-muted">{d.meta}</span>
                </span>

                {/* Desktop: the way in shows on the row you're on */}
                <span
                  aria-hidden
                  className={`hidden items-center gap-2 text-[0.9375rem] font-medium text-crimson transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.2,0,0,1)] lg:inline-flex ${
                    on ? "translate-x-0 opacity-100" : "-translate-x-1.5 opacity-0 group-hover:translate-x-0 group-hover:opacity-100"
                  }`}
                >
                  {d.cta}
                  <Icon name="arrow" size={16} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Desktop photo, held beside the list; nothing written over it */}
      <div className="relative hidden lg:block">
        <div className="sticky top-28">
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[20px] bg-paper-100">
            {doors.map((d, i) => (
              <div
                key={d.href}
                aria-hidden
                className="absolute inset-0 transition-opacity duration-500 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none"
                style={{ opacity: active === i ? 1 : 0 }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`${d.image}.webp`}
                  srcSet={`${d.image}-sm.webp 960w, ${d.image}.webp 2000w`}
                  sizes="40vw"
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
