"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Logo, BrandIcon } from "@/components/brand/Logo";
import { Icon } from "@/components/ui/Icon";
import { OriginPicker } from "@/components/origin/OriginPicker";
import { getLenis } from "@/components/scroll/SmoothScroll";
import { MEMBERS_NAV, PRIMARY_NAV, SECONDARY_NAV } from "@/lib/nav";
import { usePlanner } from "@/components/planner/PlannerContext";
import { CustomerHeaderProfile } from "@/components/layout/CustomerHeaderProfile";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href);
}

/** Pages that open on a full-bleed photograph: the header floats transparent over it. */
const OVERLAY =
  /^\/$|^\/destinations\/[^/]+\/?$|^\/(tours|vacations)\/[^/]+\/?$|^\/(club|events)\/?$/;
/** Dark pages: the header stays night-toned even once scrolled. */
const NIGHT_PAGES = /^\/(club|events)(\/|$)/;

const linkBase =
  "relative inline-flex min-h-11 items-center px-1.5 xl:px-3 text-[0.75rem] xl:text-[0.8rem] font-semibold tracking-[0.08em] xl:tracking-[0.12em] uppercase transition-colors whitespace-nowrap";

export function SiteHeader() {
  const pathname = usePathname() || "/";
  const overlay = OVERLAY.test(pathname);
  const nightPage = NIGHT_PAGES.test(pathname);
  const { open: openPlanner } = usePlanner();

  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [mounted, setMounted] = useState(false);

  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);
  useEffect(() => setMenuOpen(false), [pathname]);

  // Solid after 40px; hide on scroll down, reveal on scroll up.
  useEffect(() => {
    let last = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 40);
        let nextHidden = false;
        if (y < 160) nextHidden = false;
        else if (y > last + 6) nextHidden = true;
        else if (y < last - 6) nextHidden = false;
        else nextHidden = hidden;

        setHidden(nextHidden);
        window.dispatchEvent(
          new CustomEvent("oxd-header-visibility", { detail: { hidden: nextHidden } })
        );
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

  // Mobile menu: lock scroll, focus, trap Tab, Esc to close.
  useEffect(() => {
    const lenis = getLenis();
    document.documentElement.classList.toggle("lock-scroll", menuOpen);
    if (!menuOpen) {
      lenis?.start();
      return;
    }
    lenis?.stop();
    const raf = requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus());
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

  const isTransparent = overlay && !scrolled;
  const night = nightPage || isTransparent;

  const linkTone = (active: boolean) =>
    night ? (active ? "text-ivory" : "text-ivory/70 hover:text-ivory") : active ? "text-ink" : "text-ink-muted hover:text-ink";
  const underline = (active: boolean) =>
    `absolute inset-x-2 xl:inset-x-3 bottom-2 h-px origin-left transition-transform duration-500 ${
      night ? "bg-champagne" : "bg-ink"
    } ${active ? "scale-x-100" : "scale-x-0"}`;

  const navLink = (item: { label: string; href: string }) => {
    const active = isActive(pathname, item.href);
    return (
      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`${linkBase} ${linkTone(active)}`}>
        {item.label}
        <span aria-hidden className={underline(active)} />
      </Link>
    );
  };

  return (
    <>
      <header
        data-hidden={hidden && !menuOpen}
        className={`z-50 transition-[transform,background-color,border-color,color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          overlay ? "fixed inset-x-0 top-0" : "sticky top-0"
        } ${hidden && !menuOpen ? "-translate-y-full" : "translate-y-0"} ${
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
        <div className="mx-auto grid h-16 w-full max-w-[1440px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-4 sm:px-6 lg:h-[76px] lg:gap-3 lg:px-8 xl:gap-6 xl:px-12">
          {/* Left: first three links (desktop) / logo (mobile) */}
          <nav aria-label="Primary" className="hidden items-center lg:flex">
            {PRIMARY_NAV.slice(0, 3).map(navLink)}
          </nav>
          <div className="lg:hidden">
            <Logo tone={night ? "night" : "paper"} size="sm" priority />
          </div>

          {/* Centre: wordmark (desktop) with guaranteed breathing room */}
          <div className="hidden justify-center px-4 xl:px-8 shrink-0 lg:flex">
            <Logo tone={night ? "night" : "paper"} priority />
          </div>
          <div className="lg:hidden" />

          {/* Right */}
          <div className="flex items-center justify-end gap-1.5 lg:gap-2.5 xl:gap-3">
            <nav aria-label="More" className="hidden items-center lg:flex">
              {PRIMARY_NAV.slice(3).map(navLink)}
            </nav>

            <div className="hidden shrink-0 min-[1300px]:block">
              <OriginPicker compact tone={night ? "night" : "paper"} />
            </div>

            <button
              type="button"
              onClick={() => openPlanner()}
              className={`hidden shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[0.75rem] font-semibold uppercase tracking-[0.1em] transition-colors duration-300 min-[1380px]:inline-flex ${
                night
                  ? "border-champagne/50 bg-champagne/10 text-ivory hover:border-champagne hover:bg-champagne/20"
                  : "border-ink/25 text-ink hover:border-ink/60"
              }`}
            >
              <BrandIcon tone={night ? "night" : "paper"} size={13} className="shrink-0" />
              Plan a trip
            </button>

            {/* Customer Account / Profile Dropdown & Login Trigger */}
            <CustomerHeaderProfile tone={night ? "night" : "paper"} />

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
      </header>

      {/* ── Mobile menu: portalled to <body> so no ancestor's backdrop-filter
             or transform can clip it. Sized to fit one screen — no scroll. ── */}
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
            className="mobile-menu surface-night fixed inset-0 z-[200] flex flex-col lg:hidden"
          >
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

            <div className="flex min-h-0 flex-1 flex-col justify-between px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-1 sm:px-6">
              <ol className="grid">
                {[...PRIMARY_NAV, MEMBERS_NAV].map((item, i) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <li key={item.href} className="mm-in border-b border-night-line" style={{ ["--i" as string]: i }}>
                      <Link
                        href={item.href}
                        onClick={() => closeMenu(false)}
                        aria-current={active ? "page" : undefined}
                        className="flex items-center gap-4 py-[1.1rem]"
                      >
                        <span className="t-meta w-5 text-ivory-muted">{String(i + 1).padStart(2, "0")}</span>
                        <span
                          className={`font-[family-name:var(--font-display)] text-[1.9rem] font-extralight leading-none ${
                            active ? "text-champagne" : "text-ivory"
                          }`}
                        >
                          {item.label}
                        </span>
                        <Icon name="arrow" size={16} className="ml-auto text-champagne/70" />
                      </Link>
                    </li>
                  );
                })}
              </ol>

              <div className="mm-in grid gap-3 pt-5" style={{ ["--i" as string]: 6 }}>
                <ul className="flex flex-wrap gap-x-5 gap-y-1 pb-1">
                  {SECONDARY_NAV.slice(0, 4).map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => closeMenu(false)}
                        className="inline-flex min-h-9 items-center text-[0.875rem] text-ivory-muted hover:text-ivory"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    closeMenu(false);
                    openPlanner();
                  }}
                  className="btn btn-primary-night w-full"
                >
                  <BrandIcon tone="paper" size={16} className="shrink-0" />
                  Plan a trip
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
