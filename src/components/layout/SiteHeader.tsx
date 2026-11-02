"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo, BrandIcon } from "@/components/brand/Logo";
import { Icon } from "@/components/ui/Icon";
import { OriginPicker } from "@/components/origin/OriginPicker";
import { getLenis } from "@/components/scroll/SmoothScroll";
import { PRIMARY_NAV, SECONDARY_NAV } from "@/lib/nav";
import { SITE } from "@/lib/site";
import { usePlanner } from "@/components/planner/PlannerContext";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href);
}

/** Pages that open on a full-bleed photograph: the header floats transparent over it. */
const OVERLAY = /^\/$|^\/destinations\/[^/]+\/?$|^\/(tours|vacations)\/[^/]+\/?$|^\/club\/?$/;

export function SiteHeader() {
  const pathname = usePathname() || "/";
  const overlay = OVERLAY.test(pathname);
  const { open: openPlanner } = usePlanner();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [menuTop, setMenuTop] = useState(64);
  const bar = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    let last = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          const y = window.scrollY;
          setScrolled(y > 40);
          if (y < 160) setHidden(false);
          else if (y > last + 6) setHidden(true);
          else if (y < last - 6) setHidden(false);
          last = y;
          ticking = false;
        });
        ticking = true;
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  useEffect(() => {
    const lenis = getLenis();
    document.documentElement.classList.toggle("lock-scroll", menuOpen);
    if (menuOpen) lenis?.stop();
    else lenis?.start();
    if (!menuOpen) return;
    setMenuTop(Math.round(bar.current?.getBoundingClientRect().bottom ?? 64));
    panel.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        toggle.current?.focus();
      }
      if (e.key === "Tab" && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>("a,button");
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          toggle.current?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      lenis?.start();
    };
  }, [menuOpen]);

  // Check whether we are on a dark theme editorial page like The Club
  const isClubPage = pathname === "/club" || pathname.startsWith("/club");

  // On overlay pages: transparent when at top
  // On club page: transparent at top, and dark luxury glass (never a white block) when scrolled
  const isTransparent = overlay && !scrolled && !menuOpen;
  const isNightHeader = isClubPage || isTransparent;

  return (
    <header
      ref={bar}
      data-hidden={hidden && !menuOpen}
      className={`z-50 overflow-x-clip transition-[transform,background-color,border-color,color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        overlay ? "fixed inset-x-0 top-0" : "sticky top-0"
      } ${hidden && !menuOpen ? "-translate-y-full" : "translate-y-0"} ${
        isTransparent
          ? "border-b border-transparent bg-transparent text-ivory"
          : isClubPage
          ? "border-b border-night-line bg-night-900/90 text-ivory backdrop-blur-md shadow-[0_4px_30px_rgba(0,0,0,0.5)]"
          : "border-b border-paper-line bg-white/95 text-ink backdrop-blur-md shadow-[0_1px_0_0_rgb(22_20_15/0.06)]"
      }`}
    >
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 flex h-16 lg:h-[72px] items-center justify-between gap-1.5 lg:gap-3 xl:gap-5 flex-nowrap min-w-0">
        {/* Left: nav */}
        <nav aria-label="Primary" className="hidden lg:flex flex-none items-center shrink-0">
          <ul className="flex items-center gap-0.5 xl:gap-1 whitespace-nowrap flex-nowrap shrink-0">
            {PRIMARY_NAV.slice(0, 3).map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href} className="shrink-0">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative inline-flex min-h-11 items-center px-1.5 lg:px-2 xl:px-2.5 text-[0.8125rem] font-semibold tracking-[0.02em] uppercase transition-colors whitespace-nowrap shrink-0 ${
                      isNightHeader
                        ? active ? "text-ivory" : "text-ivory/75 hover:text-ivory"
                        : active ? "text-ink" : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {item.label}
                    <span
                      aria-hidden
                      className={`absolute inset-x-1.5 lg:inset-x-2 xl:inset-x-2.5 bottom-2 h-px transition-transform duration-300 ${
                        isNightHeader ? "bg-ivory/60" : "bg-ink"
                      } ${active ? "scale-x-100" : "scale-x-0"}`}
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Center: wordmark */}
        <div className="flex flex-none items-center justify-start lg:justify-center px-1 lg:px-2 shrink-0">
          <Logo tone={isNightHeader ? "night" : "paper"} priority />
        </div>

        {/* Right: actions */}
        <div className="flex flex-1 items-center justify-end gap-1.5 lg:gap-2 xl:gap-3 min-w-0 flex-nowrap shrink-0">
          {/* Remaining nav on desktop */}
          <nav aria-label="Secondary nav" className="hidden lg:flex flex-none items-center shrink-0">
            <ul className="flex items-center gap-0.5 xl:gap-1 whitespace-nowrap flex-nowrap shrink-0">
              {PRIMARY_NAV.slice(3).map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href} className="shrink-0">
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`relative inline-flex min-h-11 items-center px-1.5 lg:px-2 xl:px-2.5 text-[0.8125rem] font-semibold tracking-[0.02em] uppercase transition-colors whitespace-nowrap shrink-0 ${
                        isNightHeader
                          ? active ? "text-ivory" : "text-ivory/75 hover:text-ivory"
                          : active ? "text-ink" : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {item.label}
                      <span
                        aria-hidden
                        className={`absolute inset-x-1.5 lg:inset-x-2 xl:inset-x-2.5 bottom-2 h-px transition-transform duration-300 ${
                          isNightHeader ? "bg-ivory/60" : "bg-ink"
                        } ${active ? "scale-x-100" : "scale-x-0"}`}
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="hidden min-[1140px]:block shrink-0 whitespace-nowrap">
            <OriginPicker compact tone={isNightHeader ? "night" : "paper"} />
          </div>

          {/* Plan a trip — opens the AI planner */}
          <button
            type="button"
            onClick={() => openPlanner()}
            className={`hidden shrink-0 items-center gap-2 rounded-full border px-2.5 py-1.5 text-[0.78125rem] font-semibold tracking-[0.02em] transition-all duration-200 sm:inline-flex xl:px-3.5 xl:py-2 xl:text-[0.8125rem] whitespace-nowrap ${
              isNightHeader
                ? "border-champagne/40 text-ivory bg-champagne/10 hover:border-champagne hover:bg-champagne/20"
                : "border-ink/20 text-ink hover:border-ink/50 hover:bg-paper-50"
            }`}
          >
            <BrandIcon tone={isNightHeader ? "night" : "paper"} size={13} className="shrink-0" />
            <span>Plan a trip</span>
          </button>

          <button
            ref={toggle}
            type="button"
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center lg:hidden ${
              isNightHeader ? "text-ivory" : "text-ink"
            }`}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <Icon name={menuOpen ? "close" : "menu"} size={22} />
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <div
        id="mobile-menu"
        ref={panel}
        hidden={!menuOpen}
        style={{ top: menuTop }}
        data-lenis-prevent
        className="fixed inset-x-0 bottom-0 z-40 overflow-y-auto border-t border-paper-line bg-white lg:hidden"
      >
        <div className="wrap flex min-h-full flex-col pb-10 pt-6">
          <div className="mb-6 md:hidden">
            <OriginPicker />
          </div>
          <nav aria-label="Menu">
            <ol className="grid">
              {PRIMARY_NAV.map((item, i) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href} className="border-b border-paper-line">
                    <Link
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className="group flex items-baseline gap-4 py-4"
                    >
                      <span className="t-meta w-6 text-ink-muted">{String(i + 1).padStart(2, "0")}</span>
                      <span className={`font-[family-name:var(--font-display)] text-[2.25rem] font-extralight leading-none ${active ? "text-terracotta" : "text-ink"}`}>
                        {item.label}
                      </span>
                      <span className="ml-auto hidden text-[0.8125rem] text-ink-muted min-[420px]:inline">{item.note}</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </nav>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-1">
            {SECONDARY_NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} onClick={() => setMenuOpen(false)} className="inline-flex min-h-11 items-center text-[0.9375rem] text-ink-muted hover:text-ink">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-auto pt-10 grid gap-3">
            <button
              type="button"
              onClick={() => { setMenuOpen(false); openPlanner(); }}
              className="btn btn-primary-paper w-full flex items-center justify-center gap-2"
            >
              <BrandIcon tone="night" size={16} className="shrink-0" />
              <span>Plan a trip with AI</span>
            </button>
            <Link href="/enquire/" onClick={() => setMenuOpen(false)} className="btn btn-ghost-paper w-full text-center">
              Send an enquiry
            </Link>
            <p className="t-meta mt-4 text-center text-ink-muted">{SITE.tagline}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
