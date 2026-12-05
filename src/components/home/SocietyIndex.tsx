"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";

export type Door = {
  number: string;
  title: string;
  href: string;
  line: string;
  meta: string;
  image: string;
  cta: string;
};

/**
 * "Four doors into the society": the products presented as one house.
 * Desktop: an editorial index — hover or focus a row and the photograph
 * beside it changes. Mobile: stacked cards, each with its own picture.
 */
export function SocietyIndex({ doors }: { doors: Door[] }) {
  const [active, setActive] = useState(0);

  return (
    <div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
      <ol className="grid border-t border-paper-line">
        {doors.map((d, i) => (
          <li key={d.href} className="border-b border-paper-line">
            <Link
              href={d.href}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              className="group grid gap-4 py-6 lg:grid-cols-[3.5rem_1fr_auto] lg:items-center lg:gap-6 lg:py-8"
            >
              {/* Mobile picture — zero text on image */}
              <span className="oxd-card block lg:hidden">
                <span className="oxd-card__media block aspect-[16/10] w-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`${d.image}-sm.webp`} alt="" loading="lazy" className="h-full w-full object-cover" />
                </span>
              </span>

              <span className={`t-meta hidden transition-colors lg:block ${active === i ? "text-crimson" : "text-ink-muted"}`}>
                {d.number}
              </span>
              <span className="grid gap-2">
                <span className="flex items-baseline gap-3">
                  <span className="t-meta text-crimson lg:hidden">{d.number}</span>
                  <span
                    className={`font-[family-name:var(--font-display)] text-[clamp(2.2rem,4.4vw,3.6rem)] font-extralight leading-none transition-[color,transform] duration-500 ${
                      active === i ? "text-ink lg:translate-x-1" : "text-ink/55 group-hover:text-ink"
                    }`}
                  >
                    {d.title}
                  </span>
                </span>
                <span className={`max-w-[46ch] text-[0.975rem] leading-relaxed transition-colors ${active === i ? "text-ink-soft" : "text-ink-muted"}`}>
                  {d.line}
                </span>
                <span className="t-meta text-ink-muted/75">{d.meta}</span>
              </span>
              <span className="inline-flex items-center gap-2 text-[0.8125rem] font-semibold uppercase tracking-[0.12em] text-crimson">
                <span className="lg:sr-only">{d.cta}</span>
                <span
                  className={`grid h-11 w-11 place-items-center rounded-full border transition-colors duration-500 ${
                    active === i ? "border-crimson bg-crimson text-ivory" : "border-paper-line bg-paper-0 text-ink"
                  }`}
                >
                  <Icon name="arrow" size={18} />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>

      {/* Desktop picture, sticky beside the index — zero text overlaid on photo */}
      <div className="relative hidden lg:block">
        <div className="oxd-card sticky top-28">
          <div className="oxd-card__media aspect-[4/5] w-full">
            {doors.map((d, i) => (
              <div
                key={d.href}
                aria-hidden
                className="absolute inset-0 transition-[opacity,transform] duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)]"
                style={{ opacity: active === i ? 1 : 0, transform: active === i ? "scale(1)" : "scale(1.04)" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`${d.image}.webp`}
                  srcSet={`${d.image}-sm.webp 960w, ${d.image}.webp 2000w`}
                  sizes="40vw"
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
            ))}
          </div>
          <div className="flex items-baseline justify-between gap-4 px-2.5 pb-1.5 pt-3">
            <p className="font-[family-name:var(--font-display)] text-lg font-medium leading-tight text-ink">
              {doors[active].title}
            </p>
            <p className="t-meta text-right text-ink-muted">{doors[active].meta}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
