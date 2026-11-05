"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Logo, BrandIcon } from "@/components/brand/Logo";
import { Icon } from "@/components/ui/Icon";
import { OriginPicker } from "@/components/origin/OriginPicker";
import { getLenis } from "@/components/scroll/SmoothScroll";
import { COLLECTION_NAV, MEMBERS_NAV, PRIMARY_NAV, SECONDARY_NAV } from "@/lib/nav";
import { SITE } from "@/lib/site";
import { usePlanner } from "@/components/planner/PlannerContext";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href);
}

/** Pages that open on a full-bleed photograph: the header floats transparent over it. */
const OVERLAY =
  /^\/$|^\/destinations\/[^/]+\/?$|^\/(tours|vacations)\/[^/]+\/?$|^\/(club|gatherings|members)\/?$/;
/** Dark editorial pages: the header stays night-toned even once scrolled. */
const NIGHT_PAGES = /^\/(club|gatherings|members)(\/|$)/;

const linkBase =
  "relative inline-flex min-h-11 items-center px-2 xl:px-3 text-[0.78rem] font-semibold tracking-[0.14em] uppercase transition-colors whitespace-nowrap";

export function SiteHeader() {
  const pathname = usePathname() || "/";
  const overlay = OVERLAY.test(pathname);
  const nightPage = NIGHT_PAGES.test(pathname);
  const { open: openPlanner } = usePlanner();

  const [menuOpen, setMenuOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [mounted, setMounted] = useState(false);

  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setMounted(true), []);

  // Any navigation closes everything.
  useEffect(() => {
    setMenuOpen(false);
    setCollectionOpen(false);
  }, [pathname]);

  // Scroll state: solid after 40px; hide on scroll down, reveal on scroll up.
  useEffect(() => {
    let last = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 40);
        if (y < 160) setHidden(false);
        else if (y > last + 6) {
          setHidden(true);
          setCollectionOpen(false);
        } else if (y < last - 6) setHidden(false);
        last = y;
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  const closeMenu = useCallback((returnFocus = true) => {
    setMenuOpen(false);
    if (returnFocus) requestAnimationFrame(() => toggle.current?.focus());
  }, []);

  // Mobile menu: lock scroll, focus the panel, trap Tab, Esc to close.
  useEffect(() => {
    const lenis = getLenis();
    document.documentElement.classList.toggle("lock-scroll", menuOpen);
    if (!menuOpen) {
      lenis?.start();
      return;
    }
    lenis?.stop();
    const raf = requestAnimationFrame(() =>
      panel.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus()
    );
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu();
      if (e.key === "Tab" && panel.current) {
        const f = Array.from(panel.current.querySelectorAll<HTMLElement>("a[href],button:not([disabled]),select"));
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    // Back to desktop width with the menu open: just close it.
    const mq = window.matchMedia("(min-width: 1024px)");
    const onMq = () => mq.matches && setMenuOpen(false);
    mq.addEventListener("change", onMq);
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      mq.removeEventListener("change", onMq);
      document.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("lock-scroll");
      lenis?.start();
    };
  }, [menuOpen, closeMenu]);

  // Desktop Collection panel: Esc closes.
  useEffect(() => {
    if (!collectionOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setCollectionOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [collectionOpen]);

  const openCollection = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setCollectionOpen(true);
  };
  const closeCollectionSoon = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setCollectionOpen(false), 160);
  };

  const isTransparent = overlay && !scrolled && !collectionOpen;
  const night = nightPage || isTransparent || collectionOpen;
  const collectionActive = COLLECTION_NAV.some((i) => isActive(pathname, i.href));

  const linkTone = (active: boolean) =>
    night ? (active ? "text-ivory" : "text-ivory/70 hover:text-ivory") : active ? "text-ink" : "text-ink-muted hover:text-ink";
  const underline = (active: boolean) =>
    `absolute inset-x-2 xl:inset-x-3 bottom-2 h-px origin-left transition-transform duration-500 ${
      night ? "bg-champagne" : "bg-ink"
    } ${active ? "scale-x-100" : "scale-x-0"}`;

  return (
    <>
      <header
        data-hidden={hidden && !menuOpen}
        onMouseLeave={closeCollectionSoon}
        className={`z-50 transition-[transform,background-color,border-color,color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          overlay ? "fixed inset-x-0 top-0" : "sticky top-0"
        } ${hidden && !menuOpen && !collectionOpen ? "-translate-y-full" : "translate-y-0"} ${
          isTransparent
            ? "border-b border-transparent bg-transparent text-ivory"
            : night
            ? "border-b border-night-line bg-night-900/92 text-ivory backdrop-blur-md"
            : "border-b border-paper-line bg-paper-0/95 text-ink backdrop-blur-md"
        }`}
      >
        {/* Legibility scrim over photography — taller than the bar, so it has no visible edge. */}
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-x-0 top-0 -z-10 h-36 bg-gradient-to-b from-night-900/60 via-night-900/20 to-transparent transition-opacity duration-500 ${
            isTransparent ? "opacity-100" : "opacity-0"
          }`}
        />
        <div className="mx-auto grid h-16 w-full max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 sm:px-6 lg:h-[76px] lg:px-8 xl:px-12">
          {/* Left: The Collection + Gatherings + Club (desktop) / logo (mobile) */}
          <nav aria-label="Primary" className="hidden items-center lg:flex">
            <button
              type="button"
              aria-expanded={collectionOpen}
              aria-controls="collection-panel"
              onMouseEnter={openCollection}
              onClick={() => setCollectionOpen((o) => !o)}
              className={`${linkBase} gap-1.5 ${linkTone(collectionActive || collectionOpen)}`}
            >
              The Collection
              <Icon
                name="chevron"
                size={14}
                className={`transition-transform duration-300 ${collectionOpen ? "rotate-180" : ""}`}
              />
              <span aria-hidden className={underline(collectionActive)} />
            </button>
            {PRIMARY_NAV.slice(0, 2).map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onMouseEnter={closeCollectionSoon}
                  aria-current={active ? "page" : undefined}
                  className={`${linkBase} ${linkTone(active)}`}
                >
                  {item.label}
                  <span aria-hidden className={underline(active)} />
                </Link>
              );
            })}
          </nav>
          <div className="lg:hidden">
            <Logo tone={night ? "night" : "paper"} size="sm" priority />
          </div>

          {/* Centre: wordmark (desktop) */}
          <div className="hidden justify-center lg:flex">
            <Logo tone={night ? "night" : "paper"} priority />
          </div>
          <div className="lg:hidden" />

          {/* Right */}
          <div className="flex items-center justify-end gap-1 lg:gap-2">
            <nav aria-label="Secondary" className="hidden items-center lg:flex">
              {[...PRIMARY_NAV.slice(2), MEMBERS_NAV].map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`${linkBase} ${linkTone(active)}`}
                  >
                    {item.label}
                    <span aria-hidden className={underline(active)} />
                  </Link>
                );
              })}
            </nav>

            <div className="hidden shrink-0 min-[1240px]:block">
              <OriginPicker compact tone={night ? "night" : "paper"} />
            </div>

            <button
              type="button"
              onClick={() => openPlanner()}
              className={`hidden shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-[0.75rem] font-semibold uppercase tracking-[0.12em] transition-colors duration-300 sm:inline-flex ${
                night
                  ? "border-champagne/50 bg-champagne/10 text-ivory hover:border-champagne hover:bg-champagne/20"
                  : "border-ink/25 text-ink hover:border-ink/60"
              }`}
            >
              <BrandIcon tone={night ? "night" : "paper"} size={13} className="shrink-0" />
              Concierge
            </button>

            <button
              ref={toggle}
              type="button"
              className={`-mr-2 inline-flex h-11 items-center gap-2.5 px-2 lg:hidden ${night ? "text-ivory" : "text-ink"}`}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label="Open menu"
              onClick={() => setMenuOpen(true)}
            >
              <span className="t-meta hidden min-[380px]:inline">Menu</span>
              <Icon name="menu" size={22} />
            </button>
          </div>
        </div>

        {/* ── Desktop: The Collection panel ───────────────────────────── */}
        <div
          id="collection-panel"
          onMouseEnter={openCollection}
          onMouseLeave={closeCollectionSoon}
          aria-hidden={!collectionOpen}
          className={`absolute inset-x-0 top-full hidden border-b border-night-line bg-night-900 text-ivory shadow-[0_30px_60px_rgba(0,0,0,0.45)] transition-[opacity,transform,visibility] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] lg:block ${
            collectionOpen ? "visible translate-y-0 opacity-100" : "invisible -translate-y-2 opacity-0"
          }`}
        >
          <div className="mx-auto grid max-w-[1440px] grid-cols-[0.8fr_3fr] gap-12 px-8 py-10 xl:px-12">
            <div className="grid content-between gap-6 border-r border-night-line pr-10">
              <div className="grid gap-4">
                <p className="t-meta text-champagne">The Collection</p>
                <p className="font-[family-name:var(--font-display)] text-[1.75rem] font-extralight leading-[1.15]">
                  Three ways to travel with the society.
                </p>
              </div>
              <div className="grid gap-2 text-[0.875rem] text-ivory-muted">
                <Link tabIndex={collectionOpen ? 0 : -1} href="/gatherings/" className="hover:text-ivory">
                  Or join us for an evening — Gatherings →
                </Link>
                <Link tabIndex={collectionOpen ? 0 : -1} href="/enquire/" className="hover:text-ivory">
                  Something private? Ask the Concierge →
                </Link>
              </div>
            </div>
            <ul className="grid grid-cols-3 gap-6">
              {COLLECTION_NAV.map((item, i) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    tabIndex={collectionOpen ? 0 : -1}
                    onClick={() => setCollectionOpen(false)}
                    className="group grid gap-4"
                  >
                    <span className="relative block aspect-[16/10] overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06]"
                      />
                      <span className="absolute inset-0 bg-gradient-to-t from-night-900/70 to-transparent" />
                      <span className="t-meta absolute left-4 top-4 text-ivory/80">0{i + 1}</span>
                    </span>
                    <span className="flex items-baseline justify-between gap-4">
                      <span className="font-[family-name:var(--font-display)] text-[1.6rem] font-extralight leading-none">
                        {item.label}
                      </span>
                      <Icon
                        name="arrow"
                        size={16}
                        className="text-champagne transition-transform duration-300 group-hover:translate-x-1"
                      />
                    </span>
                    <span className="text-[0.875rem] leading-relaxed text-ivory-muted">{item.note}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </header>

      {/* ── Mobile menu: portalled to <body> so no ancestor's backdrop-filter
             or transform can become its containing block and clip it. ── */}
      {mounted &&
        menuOpen &&
        createPortal(
          <div
            id="mobile-menu"
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            data-lenis-prevent
            className="mobile-menu surface-night fixed inset-0 z-[200] flex flex-col overflow-hidden lg:hidden"
          >
            {/* Atmosphere */}
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/media/home/candlelit-gathering-sm.webp" alt="" className="h-full w-full object-cover opacity-[0.16]" />
              <div className="absolute inset-0 bg-gradient-to-b from-night-900/60 via-night-900/90 to-night-900" />
            </div>

            <div className="flex h-16 flex-none items-center justify-between px-4 sm:px-6">
              <Logo tone="night" size="sm" />
              <button
                type="button"
                data-autofocus
                onClick={() => closeMenu()}
                aria-label="Close menu"
                className="-mr-2 inline-flex h-11 items-center gap-2.5 px-2 text-ivory"
              >
                <span className="t-meta">Close</span>
                <Icon name="close" size={22} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
              <p className="t-meta mm-in mt-4 text-champagne" style={{ ["--i" as string]: 0 }}>
                The Collection
              </p>
              <ul className="mt-3 grid gap-2.5">
                {COLLECTION_NAV.map((item, i) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <li key={item.href} className="mm-in" style={{ ["--i" as string]: i + 1 }}>
                      <Link
                        href={item.href}
                        onClick={() => closeMenu(false)}
                        aria-current={active ? "page" : undefined}
                        className={`group flex items-center gap-4 border p-2.5 pr-4 transition-colors ${
                          active ? "border-champagne/60 bg-champagne/[0.06]" : "border-night-line hover:border-champagne/40"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={item.image} alt="" className="h-16 w-20 flex-none object-cover" />
                        <span className="grid min-w-0 gap-1">
                          <span className="font-[family-name:var(--font-display)] text-[1.5rem] font-extralight leading-none text-ivory">
                            {item.label}
                          </span>
                          <span className="line-clamp-2 text-[0.8125rem] leading-snug text-ivory-muted">{item.note}</span>
                        </span>
                        <Icon name="arrow" size={16} className="ml-auto flex-none text-champagne" />
                      </Link>
                    </li>
                  );
                })}
              </ul>

              <ol className="mt-8 grid border-t border-night-line">
                {[...PRIMARY_NAV, MEMBERS_NAV].map((item, i) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <li key={item.href} className="mm-in border-b border-night-line" style={{ ["--i" as string]: i + 4 }}>
                      <Link
                        href={item.href}
                        onClick={() => closeMenu(false)}
                        aria-current={active ? "page" : undefined}
                        className="flex items-baseline gap-4 py-4"
                      >
                        <span className="t-meta w-6 text-ivory-muted">{String(i + 1).padStart(2, "0")}</span>
                        <span
                          className={`font-[family-name:var(--font-display)] text-[2.1rem] font-extralight leading-none ${
                            active ? "text-champagne" : "text-ivory"
                          }`}
                        >
                          {item.label}
                        </span>
                        <span className="ml-auto hidden text-right text-[0.8125rem] text-ivory-muted min-[420px]:inline">
                          {item.note}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>

              <div className="mm-in mt-6" style={{ ["--i" as string]: 9 }}>
                <OriginPicker tone="night" />
              </div>

              <ul className="mm-in mt-6 grid grid-cols-2 gap-x-4" style={{ ["--i" as string]: 10 }}>
                {SECONDARY_NAV.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => closeMenu(false)}
                      className="inline-flex min-h-11 items-center text-[0.9375rem] text-ivory-muted hover:text-ivory"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="mm-in mt-8 grid gap-3" style={{ ["--i" as string]: 11 }}>
                <button
                  type="button"
                  onClick={() => {
                    closeMenu(false);
                    openPlanner();
                  }}
                  className="btn btn-primary-night w-full"
                >
                  <BrandIcon tone="paper" size={16} className="shrink-0" />
                  Plan with the Concierge
                </button>
                <Link href="/club/#join" onClick={() => closeMenu(false)} className="btn btn-ghost-night w-full">
                  Request an invitation
                </Link>
                <p className="t-meta mt-3 text-center text-ivory-muted">{SITE.tagline}</p>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
